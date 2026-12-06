const show = (on) => { document.getElementById("enable").hidden = on; document.getElementById("done").hidden = !on; };

chrome.storage.sync.get({ reliableMode: true }).then((s) => show(s.reliableMode));
document.getElementById("enable").onclick = async () => {
  await chrome.storage.sync.set({ reliableMode: true });
  show(true);
};
