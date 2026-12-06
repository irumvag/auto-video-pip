# Auto Video PiP

A Chrome extension that floats your video in **Picture-in-Picture** when you switch tabs or apps, and brings it back to the page when you return. No clicking needed.

![icon](icons/icon128.png)

## Features

- **Auto PiP on tab switch**: leave a tab with a playing video and it pops out.
- **Auto PiP on app switch**: keeps floating when you move to another app.
- **Auto return**: come back to the tab and the video returns to the page.
- **Keeps playing**: resumes videos that sites pause when you leave (e.g. Facebook).
- **Filters**: skip short clips/ads and muted autoplay previews.
- **Per-site control**: turn auto PiP off for any website.
- **Shortcut**: `Alt+P` toggles Picture-in-Picture (change it at `chrome://extensions/shortcuts`).
- **Right-click menu**: right-click any video → *Picture-in-Picture*.
- **Choose your PiP buttons**: show or hide skip back/forward and restart/next, and pick the skip length (5–30 s).
- **Works right after install**: already-open tabs and playing videos are picked up, no reload needed.
- **Reliable mode** (on by default): opens PiP every time, even without a recent click on the page.

## Install (development)

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and select this folder.

## Build a store package

```bash
./scripts/package.sh
```

This creates `dist/auto-video-pip-<version>.zip`, ready to upload to the Chrome Web Store.

## How it works

| Situation | What happens |
|---|---|
| Switch to another tab | Chrome's built-in auto-PiP opens it; if Chrome doesn't, the extension does |
| Switch to another app | The extension opens PiP for the tab you left |
| Come back | PiP closes and the video plays in the page |

Chrome only allows a page to open PiP right after a user click. **Reliable mode** (on by default) uses the `debugger` permission to open PiP in the tab you just left, for a fraction of a second. Chrome shows a short "started debugging" bar while it does. Users can turn it off in the popup.

## Permissions

| Permission | Why |
|---|---|
| `scripting`, host access | Find the playing video on the page and open/close PiP |
| `tabs` | Know which tab you left and which you came back to |
| `storage` | Save your settings |
| `contextMenus` | The right-click "Picture-in-Picture" item |
| `debugger` | Reliable mode (on by default, can be turned off): open PiP without a recent click |

## Privacy

No data is collected, stored remotely, or sent anywhere. See [PRIVACY.md](PRIVACY.md).

## License

[MIT](LICENSE)
