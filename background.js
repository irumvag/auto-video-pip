// Single controller: decides when to enter/exit PiP, following the popup settings.
const DEFAULTS = {
  enabled: true, onTabSwitch: true, onAppSwitch: true, autoReturn: true,
  keepPlaying: true, reliableMode: true, skipSeconds: 10, blockedSites: [],
  minDuration: 0, ignoreMuted: false, showSkip: true, showTrack: false,
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const settings = () => chrome.storage.sync.get(DEFAULTS);

async function getState() { return chrome.storage.session.get(["active", "focusedWin"]); }
async function saveState(patch) { return chrome.storage.session.set(patch); }

async function call(tabId, fn, arg) {
  try {
    const [res] = await chrome.scripting.executeScript({
      target: { tabId }, world: "MAIN",
      func: (n, a) => (window[n] ? window[n](a) : null),
      args: [fn, arg === undefined ? null : arg],
    });
    return res && res.result;
  } catch (e) { return null; }
}

async function allowedOn(tabId, s) {
  try {
    const tab = await chrome.tabs.get(tabId);
    return !s.blockedSites.includes(new URL(tab.url).hostname);
  } catch (e) { return false; }
}

// Force mode: run code in the page with a "user gesture" (needed to open PiP from a hidden page).
// Only used when the user turns on Force mode (off by default).
async function withGesture(tabId, expression) {
  const t = { tabId };
  try {
    await chrome.debugger.attach(t, "1.3");
    const r = await chrome.debugger.sendCommand(t, "Runtime.evaluate", {
      expression, userGesture: true, awaitPromise: true, returnByValue: true,
    });
    return r && r.result && r.result.value;
  } catch (e) {
    console.warn("gesture call failed", e);
  } finally {
    chrome.debugger.detach(t).catch(() => {});
  }
}

const pushCfg = (tabId, s) => call(tabId, "__pipSetCfg", {
  keepPlaying: s.keepPlaying, skipSeconds: s.skipSeconds,
  minDuration: s.minDuration, ignoreMuted: s.ignoreMuted,
  showSkip: s.showSkip, showTrack: s.showTrack,
});

const busy = new Set();
async function enter(tabId) {
  if (!tabId || busy.has(tabId)) return;
  const s = await settings();
  if (!s.enabled || !(await allowedOn(tabId, s))) return;
  busy.add(tabId);
  try {
    await pushCfg(tabId, s);
    await call(tabId, "__pipEnter"); // works when the page still has user activation
    await sleep(300);                 // ...or when Chrome's native auto-PiP kicks in
    if (s.reliableMode && (await call(tabId, "__pipCanEnter"))) {
      await withGesture(tabId, "window.__pipEnter && window.__pipEnter()");
    }
  } finally {
    busy.delete(tabId);
  }
}

async function exit(tabId) {
  const s = await settings();
  if (tabId && s.enabled && s.autoReturn) await call(tabId, "__pipExit");
}

// Tab switch
chrome.tabs.onActivated.addListener(async ({ tabId, windowId }) => {
  const { active = {} } = await getState();
  const prev = active[windowId];
  active[windowId] = tabId;
  await saveState({ active });
  exit(tabId);
  if (prev && prev !== tabId && (await settings()).onTabSwitch) enter(prev);
});

// App switch
chrome.windows.onFocusChanged.addListener(async (winId) => {
  const { active = {}, focusedWin } = await getState();
  await saveState({ focusedWin: winId });
  if (winId === chrome.windows.WINDOW_ID_NONE) {
    if (focusedWin != null && focusedWin !== winId && (await settings()).onAppSwitch) enter(active[focusedWin]);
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
async function toggle(tabId, frameId) {
  if (!tabId) return;
  await pushCfg(tabId, await settings());
  const r = await call(tabId, "__pipToggle");
  if (r === "blocked" && (await settings()).reliableMode) await withGesture(tabId, "window.__pipToggle && window.__pipToggle()");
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

// Right-click on a video -> "Picture-in-Picture"
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "pip-video" && tab) toggle(tab.id);
});

// Grey badge when turned off
async function badge() {
  const { enabled } = await settings();
  chrome.action.setBadgeText({ text: enabled ? "" : "OFF" });
  chrome.action.setBadgeBackgroundColor({ color: "#555" });
}
chrome.storage.onChanged.addListener(badge);
chrome.runtime.onStartup.addListener(badge);

// Remember which tab is active in each window, so the very first switch already works.
async function seedActiveTabs() {
  const tabs = await chrome.tabs.query({ active: true });
  const active = {};
  for (const t of tabs) active[t.windowId] = t.id;
  const win = await chrome.windows.getLastFocused().catch(() => null);
  await saveState({ active, focusedWin: win ? win.id : null });
}

// Add the page script to tabs that were already open before install/update,
// so users don't have to reload anything.
async function injectIntoOpenTabs() {
  const tabs = await chrome.tabs.query({ url: ["http://*/*", "https://*/*"] });
  await Promise.all(tabs.map((t) =>
    chrome.scripting.executeScript({
      target: { tabId: t.id, allFrames: true }, world: "MAIN", files: ["content.js"],
    }).catch(() => {})));
}

chrome.runtime.onStartup.addListener(seedActiveTabs);

chrome.runtime.onInstalled.addListener((details) => {
  badge();
  seedActiveTabs();
  injectIntoOpenTabs();
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: "pip-video", title: "Picture-in-Picture", contexts: ["video"] });
  });
  if (details.reason === "install") chrome.tabs.create({ url: "welcome.html" });
});
