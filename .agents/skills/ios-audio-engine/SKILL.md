---
name: ios-audio-engine
description: Manages native iOS 26 ringtones (including Reflection remixes and Little Bird), audio conversion scripts, manifest generation, Web Audio playback, and custom ringtone uploads. Use when building the Sound Picker, audio engine, or processing files in raw-audio/.
---
# iOS 26 Ringtone & Web Audio Engine

## Local Asset Pipeline (Do Not Scrape Websites)
1. Never scrape third-party ringtone sites. Expect the user to place native `.m4r`, `.m4a`, or `.mp3` files into `raw-audio/`.
2. Maintain a runnable CLI script at `.agents/skills/ios-audio-engine/scripts/build-ringtone-manifest.mjs`.
   - When using the script, run `node .agents/skills/ios-audio-engine/scripts/build-ringtone-manifest.mjs --help` first as a black box before reading its source.
   - The script should use `ffmpeg` (if installed) to normalize and convert `raw-audio/**/*.{m4r,m4a,mp3}` to web-safe `.mp3` files in `public/audio/` and emit `public/audio/manifest.json`.
   - Add `raw-audio/` and `public/audio/*.mp3` to `.gitignore` so copyrighted Apple audio assets stay local if the project is pushed to GitHub.

## Exact iOS 26 Sound Picker Grouping
Structure `public/audio/manifest.json` and the Sound Picker UI to match iOS 26:
1. **Custom** (top section when user has imported files): Includes an **`Import Ringtone (≤ 30s)`** action mimicking iOS 26's "Use as Ringtone" feature. Validate `.mp3`/`.m4a`/`.wav` duration ≤ 30 seconds, store the Blob in IndexedDB, and allow deleting custom tones.
2. **Reflection (Expandable Disclosure Group)**:
   - Default `Reflection`
   - iOS 26 remixes: `Buoyant`, `Dreamer`, `Pond`, `Pop`, `Reflected`, `Surge`
3. **New & Modern (Encore Infinitum)**:
   - Featured iOS 26 original: `Little Bird`
   - iOS 17/18 tones (e.g., `Arpeggio`, `Breaking`, `Canopy`, `Chalet`, `Chirp`, `Daybreak`, `Departure`, `Dollop`, `Journey`, `Kettle`, `Mercury`, `Milky Way`, `Quad`, `Radial`, `Scavenger`, `Seedling`, `Shelter`, `Sprinkles`, `Steps`, `Storytime`, `Tease`, `Tilt`, `Unfold`, `Valley`)
4. **Classic (Expandable Sub-list)**: Legacy favorites (`Radar`, `Apex`, `Beacon`, `Bulletin`, `Chimes`, `Circuit`, `Constellation`, `Cosmic`, `Crystals`, `Hillside`, `Illuminate`, `Marimba`, `Night Owl`, `Opening`, `Playtime`, `Presto`, `Ripples`, `Sencha`, `Signal`, `Silk`, `Slow Rise`, `Stargaze`, `Summit`, `Twinkle`, `Uplift`, `Waves`).
5. **Bottom Option**: `None` (for Alarms) or `Stop Playing` (for Timers).

## Web Audio Playback Rules
- **Single Shared `AudioContext`**: Lazily create one shared `AudioContext` and unlock it on the first pointerdown/keydown event anywhere in the app.
- **Independent Alarm & Timer Volume (iOS 27)**: Route all alarm and timer playback (including synthesized fallbacks) through a dedicated Web Audio `GainNode` (0–100%, persisted in `ios-clock-v1`) controllable from the in-app Settings sheet, separate from general system/ringtone volume and reflected live when previewing tones in the Sound Picker.
- **Autoplay Safety**: If an alarm or timer fires while the browser still blocks audio playback, show a prominent pulsing orange **"Tap to Unmute / Sound Alarm"** pill inside the ringing modal and trigger Web Vibration API (`navigator.vibrate`) where supported.
- **Gapless Looping & Preview**:
  - Tapping a ringtone in the Sound Picker immediately previews it and stops any previously playing preview.
  - Leaving the Sound Picker immediately stops the preview.
  - Ringing alarms/timers loop seamlessly until `Snooze` or `Stop` is pressed.
- **Graceful Synthesized Fallback**: If `public/audio/<file>.mp3` is absent (for example, before the user populates `raw-audio/`), fall back automatically to a clean Web Audio API synthesized chime (gentle polyphonic marimba/bell pattern) so every tone entry remains testable without runtime errors.