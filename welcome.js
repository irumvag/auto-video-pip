const DBG = { permissions: ["debugger"] };
const show = (on) => { document.getElementById("enable").hidden = on; document.getElementById("done").hidden = !on; };

chrome.permissions.contains(DBG).then(show);
document.getElementById("enable").onclick = async () => {
  const ok = await chrome.permissions.request(DBG);
  if (ok) await chrome.storage.sync.set({ forceMode: true });
  show(ok);
};
