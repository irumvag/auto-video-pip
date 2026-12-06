const show = (on) => { document.getElementById("enable").hidden = on; document.getElementById("done").hidden = !on; };

chrome.storage.sync.get({ forceMode: false }).then((s) => show(s.forceMode));
document.getElementById("enable").onclick = async () => {
  await chrome.storage.sync.set({ forceMode: true });
  show(true);
};
