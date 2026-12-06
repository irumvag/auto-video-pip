const DEFAULTS = {
  enabled: true, onTabSwitch: true, onAppSwitch: true, autoReturn: true,
  keepPlaying: true, forceMode: true, skipSeconds: 10, blockedSites: [],
  minDuration: 0, ignoreMuted: false,
};
const $ = (id) => document.getElementById(id);
const DBG = { permissions: ["debugger"] };

(async () => {
  const s = { ...DEFAULTS, ...(await chrome.storage.sync.get(DEFAULTS)) };
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  let host = "";
  try { host = new URL(tab.url).hostname; } catch (e) {}
  $("host").textContent = host || "This page";

  for (const k of ["enabled", "onTabSwitch", "onAppSwitch", "autoReturn", "keepPlaying", "ignoreMuted"]) {
    $(k).checked = s[k];
    $(k).onchange = () => chrome.storage.sync.set({ [k]: $(k).checked }).then(refresh);
  }

  // Force mode needs the optional "debugger" permission: ask for it when switched on.
  $("forceMode").checked = s.forceMode && (await chrome.permissions.contains(DBG));
  $("forceMode").onchange = async () => {
    let on = $("forceMode").checked;
    if (on) on = await chrome.permissions.request(DBG);
    $("forceMode").checked = on;
    chrome.storage.sync.set({ forceMode: on });
  };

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
