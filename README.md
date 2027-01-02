# iOS 27 Clock — Web & Windows Desktop Replica

A 1:1 iOS 27 iPhone Clock replica built with React 19, TypeScript, Vite, real WebGL Liquid Glass refraction, Apple spring physics, drift-free timing engines, an 84-tone Web Audio API engine, and a native Tauri v2 Windows system-tray desktop app.

![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![WebGL Liquid Glass](https://img.shields.io/badge/Liquid%20Glass-WebGL%20%2B%20SVG-FF9F0A)
![Tauri v2](https://img.shields.io/badge/Tauri-v2%20Windows-24C8DB?logo=tauri&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-65%20tests-6E9F18?logo=vitest&logoColor=white)

### Live Demo

**[https://malek-fouad.github.io/ios-27-clock/](https://malek-fouad.github.io/ios-27-clock/)**

---

## Preview

| World Clock | Alarms | Timers |
| :---: | :---: | :---: |
| <img src="docs/screenshots/world-clock.png" alt="World Clock tab with WebGL Liquid Glass tab bar refraction" width="260" /> | <img src="docs/screenshots/alarms.png" alt="Alarms tab with Sleep | Wake Up schedule and LiquidSwitch toggles" width="260" /> | <img src="docs/screenshots/timers.png" alt="Timers tab with 3-column scroll wheel picker and Recents" width="260" /> |

---

## Features

### Four Native Clock Tabs
- **World Clock** — IANA timezone search with bottom floating Liquid Glass search bar and orange A–Z scrubber rail, live `Today` / `Tomorrow` / `Yesterday` day labels, hour and half-hour offsets, Digital & day/night Analog face toggle, Edit-mode delete/reorder, swipe-to-delete, and duplicate prevention.
- **Alarms** — `Sleep | Wake Up` schedule card, chronologically sorted `Other` alarms, Add/Edit sheet with custom **1–15 minute Snooze Duration** wheel, midnight- and DST-safe recurrence (`Never`, `Every day`, `Weekdays`, `Weekends`, or custom days), same-minute deduplication, one-off auto-disable on Stop, and iOS 26/27 elongated capsule **`LiquidSwitch`** toggles with pointer scrubbing and refracting glass morph.
- **Stopwatch** — Drift-free monotonic `performance.now()` + wall-clock reload hydration, swipeable **Digital** and **Analog** SVG chronograph faces (60 ticks, 240 sub-ticks, 30-min sub-dial, secondary blue lap hand), live `Lap N` row with fastest green (`#30D158`) / slowest red (`#FF453A`) highlighting, and hardware `Spacebar` start/pause/resume shortcut.
- **Timers** — 3-column `ScrollWheelPicker` with stationary `hour`/`hours` / `min` / `sec` labels, remembered duration & ringtone persisted across completions and reloads, simultaneous independent multi-timers, orange radial progress ring with calculated bell completion time, one-tap `Recents`, `Stop Playing` mode, and a global `ringingQueue`-driven **`RingingOverlay`** with warm rim-lit **`SlideToStop`** (or single-tap Stop toggle in Settings).

### Liquid Glass & Apple Spring Choreography
- **Unified WebGL + Directional Specular Rim** — Powers the floating `TabBar` AND all header/action buttons across all 4 tabs (`Edit`, `+`, `Clock`, `CHANGE`/`SET UP`, `Lap`/`Reset`/`Start`/`Stop`, `Cancel`/`Start`/`Pause`/`Resume`, `Recents` play) on **Root 1** (zero extra WebGL contexts), with two-layer `content` / `overlay` compositing so scrolled in-flow buttons visibly refract through floating header pills and `TabBar` with zero self-echo. Combines [`@ybouane/liquidglass`](https://github.com/ybouane/liquidglass) with crisp `135deg` Fresnel specular rims (`specular: 0` for clean blotch-free interiors), `ChooseCitySheet` `<canvas>` fast-path `Search` pill, `RingingOverlay` & Settings `SlideToStop` WebGL preview, and procedural Snell's-law SVG fallbacks.
- **Authentic iOS Status Bar & Controls** — SF Symbols cellular bars, 3-piece solid filled Wi-Fi, cap-height centered proportional battery pill with spring-morphing **Battery Percentage** toggle, and smooth **`LiquidSlider`** / **`LiquidSwitch`** controls.
- **Apple Spring Physics** — Built on `motion` (`visualDuration` + `bounce` springs) with `<MotionConfig reducedMotion="user">`: modal sheet slide-up, header drag-down-to-dismiss, underlying viewport card pushback (`scale(0.94)`), multi-level horizontal navigation push/pop (`Sound`, `Repeat`, `Classic`), inline Snooze accordion, and `SwipeToDeleteRow`.
- **In-App Settings Sheet** — Toggle 12h/24h time format, tune `--glass-opacity` live, switch `Slide to Stop` vs. single-tap `Stop` with a live WebGL preview, adjust dedicated Alarm & Timer volume, toggle **Battery Percentage**, toggle frame-rate-independent **Smooth Scrolling**, and switch web desktop **Scale to Fit Window** vs. full-size scrollable mode.

### 84-Tone Audio Engine
- Dedicated Web Audio API `GainNode` synced live to Settings volume.
- Exact native iOS ringtone order: **`Radial (Default)`** through **`Valley`**, expandable `Reflection` remix group, `Little Bird`, dedicated horizontal-push alphabetical 52-tone **`Classic`** sub-page (`< Sound`), and `None` / `Stop Playing`.
- IndexedDB custom ringtone import (`≤ 30s` guard) with instant preview switching and cleanup.
- Autoplay-blocked recovery with a pulsing **Tap to Unmute** pill when browsers block background audio.
- Automatic **Web Audio API synthesizer fallback** when local `.mp3` files are absent (used on GitHub Pages so zero 404 audio requests occur).

---

## Tech Stack & Architecture

- **Framework**: React 19, TypeScript (strict mode + `verbatimModuleSyntax`), Vite 8, CSS Modules.
- **UI & Graphics**: `@ybouane/liquidglass` (WebGL refraction), procedural Snell's-law SVG displacement maps, `motion` (Apple spring transitions), `tabular-nums` + vertically centered San Francisco colon features (`"tnum" 1, "calt" 1, "case" 1`).
- **Scoped WebGL Roots**: Keeps WebGL context count minimal and avoids capturing animated DOM subtrees (`data-dynamic` is never placed on `<main>`). `ChooseCitySheet` uses an offscreen `<canvas>` fast path to stay instant even with 450+ city rows.
- **Timing & Persistence**: Never accumulates time inside `setInterval` or `requestAnimationFrame`. Stores monotonic `performance.now()` + wall-clock `Date.now()` anchors in versioned `localStorage` (`ios-clock-v1`), safely hydrating elapsed/remaining timers, active snoozes, and DST transitions across reloads.
- **Font Subsetting**: Locally extracted SF Pro fonts are subsetted to 10 WOFF2 weights (`SF Pro Display` `200–700`, `SF Pro Text` `400–700`, ~301 KB total) with graceful system font fallback in public CI builds.
- **Quality Gates**: Vitest unit tests (65 tests across timing math, recurrence, DST, snooze, laps, audio engine, ringtone catalog, IndexedDB, and persistence) + `oxlint` + strict `tsc` + Tauri `cargo check`.

---

## Windows Desktop App (Tauri v2)
Run the Clock natively on Windows in the background with system-tray integration:
- **Frameless iPhone Window** — Transparent `409×868` iPhone bezel centered on desktop with **Dynamic Island** drag-to-move (`startDragging()`) and hover-revealed **Settings** & **Hide to tray** micro-buttons.
- **System Tray Background Mode** — Closing the window hides it to the tray instead of exiting; left-click the tray icon to toggle visibility, or right-click for **Show Clock** / **Quit**. Enforces a single-instance lock so relaunching focuses the existing window.
- **Rust Wake Scheduler & Notifications** — A 500ms background Rust scheduler (`src-tauri/src/scheduler.rs`) tracks synced alarms, sleep wake-ups, and timers, firing native Windows toast notifications and automatically bringing the Clock window forward when alerts trigger.
- **Desktop Settings** — Inside **Settings → Desktop** (shown only inside Tauri), toggle **Launch at Windows Startup** (`--minimized` autostart into the tray) and **Always on Top**.

```sh
npm run desktop:dev     # Launch Tauri v2 dev window
npm run desktop:build   # Build release .exe, NSIS setup, and MSI installers
```

---

## Getting Started

```bash
git clone https://github.com/malek-fouad/ios-27-clock.git
cd ios-27-clock
npm install --ignore-scripts
npm run dev
```

> **Note on `--ignore-scripts`:** `@ybouane/liquidglass@1.0.3` includes an upstream `postinstall` hook (`patch-package`) that fails in standard installs when devDependencies aren't present. Passing `--ignore-scripts` skips that hook cleanly.

Open `http://localhost:5173`. On desktop, the app renders inside a centered `393×852` iPhone viewport frame with a fullscreen toggle and toolbar Settings button; on mobile devices it runs edge-to-edge.

### Optional: Local SF Pro Fonts & Native Ringtones

Proprietary Apple fonts and ringtone binaries are intentionally excluded from this repository (`.gitignore`). Without them, the app runs seamlessly using your OS system font stack and the built-in Web Audio API synthesizer.

To use your own local assets during development:
1. **Ringtones** — Place local `.m4r`, `.m4a`, or `.mp3` files into `raw-audio/` and run:
   ```bash
   node scripts/build-ringtone-manifest.mjs
   ```
   This converts them to normalized `.mp3` files in `public/audio/` (using system `ffmpeg` or the bundled `ffmpeg-static` devDependency) and generates `public/audio/manifest.json`.
2. **Typography** — Place subsetted `.woff2` files matching `src/styles/fonts.css` in `public/fonts/`.

---

## Scripts & Testing

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the Vite development server (`http://localhost:5173`) |
| `npm run build` | Type-check (`tsc -b`) and build production bundle to `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run typecheck` | Run strict TypeScript checks on app and node configs |
| `npm test` | Run Vitest unit test suite (65 tests) |
| `npm run lint` | Run `oxlint` static analysis |
| `npm run desktop:dev` | Run the Tauri v2 Windows desktop app in dev mode |
| `npm run desktop:build` | Build Tauri v2 release `.exe`, NSIS, and MSI installers |

---

## Disclaimer

This is a **non-commercial educational web UI replica** created to explore optical refraction, WebGL shaders, Apple spring physics, and drift-free browser timing. All trademarks—including **Apple**, **iOS**, **iPhone**, and **San Francisco (SF Pro)**—belong to Apple Inc. No proprietary Apple font or ringtone audio files are distributed in this repository.
