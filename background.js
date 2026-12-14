// Chrome's built-in auto Picture-in-Picture opens the video when you leave a tab (see content.js).
// This script brings it back when you return, runs the manual toggle, and holds the settings.
const DEFAULTS = {
  enabled: true, onTabSwitch: true, onAppSwitch: true, autoReturn: true,
  keepPlaying: true, skipSeconds: 10, blockedSites: [],
  minDuration: 0, ignoreMuted: false, showSkip: true, showTrack: false,
};
const settings = () => chrome.storage.sync.get(DEFAULTS);

async function getState() { return chrome.storage.session.get(["active", "focusedWin"]); }
async function saveState(patch) { return chrome.storage.session.set(patch); }

// Run a page helper in every frame of the tab; returns the list of results.
async function call(tabId, fn, arg) {
  try {
    const res = await chrome.scripting.executeScript({
      target: { tabId, allFrames: true }, world: "MAIN",
      func: (n, a) => (window[n] ? window[n](a) : null),
      args: [fn, arg === undefined ? null : arg],
    });
    return res.map((r) => r.result);
  } catch (e) { return []; }
}

async function allowedOn(tabId, s) {
  try {
    const tab = await chrome.tabs.get(tabId);
    return !s.blockedSites.includes(new URL(tab.url).hostname);
  } catch (e) { return false; }
}

const pushCfg = (tabId, s) => call(tabId, "__pipSetCfg", {
  keepPlaying: s.keepPlaying, skipSeconds: s.skipSeconds,
  minDuration: s.minDuration, ignoreMuted: s.ignoreMuted,
  showSkip: s.showSkip, showTrack: s.showTrack,
});

// Extra attempt when leaving a tab (Chrome's own auto-PiP usually gets there first).
// Never when the window or the video is full screen.
async function enter(tabId, windowId) {
  if (!tabId) return;
  const s = await settings();
  if (!s.enabled || !(await allowedOn(tabId, s))) return;
  try {
    const win = await chrome.windows.get(windowId);
    if (win.state === "fullscreen") return;
  } catch (e) {}
  await pushCfg(tabId, s);
  await call(tabId, "__pipEnter");
}

async function exit(tabId) {
  const s = await settings();
  if (tabId && s.enabled && s.autoReturn) await call(tabId, "__pipExit");
}

// Tab switch: leaving a tab -> PiP; the tab you land on -> back in the page.
chrome.tabs.onActivated.addListener(async ({ tabId, windowId }) => {
  const { active = {} } = await getState();
  const prev = active[windowId];
  active[windowId] = tabId;
  await saveState({ active });
  exit(tabId);
  if (prev && prev !== tabId && (await settings()).onTabSwitch) enter(prev, windowId);
});

// Window focus: coming back to Chrome -> PiP closes. Pushing settings keeps pages up to date.
chrome.windows.onFocusChanged.addListener(async (winId) => {
  const { active = {}, focusedWin } = await getState();
  await saveState({ focusedWin: winId });
  if (winId === chrome.windows.WINDOW_ID_NONE) {
    const prevWin = focusedWin;
    if (prevWin != null && prevWin !== winId && (await settings()).onAppSwitch) enter(active[prevWin], prevWin);
    return;
  }
  const [tab] = await chrome.tabs.query({ active: true, windowId: winId });
  if (tab) {
    active[winId] = tab.id;
    await saveState({ active });
    exit(tab.id);
  }
});

// Manual toggle (popup button / Alt+P / right-click menu)
async function toggle(tabId) {
  if (!tabId) return;
  await pushCfg(tabId, await settings());
  const results = await call(tabId, "__pipToggle");
  return results.find((r) => r === "ok" || r === "exited");
}
chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg.type === "toggle") toggle(msg.tabId).then(() => reply(true));
  return true;
});
chrome.commands.onCommand.addListener(async (cmd) => {
  if (cmd !== "toggle-pip") return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab) toggle(tab.id);
});
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "pip-video" && tab) toggle(tab.id);
});

// Keep every open page's settings current as soon as the user changes them.
chrome.storage.onChanged.addListener(async () => {
  badge();
  const s = await settings();
  const tabs = await chrome.tabs.query({ url: ["http://*/*", "https://*/*"] });
  tabs.forEach((t) => pushCfg(t.id, s));
});

async function badge() {
  const { enabled } = await settings();
  chrome.action.setBadgeText({ text: enabled ? "" : "OFF" });
  chrome.action.setBadgeBackgroundColor({ color: "#555" });
}

async function seedActiveTabs() {
  const tabs = await chrome.tabs.query({ active: true });
  const active = {};
  for (const t of tabs) active[t.windowId] = t.id;
  const win = await chrome.windows.getLastFocused().catch(() => null);
  await saveState({ active, focusedWin: win ? win.id : null });
}

// Add the page script to tabs that were open before install/update, so no reload is needed.
async function injectIntoOpenTabs() {
  const tabs = await chrome.tabs.query({ url: ["http://*/*", "https://*/*"] });
  await Promise.all(tabs.map((t) =>
    chrome.scripting.executeScript({
      target: { tabId: t.id, allFrames: true }, world: "MAIN", files: ["content.js"],
    }).catch(() => {})));
}

chrome.runtime.onStartup.addListener(() => { badge(); seedActiveTabs(); });
chrome.runtime.onInstalled.addListener((details) => {
  badge();
  seedActiveTabs();
  injectIntoOpenTabs();
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: "pip-video", title: "Picture-in-Picture", contexts: ["video"] });
  });
  if (details.reason === "install") chrome.tabs.create({ url: "welcome.html" });
});
