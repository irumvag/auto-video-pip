const DEFAULTS = {
  enabled: true, onTabSwitch: true, onAppSwitch: true, autoReturn: true,
  keepPlaying: true, reliableMode: true, skipSeconds: 10, blockedSites: [],
  minDuration: 0, ignoreMuted: false, showSkip: true, showTrack: false,
};
const $ = (id) => document.getElementById(id);

(async () => {
  const s = { ...DEFAULTS, ...(await chrome.storage.sync.get(DEFAULTS)) };
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  let host = "";
  try { host = new URL(tab.url).hostname; } catch (e) {}
  $("host").textContent = host || "This page";

  for (const k of ["enabled", "onTabSwitch", "onAppSwitch", "autoReturn", "keepPlaying", "ignoreMuted", "showSkip", "showTrack"]) {
    $(k).checked = s[k];
    $(k).onchange = () => chrome.storage.sync.set({ [k]: $(k).checked }).then(refresh);
  }

  $("reliableMode").checked = s.reliableMode;
  $("reliableMode").onchange = () => chrome.storage.sync.set({ reliableMode: $("reliableMode").checked });

  for (const k of ["skipSeconds", "minDuration"]) {
    $(k).value = String(s[k]);
    $(k).onchange = () => chrome.storage.sync.set({ [k]: +$(k).value });
  }

  $("siteAllowed").checked = !s.blockedSites.includes(host);
  $("siteAllowed").disabled = !host;
  $("siteAllowed").onchange = async () => {
    const cur = (await chrome.storage.sync.get(DEFAULTS)).blockedSites.filter((h) => h !== host);
    if (!$("siteAllowed").checked) cur.push(host);
    chrome.storage.sync.set({ blockedSites: cur });
  };

  $("toggleNow").onclick = async () => {
    await chrome.runtime.sendMessage({ type: "toggle", tabId: tab.id });
    window.close();
  };

  function refresh() { document.body.classList.toggle("off", !$("enabled").checked); }
  refresh();

  // Status line: is there a video here?
  try {
    const [r] = await chrome.scripting.executeScript({
      target: { tabId: tab.id }, world: "MAIN",
      func: () => ({ n: document.querySelectorAll("video").length, pip: !!document.pictureInPictureElement }),
    });
    const st = $("status");
    if (r.result.pip) { st.textContent = "In Picture-in-Picture"; st.className = "on"; }
    else if (r.result.n) { st.textContent = `Ready · ${r.result.n} video${r.result.n > 1 ? "s" : ""} found`; st.className = "on"; }
    else st.textContent = "No video on this page";
  } catch (e) {
    $("status").textContent = "Not available on this page";
  }
})();
