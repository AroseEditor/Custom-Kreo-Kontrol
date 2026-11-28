# Custom Kreo Kontrol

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

## Structure

```
app/            the Electron app (this is what you run)
  main.js         Electron main process, settings, IPC
  src/            device I/O, light engine, audio engine, keymap/remap
  native/         WASAPI loopback capture (custom N-API addon)
  renderer/       UI
recon/          protocol reverse-engineering notes, scripts, captured traffic
```

## Running it

```
run.bat     launch for testing (dev mode)
exe.bat     build a proper installer → app/dist/Custom Kreo Kontrol Setup.exe
```

Audio Reactive needs the real output device you're listening through selected in its "Listen to" dropdown (defaults to your system default device).

## Author

ayush.ue5
