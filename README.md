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
- **Uses Chrome's built-in auto Picture-in-Picture**: no extra permissions, never opens in full screen.
- **Works right after install**: already-open tabs and playing videos are picked up, no reload needed.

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
| Switch to another tab | Chrome's built-in auto-PiP opens it |
| Switch to another app | Chrome's built-in auto-PiP opens it when it allows |
| Come back | PiP closes and the video plays in the page |
| Full screen | Nothing opens |

Chrome's own automatic Picture-in-Picture opens the video when you leave the tab. The extension makes sure every video (including ones inside iframes and shadow DOM) is registered, brings it back when you return, and adds the shortcut, right-click menu and settings. If PiP doesn't open, check `chrome://settings/content/autoPictureInPicture`. Requires Chrome 134 or newer.


**Embedded players:** Chrome's auto-PiP doesn't start for videos inside another site's player. Turn on "Auto PiP in embedded players" in the popup to have the extension start it. Chrome shows a short "debugging" bar while it does.

## Permissions

| Permission | Why |
|---|---|
| `scripting`, host access | Find the playing video on the page and open/close PiP |
| `tabs` | Know which tab you left and which you came back to |
| `storage` | Save your settings |
| `contextMenus` | The right-click "Picture-in-Picture" item |
| `debugger` | Only for "Auto PiP in embedded players" (off by default): start PiP inside an embedded player |

## Privacy

No data is collected, stored remotely, or sent anywhere. See [PRIVACY.md](PRIVACY.md).

## License

[MIT](LICENSE)
