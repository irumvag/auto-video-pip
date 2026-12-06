// Page-side helpers only. All decisions (when to enter/exit) are made in background.js.
(() => {
  if (window.__autoPip) return;
  window.__autoPip = true;

  let last = null;     // last video that played
  let wantPip = false; // user was watching (not paused by the user)

  const isVideo = (t) => t instanceof HTMLVideoElement;
  // Only count pauses while the user is looking, so pauses sites do on tab-hide don't cancel PiP.
  const looking = () => !document.hidden && document.hasFocus();

  document.addEventListener("play", (e) => {
    if (!isVideo(e.target)) return;
    last = e.target;
    wantPip = true;
  }, true);
  document.addEventListener("pause", (e) => {
    if (e.target === last && looking()) wantPip = false;
  }, true);
  document.addEventListener("ended", (e) => {
    if (e.target === last) wantPip = false;
  }, true);

  // Injected into a page where a video is already playing (e.g. right after install)
  for (const v of document.querySelectorAll("video")) {
    if (!v.paused && !v.ended) { last = v; wantPip = true; break; }
  }

  function pick() {
    if (last && last.isConnected) return last;
    const vids = [...document.querySelectorAll("video")].filter((v) => !v.paused && v.readyState > 1);
    vids.sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight);
    return vids[0] || null;
  }

  // Settings pushed in by background.js
  window.__pipCfg = window.__pipCfg || { keepPlaying: true, skipSeconds: 10, minDuration: 0, ignoreMuted: false };
  window.__pipSetCfg = (c) => { Object.assign(window.__pipCfg, c); registerAll(); };

  // Filters: skip short clips/ads and (optionally) muted autoplay videos.
  function worthIt(v) {
    const c = window.__pipCfg;
    if (c.ignoreMuted && (v.muted || v.volume === 0)) return false;
    if (c.minDuration && isFinite(v.duration) && v.duration < c.minDuration) return false;
    return true;
  }

  window.__pipCanEnter = () => {
    if (document.pictureInPictureElement || !wantPip) return false;
    const v = pick();
    return !!v && worthIt(v);
  };

  // Remember the video the user right-clicked, for the context menu.
  document.addEventListener("contextmenu", (e) => {
    if (isVideo(e.target)) last = e.target;
  }, true);

  window.__pipEnter = async () => {
    if (!window.__pipCanEnter()) return "skip";
    const v = pick();
    v.disablePictureInPicture = false;
    await v.requestPictureInPicture();
    if (v.paused && window.__pipCfg.keepPlaying) v.play().catch(() => {}); // resume if the site paused it
    return "ok";
  };

  window.__pipExit = () => {
    if (document.pictureInPictureElement) return document.exitPictureInPicture().catch(() => {});
  };

  window.__pipToggle = async () => {
    if (document.pictureInPictureElement) { await window.__pipExit(); return "exited"; }
    const v = pick() || document.querySelector("video");
    if (!v) return "novideo";
    try { await v.requestPictureInPicture(); return "ok"; } catch (e) { return "blocked"; }
  };

  // Chrome's native auto-PiP on tab switch (no banner). Background fills the gaps.
  const set = (a, h) => { try { navigator.mediaSession.setActionHandler(a, h); } catch (e) {} };
  const registerAll = () => {
    set("enterpictureinpicture", () => window.__pipEnter().catch(() => {}));
    const cur = () => document.pictureInPictureElement || pick();
    const step = () => window.__pipCfg.skipSeconds || 10;
    const c = window.__pipCfg;
    // Skip back / forward buttons (user's choice)
    set("seekbackward", c.showSkip === false ? null : () => { const v = cur(); if (v) v.currentTime = Math.max(0, v.currentTime - step()); });
    set("seekforward", c.showSkip === false ? null : () => { const v = cur(); if (v) v.currentTime += step(); });
    // Restart / next buttons (user's choice). "Next" jumps to the end so the site plays its next video.
    set("previoustrack", c.showTrack ? () => { const v = cur(); if (v) v.currentTime = 0; } : null);
    set("nexttrack", c.showTrack ? () => { const v = cur(); if (v && isFinite(v.duration)) v.currentTime = v.duration - 0.1; } : null);
  };
  registerAll();
  document.addEventListener("playing", registerAll, true);
})();
