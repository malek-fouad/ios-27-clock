---
description: Core architecture, accuracy invariants, iOS 26 design tokens, and verification gates for the 1:1 iPhone Clock web replica.
---
# iPhone Clock Web Replica — Workspace Rules

## Stack & Project Structure
- **Framework**: React 19 + TypeScript (strict mode) + Vite + Vitest.
- **Styling**: Custom CSS variables + CSS Modules (preferred over utility-only overrides for SVG refraction filters, complex glass borders, and scroll-wheel physics).
- **Layout**: Mobile-first iPhone viewport shell (`393×852` centered preview frame on desktop with an optional fullscreen toggle; edge-to-edge on mobile devices).
- **State & Persistence**: Persist World Clocks, Alarms, Sleep Schedule, Stopwatch state, Active/Recent Timers, and Settings in versioned `localStorage` (`ios-clock-v1`). Store user-imported custom ringtone audio blobs in IndexedDB.

## Non-Negotiable Timing Invariants
- **Never accumulate time inside `setInterval` or `requestAnimationFrame`.**
  - **Stopwatch & Timers**: Store monotonic `startedAt` (`performance.now()`) + wall-clock anchor (`Date.now()`) + `accumulatedMs` so elapsed/remaining time remains exact across background tab throttling and page reloads.
  - **World Clock & Alarms**: Derive all displayed times and next-fire triggers from `Date.now()` and `Intl.DateTimeFormat` with IANA time zones.
- **Clean up all timers, RAF loops, and audio nodes** on unmount.

## Core iOS 26 Visual Tokens
- **Canvas**: OLED pure black `#000000`, elevated dark surfaces `#1C1C1E` / translucent glass layers.
- **Accent Palette**: iOS Orange `#FF9F0A`, Start Green `#30D158`, Stop/Destructive Red `#FF453A`, Secondary Label `rgba(235, 235, 245, 0.6)`.
- **Typography**: `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", system-ui, sans-serif`.
- **Anti-Jitter Rule**: Apply `font-variant-numeric: tabular-nums` to **every** clock readout, alarm time, stopwatch counter, lap row, and timer countdown.

## Skill Routing
- Styling, modals, tab bar, or refraction filters → follow `ios26-liquid-glass`.
- Tab behavior, edge cases, or controls → follow `ios-clock-specs`.
- Ringtones, sound picker, `ffmpeg` manifest scripts, or Web Audio playback → follow `ios-audio-engine`.
- Visual inspection and browser testing after completing a feature → follow `clock-visual-qa`.

## Verification Gate
Before marking any milestone complete:
1. Run `npm run typecheck` (or `npx tsc --noEmit`).
2. Run `npm test` (unit tests for time math, recurrence, snooze, and lap calculations).
3. Run `npm run build` and confirm zero errors.
4. Visually verify the running app via the `clock-visual-qa` skill.