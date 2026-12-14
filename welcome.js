document.getElementById("open").onclick = () =>
  chrome.tabs.create({ url: "chrome://settings/content/autoPictureInPicture" });
