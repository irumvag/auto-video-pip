const DEFAULTS = {
  enabled: true, onTabSwitch: true, onAppSwitch: true, autoReturn: true,
  keepPlaying: true, skipSeconds: 10, blockedSites: [],
  minDuration: 0, ignoreMuted: false, showSkip: true, showTrack: false, embedMode: false,
};
const $ = (id) => document.getElementById(id);

(async () => {
  const s = { ...DEFAULTS, ...(await chrome.storage.sync.get(DEFAULTS)) };
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  let host = "";
  try { host = new URL(tab.url).hostname; } catch (e) {}
  $("host").textContent = host || "This page";

  for (const k of ["enabled", "onTabSwitch", "onAppSwitch", "autoReturn", "keepPlaying", "ignoreMuted", "showSkip", "showTrack", "embedMode"]) {
    $(k).checked = s[k];
    $(k).onchange = () => chrome.storage.sync.set({ [k]: $(k).checked }).then(refresh);
  }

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

  const { last } = await chrome.storage.session.get("last");
  $("last").textContent = "Last switch: " + (last || "none recorded yet");
  $("last").hidden = false;

  // Status line: is there a video here? Checks every frame, including embedded players.
  const st = $("status");
  try {
    const res = await chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: true }, world: "MAIN",
      func: () => {
        let n = 0;
        const walk = (root) => {
          n += root.querySelectorAll("video").length;
          root.querySelectorAll("*").forEach((el) => el.shadowRoot && walk(el.shadowRoot));
        };
        walk(document);
        return { n, pip: !!document.pictureInPictureElement };
      },
    });
    const n = res.reduce((sum, r) => sum + (r.result?.n || 0), 0);
    const embedded = n > 0 && !res.some((r) => r.frameId === 0 && r.result?.n);
    if (res.some((r) => r.result?.pip)) { st.textContent = "In Picture-in-Picture"; st.className = "on"; }
    else if (embedded && !$("embedMode").checked) st.textContent = "Embedded player: turn on the option below";
    else if (n) { st.textContent = `Ready · ${n} video${n > 1 ? "s" : ""} found`; st.className = "on"; }
    else st.textContent = "No video yet: press play, then reopen";
  } catch (e) {
    // Show Chrome's own reason and which page it was, so problems can be reported.
    st.textContent = `Can't read ${host || tab.url?.split(":")[0] || "this page"}: ${e.message}`;
  }
})();
