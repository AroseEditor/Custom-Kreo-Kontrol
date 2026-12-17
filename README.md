# Custom Kreo Kontrol

<p align="center">
  <img src="app/renderer/icon.png" width="96" height="96" alt="Custom Kreo Kontrol icon" />
</p>

![platform](https://img.shields.io/badge/platform-Windows-0078D6?style=flat-square&logo=windows)
![electron](https://img.shields.io/badge/Electron-45-47848F?style=flat-square&logo=electron&logoColor=white)
![node](https://img.shields.io/badge/Node.js-26-339933?style=flat-square&logo=node.js&logoColor=white)
![native](https://img.shields.io/badge/native_addon-C%2B%2B%20%2F%20N--API-00599C?style=flat-square&logo=cplusplus&logoColor=white)
![status](https://img.shields.io/badge/status-active-success?style=flat-square)
![author](https://img.shields.io/badge/author-ayush.ue5-9f00c2?style=flat-square)
![license](https://img.shields.io/badge/license-private-lightgrey?style=flat-square)

A from-scratch replacement for the Kreo KB Hub software, built for the Kreo Hive 75 keyboard (VID `0x258A` / PID `0x010C`, a rebadged Tecware Alloy 75).

Reverse-engineered the USB HID protocol from scratch (no code copied from the original app) by capturing live HID traffic and matching it against the device's own config files, then built an original Electron app on top of it with real liquid-glass UI, all of Kreo's stock features, and several custom ones Kreo doesn't have.

## What it does

**All of Kreo Hub's features, reimplemented:**
- Device info, autorun, tray behavior, tap/debounce settings
- Key assignment — Default/FN1 layers, visual keyboard editor, remap applied at the Windows level (`Scancode Map`, survives reboot)
- Game mode — lock the Windows key for competitive play
- Macro recording (record while the window is focused, stored per profile)
- Light effects — Static, Static Per Key (click-to-paint, multicolor toggle), Breathing, Color Cycle, Color Wheel, Sinewave, Color Windmill, Color Waterfall, Raindrops, Twinkling Stars, Retro Snake, Neon Stream, Blossom — all driven by a real 96-LED live HID frame, not a lookup to hardware effect IDs

**Custom — not in Kreo Hub:**
- **Audio Reactive** — real WASAPI loopback capture (works with any output device: speakers, USB/Bluetooth headphones) + an actual FFT, no gimmicks. Presets: Audio Dance, Destiny, Light Field Change, Blooming, Pearl Falling Jade, Cloud Follow the Wind, Mountains and Flowing, Raining, Spectrum Sweep, Gamer (WASD/Space/arrows only), Selective (circle grows from a chosen key)
- Every audio preset lets you pick **what it reacts to** (bass / mids / treble / overall volume) and **how color behaves** (fixed color, multicolor cycling, or color that shifts with intensity) — independent of each other
- **"React to music intensity"** — a generic toggle available on *every* light effect (not just the Audio Reactive ones): layers live brightness + hue shift from bass/mid/treble/volume on top of whatever the effect is already doing
- **Lyrics** — shows the current song lyric word-by-word, lit up letter by letter on the keyboard with a fade, fed by a companion Spicetify extension (see below). Works even with Spotify minimized and the lyrics view closed, since it pulls timed lyrics directly rather than reading the screen.

## Lyrics (Spicetify integration)

`spicetifyplugin/extension.js` is a Spicetify extension that talks to the app over a local WebSocket (`ws://127.0.0.1:38219`, loopback only). It fetches word-timed lyrics the same way the **Spicy Lyrics** Spicetify extension does — the same public API (`api.spicylyrics.org`), authenticated with your own Spotify session token, decoded with a from-scratch reimplementation of their `SLObjPack` binary format (not copied from their source — the wire format was reverse-engineered from their public repo and this is a clean-room decoder) — then drives word timing off `Spicetify.Player.getProgress()` directly. If that fails for a track (no cached data, unsynced lyrics, network issue), it falls back to reading Spicy Lyrics' own on-screen rendering live (needs its Lyrics view open in that case).

**Setup:**
- Easiest: when building the installer, answer **Yes** to the "automatically install Spicetify + Spicy Lyrics + the keyboard lyrics extension" prompt (off by default). It checks Spotify is installed, installs Spicetify + its Marketplace, installs Spicy Lyrics, registers this extension, and restarts Spotify.
- Manual: copy `spicetifyplugin/extension.js` into Spicetify's `Extensions` folder, then `spicetify config extensions extension.js` and `spicetify apply`.

## Wallpaper (Wallpaper Engine)

`wallpaper/` is a Wallpaper Engine "Web" wallpaper: a plain black (by default) background with the current lyric shown big, word-by-word, in the middle. It's fed by the exact same `ws://127.0.0.1:38219` bridge the keyboard uses — no second Spicetify extension, no duplicated fetch/decode logic. The lyrics bridge in the app (`src/lyrics-bridge.js`) now broadcasts every word it fires (and the current track's title/artist) to *every* connected client, so the keyboard and the wallpaper are just two listeners on the same stream.

Fully customizable from Wallpaper Engine's own properties panel: display mode (word-by-word or full line), font family/weight/size, text color and position, max width, background (solid color or image + fit), and an optional "song name — artist" line at the bottom. It also auto-detects rhyming words (matches the last few letters of recent words) and flashes them red-over-white for a beat before settling to the normal color — fully configurable (on/off, color, fade duration).

**Setup:**
- Easiest: when building the installer, answer **Yes** to the "install the live lyrics wallpaper into Wallpaper Engine" prompt (off by default, only offered if Wallpaper Engine is found via Steam). It copies the wallpaper into Wallpaper Engine's `projects/myprojects` folder; it then shows up under "My Wallpapers" in Wallpaper Engine.
- Manual: copy the `wallpaper/` folder into `<Wallpaper Engine install>/projects/myprojects/`.

## Structure

```
app/              the Electron app (this is what you run)
  main.js           Electron main process, settings, IPC
  src/              device I/O, light engine, audio engine, keymap/remap, lyrics bridge server
  native/           WASAPI loopback capture (custom N-API addon), key-state polling (GetAsyncKeyState)
  renderer/         UI
  build/            NSIS installer customization + bundled Spicetify/wallpaper setup scripts
spicetifyplugin/  the Spicetify extension (source of truth; app/build/ keeps a synced copy for the installer)
wallpaper/        the Wallpaper Engine lyrics wallpaper (source of truth; app/build/wallpaper keeps a synced copy for the installer)
recon/            protocol reverse-engineering notes, scripts, captured traffic
```

## Running it

```
run.bat     launch for testing (dev mode)
exe.bat     build a proper installer → app/dist/Custom Kreo Kontrol Setup.exe
```

Audio Reactive needs the real output device you're listening through selected in its "Listen to" dropdown (defaults to your system default device).

If you edit `spicetifyplugin/extension.js`, copy it to `app/build/kreoLyricsBridge.js` too before building the installer (they're not symlinked). Same for `wallpaper/` → `app/build/wallpaper/`.

## Want a feature or preset?

Open an issue describing the custom feature or light/audio preset you want — built and maintained by **ayush.ue5**.

## Author

ayush.ue5

---

## How it works (technical)

This section is the actual architecture, in code terms, for anyone extending it.

**Process layout.** It's a standard three-piece Electron app: `main.js` (Node, full OS access), `preload.js` (the only bridge between the two, built with `contextBridge.exposeInMainWorld`, no `nodeIntegration` in the renderer), and `renderer/` (plain HTML/CSS/JS, no framework, no bundler — every page is a plain `<script type="module">`). All state lives in the main process; the renderer only ever asks for it over `ipcMain.handle`/`ipcRenderer.invoke` pairs, one channel per concern (`light:setEffect`, `device:status`, `lyrics:status`, etc). There's no Redux-style store — `SettingsStore` (`src/settings.js`) is a flat JSON file on disk (`app.getPath('userData')/settings.json`), read once at startup and rewritten synchronously on every change. Simple on purpose: this app has one window and one user.

**Device I/O.** `src/device.js` wraps `node-hid`. The keyboard enumerates as multiple HID collections; the one that matters is the vendor-defined (`usagePage 0xFF00`) collection that answers a 520-byte feature report under report ID `0x06`. That report's layout was reverse-engineered by capturing real traffic with Frida while actually using the stock Kreo app (see `recon/`): bytes 0–7 are a fixed header (`06 08 00 00 01 00 7a 01`), and bytes 8 onward are 96 back-to-back RGB triplets, one per physical key's LED index (also reverse-engineered, from the vendor's own `KB.ini` config files bundled with the stock installer — same LED index numbering the hardware itself uses). `device.setLiveFrame(colors)` builds that exact buffer and calls `HID.sendFeatureReport`. Every visual effect in this app, audio-reactive or not, ultimately reduces to calling this one function 30 times a second with a different 96-entry array.

**The light engine.** `src/effects/engine.js` is a single `LightEngine` class holding one mutable `tickFn(t, dtMs) -> colors[]` closure at a time, swapped out by `setEffect(name, params)`. Every effect — `static`, `breathing`, `colorWheel`, `raindrops`, the whole list — is just a factory function that captures `params` and returns a tick closure; there's no inheritance, no effect base class, just functions returning functions. A single `setInterval` in `start(fps)` calls the current `tickFn`, optionally runs it through `applyIntensityReactive()` (an HSV hue-shift + brightness scale keyed off live audio energy, applied generically to *any* effect's output when `params.intensityReactive` is set — it doesn't know or care what produced the colors, it just remaps them), then hands the result to `device.setLiveFrame`. `resolveColor(params, level, huePhase)` is the one shared helper almost every effect calls for its actual color math, so "static color" vs "multicolor cycling" vs "color reacts to intensity" is one `switch` in one function, not three code paths per effect.

**Audio.** There is no cross-platform audio library in play — `native/wasapi_loopback` is a from-scratch N-API C++ addon (not a wrapper around something else) that opens a `IAudioClient` in loopback mode (`AUDCLNT_STREAMFLAGS_LOOPBACK`) against whatever Windows render device you pick, on its own background thread, and exposes `start()/stop()/read()/getFormat()` to JS. `src/audio/capture.js` polls `read()` on an interval and feeds raw float32 frames into `src/audio/analyzer.js`, which runs its own radix-2 FFT (`src/audio/fft.js`, hand-rolled, no `fft.js`/npm dependency) over a rolling 1024-sample window, buckets the spectrum into 16 log-spaced bands, and tracks per-band energy with simple exponential smoothing plus a hard silence gate (so "nothing playing" reads as zero, not noise amplified by its own normalization — this was a real bug caught during testing, not a hypothetical one). `getLevel(params, audio)` is the single function every audio-aware effect calls to turn "reactTo: bass/mid/treble/volume" into one 0–1 number.

**Remapping.** No kernel driver, no keyboard hook. `src/keymap-apply.js` builds a Windows `Scancode Map` binary blob and writes it to `HKLM\SYSTEM\CurrentControlSet\Control\Keyboard Layout` via an elevated `reg.exe import` (spawned through PowerShell `Start-Process -Verb RunAs`). It's OS-level, takes effect after sign-out, and survives the keyboard being unplugged — deliberately chosen over anything that depends on this app staying open.

**Macros.** Recorded by listening to real `keydown`/`keyup` events in the renderer while its window has focus (not a global hook), storing `{type, vk, t}` tuples with real relative timing, kept per-profile in settings.

**Lyrics bridge.** `src/lyrics-bridge.js` is a `ws` `WebSocketServer` bound to `127.0.0.1` only, started alongside the app. The Spicetify extension sends the full word-timing array once per song (`{type:'lyrics', words}`) plus a lightweight position ping (`{type:'position', ms, playing}`, driven by a Web Worker on the extension side so it keeps firing even when Spotify is minimized or not in focus — regular page timers get throttled by Chromium in that state, a dedicated Worker doesn't). The actual word-by-word timing is computed entirely on the Electron side, on its own `setInterval`, so it's never at the mercy of Spotify's renderer being backgrounded. Every word it fires goes two places: into `lightEngine.pushLyricWord()` for the keyboard, and broadcast as `{type:'lyricWord', text}` to every other connected client — which is how the Wallpaper Engine wallpaper gets fed without any extra extension or duplicated fetch logic. `lyricsWord` itself is a tick closure that holds a small list of `{ledIndex, appearAt}` per letter and fades previous letters out — same `tickFn` contract as every other effect, nothing special-cased in the engine loop itself.

**The installer.** `electron-builder`'s NSIS target, customized via `app/build/installer.nsh` (an `!macro customInstall` hook — electron-builder's documented extension point, not a patched template) which shows a plain `MessageBox MB_YESNO`, checks for `%APPDATA%\Spotify\Spotify.exe` before doing anything, and on yes runs a bundled PowerShell script (`app/build/setup-spicetify.ps1`) that chains Spicetify's own official install script, the Marketplace installer, a direct download of Spicy Lyrics' built `.mjs`, and `spicetify config/apply` — all through the same CLI a human would type by hand, just scripted.
