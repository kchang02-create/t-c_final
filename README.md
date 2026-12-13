# Text With Smile

A camera-driven type experiment: your smile drives the `MOUT` (mouth) axis of the custom variable font.

## Run it in VS Code

1. Unzip this folder and open it in VS Code (File → Open Folder…).
2. Install the **Live Server** extension (VS Code will suggest it — click *Install*).
3. Right-click `index.html` → **Open with Live Server**.
   It opens at `http://localhost:5500` in your browser.
4. Allow the camera when the browser asks.

Use `localhost`, not a `192.168…` address: browsers only allow the camera on `localhost` or `https`.

## Files

```
index.html                 page structure
css/style.css              all styles (landing, rainbow, iMessage chat)
js/main.js                 camera, smile reading, rainbow wave, chat bot
fonts/TextWithSmile-MOUT.ttf   variable font, one axis: MOUT  -100 frown … 0 … +100 smile
```

## Things you may want to tweak (js/main.js)

- `HOLD` — seconds a smile must be held to enter / send (default 1.0)
- `THRESH` — how big a smile counts (0–1, default 0.5)
- `sN` / `fN` lines in `readFace()` — smile and frown sensitivity
- `IMG_SUBS`, `VID_SUBS` — which subreddits the bot pulls real posts from
- `FRIEND_NEWS`, `INTROS`, `REPLIES` — the bot's own written lines
- `drawWave()` — rainbow width, speed and wave amplitude

## Publishing later

Any static host with https works (GitHub Pages, Netlify, Vercel). Upload the whole folder.

## Needs internet

The smile reader (MediaPipe, from cdn.jsdelivr.net and storage.googleapis.com) and the bot's posts (meme-api.com, reddit.com) load live. If the camera or the smile reader is unavailable, a slider appears in the bottom-right corner to stand in for your smile.
