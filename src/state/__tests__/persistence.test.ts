import { describe, expect, it } from 'vitest';
import {
  STORAGE_KEY,
  createDefaultState,
  loadPersistedState,
  savePersistedState,
} from '../persistence';

function createMemoryStorage(initial?: Record<string, string>) {
  const map = new Map<string, string>(Object.entries(initial ?? {}));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    dump: () => map,
  };
}

describe('persistence (ios-clock-v1)', () => {
  it('round-trips valid state and strips runtime startedAtPerfMs anchors', () => {
    const storage = createMemoryStorage();
    const state = createDefaultState();
    state.activeTab = 'timers';
    state.settings.use24Hour = true;
    state.settings.glassOpacity = 0.6;
    state.settings.preferSingleTapStop = true;
    state.settings.alarmTimerVolume = 0.45;
    state.settings.fullscreenDesktop = true;
    state.settings.desktopViewportFit = 'scroll';
    state.settings.showBatteryPercentage = false;
    state.settings.smoothScrolling = false;
    state.settings.lastTimerDurationSec = 5;
    state.settings.lastTimerSoundId = 'stop-playing';
    state.stopwatch = {
      status: 'running',
      accumulatedMs: 1200,
      startedAtWallMs: 1700000000000,
      startedAtPerfMs: 999.5,
      lastLapTotalMs: 500,
      laps: [{ lapNumber: 1, splitMs: 500, totalMs: 500 }],
      activeFace: 'analog',
    };

    const ok = savePersistedState(state, storage);
    expect(ok).toBe(true);

    const raw = JSON.parse(storage.dump().get(STORAGE_KEY) ?? '{}');
    expect(raw.stopwatch.startedAtPerfMs).toBeNull();

    const loaded = loadPersistedState(storage);
    expect(loaded.activeTab).toBe('timers');
    expect(loaded.settings).toEqual(state.settings);
    expect(loaded.stopwatch.startedAtPerfMs).toBeNull();
    expect(loaded.stopwatch.startedAtWallMs).toBe(1700000000000);
    expect(loaded.stopwatch.laps).toEqual(state.stopwatch.laps);
  });

  it('recovers cleanly with defaults on malformed JSON', () => {
    const storage = createMemoryStorage({ [STORAGE_KEY]: '{bad json' });
    expect(loadPersistedState(storage)).toEqual(createDefaultState());
  });

  it('recovers cleanly with defaults on unknown or missing schemaVersion', () => {
    const storage = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({ schemaVersion: 99, activeTab: 'alarms' }),
    });
    expect(loadPersistedState(storage)).toEqual(createDefaultState());

    const noVersion = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({ activeTab: 'alarms' }),
    });
    expect(loadPersistedState(noVersion)).toEqual(createDefaultState());
  });

  it('clamps out-of-range glassOpacity, alarmTimerVolume, and snoozeDurationMinutes', () => {
    const storage = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({
        schemaVersion: 1,
        activeTab: 'world-clock',
        settings: {
          glassOpacity: -1,
          alarmTimerVolume: 5,
        },
        sleepSchedule: {
          snoozeDurationMinutes: 0,
        },
        alarms: [
          {
            id: 'a1',
            hour: 7,
            minute: 30,
            label: 'Wake',
            repeatDays: [1, 2, 99, 2],
            soundId: 'radial',
            enabled: true,
            snoozeEnabled: true,
            snoozeDurationMinutes: 30,
            lastFiredMinuteKey: null,
          },
        ],
      }),
    });

    const loaded = loadPersistedState(storage);
    expect(loaded.settings.glassOpacity).toBe(0.15);
    expect(loaded.settings.alarmTimerVolume).toBe(1);
    expect(loaded.sleepSchedule.snoozeDurationMinutes).toBe(1);
    expect(loaded.alarms[0]?.snoozeDurationMinutes).toBe(15);
    expect(loaded.alarms[0]?.repeatDays).toEqual([1, 2]);
  });

  it('clamps upper glassOpacity and lower alarmTimerVolume bounds', () => {
    const storage = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({
        schemaVersion: 1,
        settings: {
          glassOpacity: 2,
          alarmTimerVolume: -0.5,
          desktopViewportFit: 'invalid',
          smoothScrolling: 'invalid',
          lastTimerDurationSec: 0,
          lastTimerSoundId: '',
        },
      }),
    });

    const loaded = loadPersistedState(storage);
    expect(loaded.settings.glassOpacity).toBe(0.85);
    expect(loaded.settings.alarmTimerVolume).toBe(0);
    expect(loaded.settings.desktopViewportFit).toBe('scale');
    expect(loaded.settings.showBatteryPercentage).toBe(true);
    expect(loaded.settings.smoothScrolling).toBe(true);
    expect(loaded.settings.lastTimerDurationSec).toBe(1);
    expect(loaded.settings.lastTimerSoundId).toBe('radial');
  });

  it('recovers partial schema objects, deduplicates activeSnoozes, normalizes 0ms paused timers, and sanitizes pendingAlarmAlerts', () => {
    const storage = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({
        schemaVersion: 1,
        activeSnoozes: [
          { alarmId: 'a1', targetWallMs: 1_000, durationMinutes: 5 },
          { alarmId: 'a1', targetWallMs: 2_000, durationMinutes: 99 },
          { alarmId: 'bad', targetWallMs: 'NaN' },
        ],
        pendingAlarmAlerts: [
          {
            id: 'alarm:a1',
            kind: 'alarm',
            sourceId: 'a1',
            label: 'Morning',
            soundId: 'radial',
            snoozeEnabled: true,
            snoozeDurationMinutes: 0,
            triggeredAtWallMs: 5_000,
          },
          {
            id: 'alarm:a1',
            kind: 'alarm',
            sourceId: 'a1',
          },
          {
            id: 'timer:ignored',
            kind: 'timer',
            sourceId: 't1',
          },
        ],
        timers: [
          {
            id: 't-zero-paused',
            label: 'Stale',
            durationMs: 10_000,
            remainingAtAnchorMs: 0,
            status: 'paused',
            soundId: 'radar',
            createdAtWallMs: 1_000,
          },
          {
            id: 't-over',
            label: 'Clamped',
            durationMs: 10_000,
            remainingAtAnchorMs: 50_000,
            status: 'paused',
            soundId: 'radar',
            createdAtWallMs: 2_000,
          },
        ],
        stopwatch: {
          status: 'paused',
          accumulatedMs: 300,
          lastLapTotalMs: 900,
          laps: [{ lapNumber: 1, splitMs: 900, totalMs: 900 }],
          activeFace: 'analog',
        },
      }),
    });

    const loaded = loadPersistedState(storage);
    // Partial object fills defaults for worldClocks and alarms without throwing
    expect(loaded.worldClocks.length).toBeGreaterThan(0);
    expect(loaded.alarms.length).toBeGreaterThan(0);

    // Duplicate snoozes collapse to latest per alarmId and clamp duration to 1..15
    expect(loaded.activeSnoozes).toEqual([
      { alarmId: 'a1', targetWallMs: 2_000, durationMinutes: 15 },
    ]);

    // Pending alarm alerts deduplicate by id, clamp snoozeDurationMinutes, and reject timer entries
    expect(loaded.pendingAlarmAlerts).toHaveLength(1);
    expect(loaded.pendingAlarmAlerts?.[0]?.id).toBe('alarm:a1');
    expect(loaded.pendingAlarmAlerts?.[0]?.snoozeDurationMinutes).toBe(1);

    // 0ms paused timer normalizes to 'completed'; over-duration remaining clamps to durationMs
    expect(loaded.timers[0]?.status).toBe('completed');
    expect(loaded.timers[0]?.remainingAtAnchorMs).toBe(0);
    expect(loaded.timers[1]?.remainingAtAnchorMs).toBe(10_000);

    // Paused stopwatch floors accumulatedMs >= lastLapTotalMs
    expect(loaded.stopwatch.accumulatedMs).toBe(900);
  });
});
