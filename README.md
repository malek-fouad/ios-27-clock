# iOS 27 Clock — Web Replica

A 1:1 iOS 27 iPhone Clock web replica built with React 19, TypeScript, Vite, real WebGL Liquid Glass refraction, Apple spring physics, drift-free timing engines, and an 84-tone Web Audio API engine.

![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![WebGL Liquid Glass](https://img.shields.io/badge/Liquid%20Glass-WebGL%20%2B%20SVG-FF9F0A)
![Vitest](https://img.shields.io/badge/Vitest-62%20tests-6E9F18?logo=vitest&logoColor=white)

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
- **Timers** — 3-column `hours` / `min` / `sec` `ScrollWheelPicker`, simultaneous independent multi-timers, orange radial progress ring with calculated bell completion time, one-tap `Recents`, `Stop Playing` mode, and a global `ringingQueue`-driven **`RingingOverlay`** with warm rim-lit **`SlideToStop`** (or single-tap Stop toggle in Settings).

### Liquid Glass & Apple Spring Choreography
- **WebGL + SVG Optical Refraction** — Combines [`@ybouane/liquidglass`](https://github.com/ybouane/liquidglass) across **3 scoped WebGL roots** (`DeviceFrame` floating `TabBar`, `ChooseCitySheet` zero-DOM-clone `<canvas>` fast-path `Search` pill, and `RingingOverlay` `SlideToStop` knob) with biconvex Snell's-law 3-channel RGB dispersion SVG filters (`LiquidGlassFilters`) and full Safari/Firefox CSS blur fallbacks.
- **Apple Spring Physics** — Built on `motion` (`visualDuration` + `bounce` springs) with `<MotionConfig reducedMotion="user">`: modal sheet slide-up, header drag-down-to-dismiss, underlying viewport card pushback (`scale(0.94)`), multi-level horizontal navigation push/pop (`Sound`, `Repeat`, `Classic`), inline Snooze accordion, and `SwipeToDeleteRow`.
- **In-App Settings Sheet** — Toggle 12h/24h time format, tune `--glass-opacity` live, switch `Slide to Stop` vs. single-tap `Stop`, and adjust dedicated Alarm & Timer volume.

### 84-Tone Audio Engine
- Dedicated Web Audio API `GainNode` synced live to Settings volume.
- Native iOS 26/27 catalog layout: **`Radial (Default)`** pinned at the top, expandable `Reflection` remix group, `Little Bird`, Encore Infinitum list, dedicated horizontal-push **`Classic`** sub-page, and `None` / `Stop Playing`.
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
- **Quality Gates**: Vitest unit tests (62 tests across timing math, recurrence, DST, snooze, laps, audio engine, IndexedDB, and persistence) + `oxlint` + strict `tsc`.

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
| `npm test` | Run Vitest unit test suite (62 tests) |
| `npm run lint` | Run `oxlint` static analysis |

---

## Disclaimer

This is a **non-commercial educational web UI replica** created to explore optical refraction, WebGL shaders, Apple spring physics, and drift-free browser timing. All trademarks—including **Apple**, **iOS**, **iPhone**, and **San Francisco (SF Pro)**—belong to Apple Inc. No proprietary Apple font or ringtone audio files are distributed in this repository.
