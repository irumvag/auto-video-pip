// Page-side helpers. Chrome's own auto Picture-in-Picture calls the media-session
// "enterpictureinpicture" handler below when you leave the tab; background.js only
// brings the video back and handles the manual toggle.
(() => {
  if (window.__autoPip) return;
  window.__autoPip = true;

  const cfg = (window.__pipCfg = window.__pipCfg || {
    keepPlaying: true, skipSeconds: 10, minDuration: 0, ignoreMuted: false, showSkip: true, showTrack: false,
  });
  window.__pipSetCfg = (c) => { Object.assign(cfg, c); registerAll(); };

  // ---- find every <video>, including inside open shadow roots --------------------
  const roots = new Set([document]);
  function scan(node) {
    if (!node) return;
    if (node.shadowRoot && !roots.has(node.shadowRoot)) { roots.add(node.shadowRoot); observe(node.shadowRoot); }
    if (node.querySelectorAll) for (const el of node.querySelectorAll("*")) {
      if (el.shadowRoot && !roots.has(el.shadowRoot)) { roots.add(el.shadowRoot); observe(el.shadowRoot); scan(el.shadowRoot); }
    }
  }
  function observe(root) {
    new MutationObserver((muts) => {
      for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1) scan(n);
    }).observe(root, { childList: true, subtree: true });
  }
  observe(document);
  scan(document);

  function allVideos() {
    const out = [];
    for (const r of roots) if (r.querySelectorAll) out.push(...r.querySelectorAll("video"));
    return out;
  }

  // The video the user is watching: playing, has a picture, PiP not disabled; biggest first.
  let userPaused = null;
  let lastPlayed = null; // kept so a site that pauses on tab switch doesn't lose the video
  function pick() {
    const vids = allVideos().filter((v) =>
      !v.paused && !v.ended && v.readyState > 1 && v.videoWidth > 0 && v !== userPaused);
    vids.sort((a, b) => (b.muted ? 0 : 1) - (a.muted ? 0 : 1) ||
      b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight);
    if (vids[0]) return vids[0];
    const v = lastPlayed;
    return v && v.isConnected && !v.ended && v !== userPaused && v.readyState > 1 && v.videoWidth > 0 ? v : null;
  }

  // Only a pause while the user is looking counts as "user paused" (sites pause on tab hide).
  const looking = () => !document.hidden && document.hasFocus();
  window.addEventListener("pause", (e) => { if (looking() && e.target instanceof HTMLVideoElement) userPaused = e.target; }, true);
  window.addEventListener("play", (e) => { if (e.target === userPaused) userPaused = null; registerAll(); }, true);
  window.addEventListener("playing", (e) => {
    if (e.target instanceof HTMLVideoElement) lastPlayed = e.target;
    registerAll();
  }, true);

  const inFullscreen = () => !!document.fullscreenElement;

  // Filters: skip short clips/ads and (optionally) muted autoplay videos.
  function worthIt(v) {
    if (cfg.ignoreMuted && (v.muted || v.volume === 0)) return false;
    if (cfg.minDuration && isFinite(v.duration) && v.duration < cfg.minDuration) return false;
    return true;
  }

  window.__pipCanEnter = () => {
    if (document.pictureInPictureElement || inFullscreen()) return false;
    const v = pick();
    return !!v && worthIt(v);
  };

  async function enter() {
    if (!window.__pipCanEnter()) return "skip";
    const v = pick();
    v.disablePictureInPicture = false;
    await v.requestPictureInPicture();
    if (v.paused && cfg.keepPlaying) v.play().catch(() => {});
    return "ok";
  }
  window.__pipEnter = enter;
  window.__pipActive = () => !!document.pictureInPictureElement;
  window.__pipFullscreen = inFullscreen;

  window.__pipExit = () => {
    if (document.pictureInPictureElement) return document.exitPictureInPicture().catch(() => {});
  };

  window.__pipToggle = async () => {
    if (document.pictureInPictureElement) { await window.__pipExit(); return "exited"; }
    const menu = window.__pipMenuVideo; window.__pipMenuVideo = null;
    const v = (menu && menu.isConnected && menu) || pick() || allVideos().find((x) => x.videoWidth > 0);
    if (!v) return null; // nothing here (other frames may have it)
    try { v.disablePictureInPicture = false; await v.requestPictureInPicture(); return "ok"; } catch (e) { return "blocked"; }
  };

  // Right-clicked video becomes the one the menu acts on.
  window.addEventListener("contextmenu", (e) => {
    const v = e.composedPath().find((n) => n instanceof HTMLVideoElement);
    if (v) { userPaused = null; window.__pipMenuVideo = v; }
  }, true);

  // ---- Chrome's built-in auto-PiP + PiP window buttons ---------------------------
  const set = (a, h) => { try { navigator.mediaSession.setActionHandler(a, h); } catch (e) {} };
  function registerAll() {
    // Chrome calls this when you leave the tab. Never in full screen.
    set("enterpictureinpicture", () => {
      if (inFullscreen()) return;
      return enter().catch(() => {});
    });
    const cur = () => document.pictureInPictureElement || pick();
    const step = () => cfg.skipSeconds || 10;
    set("seekbackward", cfg.showSkip === false ? null : () => { const v = cur(); if (v) v.currentTime = Math.max(0, v.currentTime - step()); });
    set("seekforward", cfg.showSkip === false ? null : () => { const v = cur(); if (v) v.currentTime += step(); });
    set("previoustrack", cfg.showTrack ? () => { const v = cur(); if (v) v.currentTime = 0; } : null);
    set("nexttrack", cfg.showTrack ? () => { const v = cur(); if (v && isFinite(v.duration)) v.currentTime = v.duration - 0.1; } : null);
  }
  registerAll();
  // Sites sometimes replace the handler; keep ours in place while something is playing.
  setInterval(() => { if (pick()) registerAll(); }, 3000);
})();
