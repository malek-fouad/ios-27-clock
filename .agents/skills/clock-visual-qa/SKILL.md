---
name: clock-visual-qa
description: Visually verifies the iPhone Clock web app in a live browser at iPhone viewport dimensions, checks Liquid Glass refraction, console errors, and interactive state transitions. Use after completing any UI component, tab, or bug fix.
---
# Visual & Interactive QA Protocol

Run this verification loop whenever a tab, modal, or styling change is finished.

## 1. Boot & Inspect in Browser Subagent
1. Ensure the Vite dev server is running (`npm run dev`).
2. Open the app in the Browser subagent at iPhone 16/17 viewport dimensions **`393×852`** (dark color scheme).
3. Assert **zero** browser console errors, React warnings, failed network requests (excluding expected missing optional local ringtone files that properly fall back), or unhandled promise rejections.

## 2. Visual Fidelity Checklist (Compare Against Reference Screenshots)
- **Liquid Glass Tab Bar**: Scroll a long list (World Clock or Alarms) and verify rows visibly pass underneath the floating capsule tab bar with blur/refraction intact—no opaque black rectangle blocking content.
- **Typography & Jitter**: Watch the Stopwatch running for 3 seconds and confirm digits stay rock-steady (`tabular-nums`) with zero horizontal shaking.
- **Alignment & Safe Areas**: Verify header pills (`Edit`, `+`), modal sheets, and circular buttons have balanced padding and no horizontal overflow (`scrollWidth <= clientWidth`).
- **Contrast**: Verify orange (`#FF9F0A`), green (`#30D158`), red (`#FF453A`), and secondary labels remain clearly readable over translucent glass surfaces.

## 3. Interactive Smoke Checks
- **World Clock**: Add a city, verify live relative offset text, toggle Edit mode, delete a city, reload page and confirm persistence.
- **Alarms**: Create an alarm with custom Snooze Duration (e.g., `5 min`), toggle it off/on, verify state persists after reload.
- **Stopwatch**: Start, record 3 laps of different lengths, verify fastest is green and slowest is red, swipe/toggle to the Analog face and verify hands move smoothly, Stop, then Reset.
- **Timers**: Start 2 simultaneous timers, pause one, verify Recents updates, and cancel both cleanly.

## 4. Reporting
Capture screenshots of any modified views, compare them against any user-provided iOS 26 reference screenshots, list any remaining visual discrepancies, and fix blocking defects before finishing the turn.