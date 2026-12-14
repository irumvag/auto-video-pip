# Chrome Web Store submission kit

Everything to paste into the [Developer Dashboard](https://chrome.google.com/webstore/devconsole).

## Package
Run `./scripts/package.sh` and upload `dist/auto-video-pip-1.0.1.zip`.

## Store listing

**Name:** Auto Video PiP

**Summary (≤132 chars):**
Video floats in Picture-in-Picture when you switch tabs or apps, and returns when you come back.

**Category:** Productivity (alt: Tools)

**Language:** English

**Description:**
```
Keep watching while you work. Auto Video PiP pops the video you're watching into a floating Picture-in-Picture window the moment you switch to another tab or app, and puts it back in the page when you return. No buttons to click.

★ WHAT IT DOES
• Switch tabs → the video floats automatically
• Switch to another app → it keeps floating on top (never in full screen)
• Come back → the video returns to the page
• Keeps playing even on sites that pause videos when you leave

★ CONTROL IT YOUR WAY
• Skip short clips and ads, or ignore muted autoplay previews
• Turn it off for any website with one switch
• Alt+P toggles Picture-in-Picture anywhere
• Right-click any video → "Picture-in-Picture"
• Choose which buttons show in the PiP window and how far skip jumps (5–30 s)

★ EMBEDDED PLAYERS
Some sites play video inside another site's player. Turn on "Auto PiP in embedded players" for those; Chrome briefly shows a "debugging" bar while PiP starts.

★ PRIVATE BY DESIGN
No accounts, no tracking, no analytics, no network requests. Your settings stay in your browser.

Works with YouTube, Facebook, Vimeo, Twitch, news sites and most other HTML5 video players.
```

## Graphics
| Asset | Size | File |
|---|---|---|
| Store icon | 128×128 | `icons/icon128.png` |
| Screenshot 1 | 1280×800 | `store/screenshot-1.png` |
| Screenshot 2 | 1280×800 | `store/screenshot-2.png` |
| Small promo tile | 440×280 | `store/promo-small.png` |

## Privacy practices tab

**Single purpose:**
Automatically show the playing video in Picture-in-Picture when the user leaves the tab or browser, and return it when they come back.

**Permission justifications:**
- `scripting`: Run a small script in the page to find the playing video and call the standard Picture-in-Picture API on it.
- `tabs`: Detect which tab the user left and which they returned to, so PiP opens and closes at the right time.
- `storage`: Save the user's settings (toggles, filters, disabled sites).
- `debugger`: Used only when the user turns on "Auto PiP in embedded players" (off by default). Chrome's automatic Picture-in-Picture does not start for a video inside an embedded frame, and a user gesture is required. The extension attaches for a moment to the tab the user just left, calls the Picture-in-Picture API in the video frame, and detaches immediately. It does not read network traffic or page data.
- `contextMenus`: Adds a "Picture-in-Picture" item when right-clicking a video.
- Host permission `<all_urls>`: Videos can be on any website; the script only looks for `<video>` elements and never reads or sends page content.

**Remote code:** No, I am not using remote code.

**Data usage:** Check *none* of the data types. Certify all three disclosures.

**Privacy policy URL:**
`https://github.com/irumvag/auto-video-pip/blob/main/PRIVACY.md`

## Notes for review (optional field)
To test: open any YouTube video, press play, then switch to another tab. The video appears in Picture-in-Picture. Switch back and it returns to the page. It needs Chrome 134 or newer; if PiP doesn't open, allow "Automatic picture-in-picture" at chrome://settings/content/autoPictureInPicture.
