---
name: ios26-liquid-glass
description: Builds iOS 26 Liquid Glass surfaces, floating glass pill tab bars, SVG optical refraction filters, specular borders, and translucent sheets. Use whenever creating or styling Clock app UI components, buttons, pickers, modals, or navigation bars.
---
# iOS 26 Liquid Glass UI System

## Architecture Rules
1. Maintain reusable SVG filter definitions in a single mounted `<LiquidGlassFilters />` component at the app root (document custom filter parameters in `references/svg-refraction.md` if you add variants).
2. **Real Optical Refraction + Graceful Fallback**:
   - In Chromium browsers, apply subtle edge refraction on key floating glass surfaces (bottom tab bar pill, circular header action pills, floating Stopwatch/Timer control buttons, and active Alarm buttons) using an inline SVG `<filter>` with `feImage` (smooth radial/bevel displacement map) + `feDisplacementMap` referenced via `backdrop-filter: url(#liquid-glass-pill) blur(14px) saturate(180%)`.
   - Always guard with `@supports` and provide a clean fallback (`backdrop-filter: blur(24px) saturate(190%) brightness(1.08)`) for Safari and Firefox so glass never collapses to flat gray.
3. **Layered Specular Depth**:
   - Combine translucent fill (`rgba(38, 38, 42, var(--glass-opacity, 0.42))` in dark mode), hairline gradient border (`1px solid rgba(255, 255, 255, 0.16)`), top specular highlight (`inset 0 1px 0 rgba(255, 255, 255, 0.28)`), and soft ambient drop shadow.
   - **Liquid Glass Opacity Slider (iOS 27)**: Expose a CSS custom property (`--glass-opacity`) controlled from the in-app Settings sheet, smoothly scaling glass surfaces from ultra-clear to fully tinted while keeping text legible.
   - Interactive glass pills must scale smoothly (`scale(0.96)` on press) with a subtle bright specular bloom on pointer down.

## Mandatory iOS 26 Clock Surfaces
- **Floating Pill Tab Bar**:
  - Must float above the bottom edge (`bottom: 16px`, rounded capsule `border-radius: 999px`) with an active sliding liquid-glass highlight lens behind the selected tab (`World Clock`, `Alarms`, `Stopwatch`, `Timers`).
  - Scrollable lists (`World Clock`, `Alarms`, `Timers`) MUST extend underneath the floating tab bar with bottom padding so text and toggles visibly pass and refract behind the glass capsule while scrolling.
- **Header Action Pills**: Top-left (`Edit`) and top-right (`+`) controls use floating translucent glass capsules/circles instead of legacy flat text links.
- **Modal Sheets (Add City, Edit Alarm, Sound Picker)**: Use rounded translucent glass sheets with grabber pills, blurred backdrop scrim, and circular glass `✕` (cancel) and `✓` (confirm orange/glass) header buttons.
- **Ringing Alarm Screen (& Ringing Timer Overlay)**: Full-screen blurred dark glass overlay featuring large centered time + alarm/timer label, the enlarged orange **Snooze** pill (for Alarms when enabled; `Repeat` for Timers), and iOS 27's **Slide to Stop** glass slider as the default stop control. Support switching back to a single-tap dark translucent glass **Stop** button when the user enables the accessibility toggle in Settings.
- **Scroll-Wheel Pickers**: Replicate iOS 3D cylindrical drum pickers (time & timer H/M/S) with inertia snapping, wheel/touch drag support, keyboard accessibility, and a translucent glass center selection pill.

## Performance & Accessibility
- Keep SVG displacement filters limited to persistent chrome and key controls—never attach heavy `feDisplacementMap` filters to 20+ scrolling list rows.
- Respect `@media (prefers-reduced-transparency: reduce)` (increase background opacity cleanly) and `@media (prefers-reduced-motion: reduce)` (disable spring bounces).