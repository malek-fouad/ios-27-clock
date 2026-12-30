---
name: ios-clock-specs
description: Exact 1:1 behavioral specifications for all four iOS 26 iPhone Clock tabs (World Clock, Alarms, Stopwatch, Timers) including custom 1-15 minute snooze, dual stopwatch faces, and multi-timers. Use when implementing or verifying any Clock feature or state logic.
---
# iOS 26 Clock Functional Specifications

Implement every tab to match native iOS 26 Clock behavior closely. Do not simplify interactions into generic HTML forms unless explicitly asked.

## 1. World Clock Tab
- **List View**: Each row displays:
  - Left: Relative day & hour offset (`Today, +0HRS`, `Tomorrow, +7HRS`, `Yesterday, -5HRS`) above the city name.
  - Right: Large tabular-nums time (`12:30 AM` or `00:30` respecting 12h/24h setting) OR live mini analog clock face (white face 06:00–17:59 local time, dark face 18:00–05:59 local time) when toggled/viewed.
- **Edit Mode**: Tapping `Edit` reveals red minus delete buttons on the left and drag handles on the right for reordering. Confirming with `✓` or `Done` saves order.
- **Add City (`+`)**: Searchable glass modal filtering a comprehensive city/IANA timezone catalog (`Intl.supportedValuesOf('timeZone')` mapped to friendly city + country labels), grouped alphabetically with instant filter and duplicate prevention.

## 2. Alarms Tab
- **Sections**:
  1. **Sleep | Wake Up** header card at top: shows current bedtime/wake schedule or `No Alarm` with a `Change` / `Set Up` pill button opening a quick schedule sheet (wake time, wake days, sound, toggle).
  2. **Other** alarms list: sorted chronologically by time of day. Each row displays time, label + recurrence summary (e.g., `Alarm, Every weekday`), and an iOS green toggle switch. Disabled alarms dim cleanly.
- **Add / Edit Alarm Sheet**:
  - Scroll-wheel time picker (12h AM/PM or 24h).
  - **Repeat**: Multi-select Sunday–Saturday with smart summary (`Never`, `Every day`, `Weekdays`, `Weekends`, or abbreviated days like `Mon, Wed, Fri`).
  - **Label**: Editable text input (default `Alarm`).
  - **Sound**: Navigates into the iOS Sound Picker (`ios-audio-engine`).
  - **Snooze**: Toggle switch (`on` by default).
  - **Snooze Duration (iOS 26)**: When Snooze is enabled, expose a selector from **1 minute to 15 minutes** (default `9 min`).
  - **Delete Alarm**: Red destructive button at bottom when editing an existing alarm.
- **Ringing & Snooze Engine**:
  - Checks active alarms against current wall-clock time without double-firing within the same minute.
  - Tapping **Snooze** schedules a snooze instance for `now + snoozeDurationMinutes * 60_000` and displays a live snooze countdown indicator on the alarm list.
  - Sliding **Slide to Stop** (default dismissal gesture) or tapping **Stop** (when the Settings accessibility toggle for single-tap Stop is enabled) stops playback cleanly; one-off alarms (`Repeat: Never`) automatically toggle off after firing.

## 3. Stopwatch Tab
- **Dual Swipeable Faces** (horizontal swipe or click pagination dots at center):
  - **Face 1 (Digital)**: Ultra-large tabular-nums readout (`MM:SS.cc`, switching cleanly to `H:MM:SS.cc` if ≥ 1 hour).
  - **Face 2 (Analog)**: Classic iPhone chronograph dial with 60-second tick marks, sub-second markings, primary orange sweep second hand, secondary blue current-lap hand (visible after first lap), inner 30-minute sub-dial, and compact digital readout centered below the hub.
- **Controls**: Two circular glass buttons flanking the page dots:
  - Right: `Start` (green) ↔ `Stop` (red).
  - Left: `Lap` (active while running, dimmed when at 00:00.00) ↔ `Reset` (active while paused with elapsed > 0).
  - **Keyboard Shortcut (iOS 27)**: Pressing the hardware **Spacebar** starts, pauses, and resumes the stopwatch. Disable this shortcut whenever focus is inside a text input or an open modal/sheet.
- **Lap Table**:
  - Top row is always the live ticking current lap (`Lap N`).
  - Completed laps appear newest-first below.
  - Once **2 or more completed laps** exist, highlight the **fastest completed lap in green (`#30D158`)** and the **slowest completed lap in red (`#FF453A`)**. Never highlight the in-progress current lap.

## 4. Timers Tab
- **Setup View**:
  - 3-column scroll-wheel picker: `hours` (0–23), `min` (0–59), `sec` (0–59).
  - Options card: `Label` text field and `When Timer Ends` picker (all ringtones plus **`Stop Playing`** at the bottom, which silences active audio/displays silent completion without ringing).
  - Circular `Cancel` (dimmed when idle) and `Start` (green) buttons.
- **Active Multi-Timers**:
  - Support **multiple simultaneous timers** running independently.
  - Primary/expanded timer displays a smooth animated orange radial progress ring, large countdown digits, and the calculated target completion time with a bell icon (`🔔 1:15 PM`, dimmed when paused).
  - Each active timer supports `Pause` / `Resume`, `Cancel` / delete, and tapping a compact timer row expands it to the full radial view.
- **Recents Section**:
  - Automatically records unique recent timer durations (with labels) beneath the setup/active area, each with a one-tap circular green play button to launch immediately and swipe/edit delete support.
- **Completion State**: Displays a ringing glass banner/modal with **Slide to Stop** as the default dismissal gesture (with an in-app Settings accessibility toggle to switch back to single-tap **Stop**) and `Repeat` actions (or silent completion if set to `Stop Playing`).

## 5. In-App Settings Sheet
- Accessible from a subtle header/shell control.
- Persists user preferences in `ios-clock-v1`: **12h/24h time format**, **Liquid Glass opacity level** (`--glass-opacity`), **Slide to Stop vs. single-tap Stop** accessibility toggle, and **Alarm & Timer volume** (0–100%).