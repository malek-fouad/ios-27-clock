import { describe, expect, it } from 'vitest';
import type { RingingAlert } from '../../types/clock';
import { clockReducer, createInitialStoreState } from '../clockReducer';

function makeAlert(id: string): RingingAlert {
  return {
    id,
    kind: 'alarm',
    sourceId: id,
    label: `Alert ${id}`,
    soundId: 'radial',
    snoozeEnabled: true,
    snoozeDurationMinutes: 9,
    silentCompletion: false,
    triggeredAtWallMs: 1700000000000,
  };
}

describe('clockReducer', () => {
  it('switches activeTab', () => {
    const initial = createInitialStoreState();
    const next = clockReducer(initial, {
      type: 'SET_ACTIVE_TAB',
      tab: 'stopwatch',
    });
    expect(next.persisted.activeTab).toBe('stopwatch');
    expect(clockReducer(next, { type: 'SET_ACTIVE_TAB', tab: 'stopwatch' })).toBe(
      next,
    );
  });

  it('updates settings and clamps numeric bounds', () => {
    const initial = createInitialStoreState();
    const next = clockReducer(initial, {
      type: 'UPDATE_SETTINGS',
      patch: {
        use24Hour: true,
        preferSingleTapStop: true,
        fullscreenDesktop: true,
        desktopViewportFit: 'scroll',
        showBatteryPercentage: false,
        smoothScrolling: false,
        glassOpacity: 99,
        alarmTimerVolume: -2,
      },
    });
    expect(next.persisted.settings.use24Hour).toBe(true);
    expect(next.persisted.settings.preferSingleTapStop).toBe(true);
    expect(next.persisted.settings.fullscreenDesktop).toBe(true);
    expect(next.persisted.settings.desktopViewportFit).toBe('scroll');
    expect(next.persisted.settings.showBatteryPercentage).toBe(false);
    expect(next.persisted.settings.smoothScrolling).toBe(false);
    expect(next.persisted.settings.glassOpacity).toBe(0.85);
    expect(next.persisted.settings.alarmTimerVolume).toBe(0);
  });

  it('enqueues ringing alerts in FIFO order without duplicates and dismisses front', () => {
    const initial = createInitialStoreState();
    const a1 = makeAlert('a1');
    const a2 = makeAlert('a2');

    let state = clockReducer(initial, {
      type: 'ENQUEUE_RINGING_ALERT',
      alert: a1,
    });
    state = clockReducer(state, {
      type: 'ENQUEUE_RINGING_ALERT',
      alert: a1,
    });
    state = clockReducer(state, {
      type: 'ENQUEUE_RINGING_ALERT',
      alert: a2,
    });

    expect(state.runtime.ringingQueue.map((item) => item.id)).toEqual([
      'a1',
      'a2',
    ]);

    state = clockReducer(state, { type: 'DISMISS_ACTIVE_ALERT' });
    expect(state.runtime.ringingQueue.map((item) => item.id)).toEqual(['a2']);

    state = clockReducer(state, { type: 'DISMISS_ACTIVE_ALERT' });
    expect(state.runtime.ringingQueue).toEqual([]);
  });

  it('adds, deduplicates, reorders, and deletes world clocks', () => {
    const initial = createInitialStoreState();
    const startCount = initial.persisted.worldClocks.length;
    const cairo = {
      id: 'wc-cairo',
      city: 'Cairo',
      country: 'Egypt',
      timeZone: 'Africa/Cairo',
    };

    let state = clockReducer(initial, { type: 'ADD_WORLD_CLOCK', entry: cairo });
    expect(state.persisted.worldClocks).toHaveLength(startCount + 1);

    // Duplicate timeZone must be ignored
    state = clockReducer(state, {
      type: 'ADD_WORLD_CLOCK',
      entry: { ...cairo, id: 'wc-cairo-dup' },
    });
    expect(state.persisted.worldClocks).toHaveLength(startCount + 1);

    const firstId = state.persisted.worldClocks[0]?.id;
    state = clockReducer(state, {
      type: 'REORDER_WORLD_CLOCKS',
      fromIndex: 0,
      toIndex: 2,
    });
    expect(state.persisted.worldClocks[2]?.id).toBe(firstId);

    state = clockReducer(state, { type: 'DELETE_WORLD_CLOCK', id: 'wc-cairo' });
    expect(state.persisted.worldClocks).toHaveLength(startCount);
  });

  it('handles stopwatch start, laps summing to total, stop, face toggle, and reset', () => {
    const initial = createInitialStoreState();
    let state = clockReducer(initial, {
      type: 'START_STOPWATCH',
      nowPerf: 100,
      nowWall: 1000,
    });
    expect(state.persisted.stopwatch.status).toBe('running');

    state = clockReducer(state, {
      type: 'RECORD_STOPWATCH_LAP',
      nowPerf: 600,
      nowWall: 1500,
    });
    state = clockReducer(state, {
      type: 'RECORD_STOPWATCH_LAP',
      nowPerf: 1400,
      nowWall: 2300,
    });
    state = clockReducer(state, {
      type: 'STOP_STOPWATCH',
      nowPerf: 1800,
      nowWall: 2700,
    });

    const sw = state.persisted.stopwatch;
    expect(sw.status).toBe('paused');
    expect(sw.accumulatedMs).toBe(1700);
    expect(sw.laps.map((l) => l.splitMs)).toEqual([500, 800]);
    expect(sw.laps.reduce((acc, l) => acc + l.splitMs, 0)).toBe(
      sw.lastLapTotalMs,
    );

    state = clockReducer(state, { type: 'SET_STOPWATCH_FACE', face: 'analog' });
    expect(state.persisted.stopwatch.activeFace).toBe('analog');

    state = clockReducer(state, { type: 'RESET_STOPWATCH' });
    expect(state.persisted.stopwatch.status).toBe('idle');
    expect(state.persisted.stopwatch.accumulatedMs).toBe(0);
    expect(state.persisted.stopwatch.laps).toEqual([]);
    expect(state.persisted.stopwatch.activeFace).toBe('analog');
  });

  it('supports multiple simultaneous timers, pause/resume, simultaneous expiry queueing, cancel, and recents delete', () => {
    const initial = createInitialStoreState();
    let state = clockReducer(initial, {
      type: 'START_TIMER',
      id: 't1',
      label: 'Pasta',
      durationMs: 10_000,
      soundId: 'radar',
      nowPerf: 100,
      nowWall: 1000,
    });
    state = clockReducer(state, {
      type: 'START_TIMER',
      id: 't2',
      label: 'Tea',
      durationMs: 10_000,
      soundId: 'stop-playing',
      nowPerf: 100,
      nowWall: 1000,
    });
    expect(state.persisted.timers).toHaveLength(2);
    expect(state.persisted.recentTimers).toHaveLength(2);

    state = clockReducer(state, {
      type: 'PAUSE_TIMER',
      id: 't1',
      nowPerf: 3100,
      nowWall: 4000,
    });
    const t1Paused = state.persisted.timers.find((t) => t.id === 't1');
    expect(t1Paused?.status).toBe('paused');
    expect(t1Paused?.remainingAtAnchorMs).toBe(7000);

    state = clockReducer(state, {
      type: 'RESUME_TIMER',
      id: 't1',
      nowPerf: 5000,
      nowWall: 5900,
    });
    expect(state.persisted.timers.find((t) => t.id === 't1')?.status).toBe(
      'running',
    );

    state = clockReducer(state, {
      type: 'COMPLETE_TIMERS',
      ids: ['t1', 't2'],
      nowWall: 15_000,
    });
    expect(state.runtime.ringingQueue).toHaveLength(2);
    expect(state.runtime.ringingQueue[0]?.silentCompletion).toBe(false);
    expect(state.runtime.ringingQueue[1]?.silentCompletion).toBe(true);

    state = clockReducer(state, { type: 'CANCEL_TIMER', id: 't1' });
    expect(state.persisted.timers.map((t) => t.id)).toEqual(['t2']);

    state = clockReducer(state, {
      type: 'START_TIMER',
      id: 't-remember',
      label: 'Quick Tea',
      durationMs: 5_000,
      soundId: 'little-bird',
      nowPerf: 100,
      nowWall: 1000,
    });
    expect(state.persisted.settings.lastTimerDurationSec).toBe(5);
    expect(state.persisted.settings.lastTimerSoundId).toBe('little-bird');

    state = clockReducer(state, {
      type: 'COMPLETE_TIMERS',
      ids: ['t-remember'],
      nowWall: 6_000,
    });
    state = clockReducer(state, { type: 'DISMISS_ACTIVE_ALERT' });
    state = clockReducer(state, { type: 'CANCEL_TIMER', id: 't-remember' });
    expect(state.persisted.settings.lastTimerDurationSec).toBe(5);
    expect(state.persisted.settings.lastTimerSoundId).toBe('little-bird');

    const recentCountBefore = state.persisted.recentTimers.length;
    const recentId = state.persisted.recentTimers[0]!.id;
    state = clockReducer(state, { type: 'DELETE_RECENT_TIMER', id: recentId });
    expect(state.persisted.recentTimers).toHaveLength(recentCountBefore - 1);
  });

  it('completes and enqueues ringing alert instead of deadlocking when PAUSE_TIMER runs at 0ms remaining', () => {
    const initial = createInitialStoreState();
    let state = clockReducer(initial, {
      type: 'START_TIMER',
      id: 'boundary-timer',
      label: 'Eggs',
      durationMs: 5_000,
      soundId: 'radar',
      nowPerf: 100,
      nowWall: 1000,
    });

    // User taps Pause right at/after expiry before background timeout fires
    state = clockReducer(state, {
      type: 'PAUSE_TIMER',
      id: 'boundary-timer',
      nowPerf: 5200,
      nowWall: 6100,
    });

    const timer = state.persisted.timers.find((t) => t.id === 'boundary-timer');
    expect(timer?.status).toBe('completed');
    expect(timer?.remainingAtAnchorMs).toBe(0);
    expect(state.runtime.ringingQueue).toHaveLength(1);
    expect(state.runtime.ringingQueue[0]?.sourceId).toBe('boundary-timer');
  });

  it('manages alarms, custom snooze, toggle cleanup, and one-off auto-disable on stop', () => {
    const initial = createInitialStoreState();
    let state = clockReducer(initial, {
      type: 'ADD_ALARM',
      alarm: {
        id: 'one-off',
        hour: 6,
        minute: 30,
        label: 'Flight',
        repeatDays: [],
        soundId: 'little-bird',
        enabled: true,
        snoozeEnabled: true,
        snoozeDurationMinutes: 5,
        lastFiredMinuteKey: null,
      },
    });
    state = clockReducer(state, {
      type: 'ADD_ALARM',
      alarm: {
        id: 'daily',
        hour: 5,
        minute: 45,
        label: 'Gym',
        repeatDays: [1, 2, 3, 4, 5],
        soundId: 'radial',
        enabled: true,
        snoozeEnabled: true,
        snoozeDurationMinutes: 9,
        lastFiredMinuteKey: null,
      },
    });

    // Sorted chronologically: 5:45 before 6:00 before 6:30 before 7:30
    expect(state.persisted.alarms[0]?.id).toBe('daily');

    // Fire one-off alarm and snooze for 5 min
    state = clockReducer(state, {
      type: 'FIRE_DUE_ALARMS',
      alerts: [
        {
          id: 'alarm:one-off',
          kind: 'alarm',
          sourceId: 'one-off',
          label: 'Flight',
          soundId: 'little-bird',
          scheduledTimeText: '6:30',
          snoozeEnabled: true,
          snoozeDurationMinutes: 5,
          silentCompletion: false,
          triggeredAtWallMs: 1_000_000,
        },
      ],
      firedAlarmIds: ['one-off'],
      firedSleepWake: false,
      firedSnoozeAlarmIds: [],
      minuteKey: '2026-01-05T06:30',
    });
    expect(
      state.persisted.alarms.find((a) => a.id === 'one-off')?.lastFiredMinuteKey,
    ).toBe('2026-01-05T06:30');

    state = clockReducer(state, {
      type: 'SNOOZE_ACTIVE_ALARM',
      nowWallMs: 1_000_000,
    });
    expect(state.runtime.ringingQueue).toHaveLength(0);
    expect(state.persisted.activeSnoozes).toEqual([
      { alarmId: 'one-off', targetWallMs: 1_300_000, durationMinutes: 5 },
    ]);

    // Toggling off clears active snooze while preserving lastFiredMinuteKey
    state = clockReducer(state, {
      type: 'TOGGLE_ALARM',
      id: 'one-off',
      enabled: false,
    });
    expect(state.persisted.activeSnoozes).toHaveLength(0);
    expect(
      state.persisted.alarms.find((a) => a.id === 'one-off')?.lastFiredMinuteKey,
    ).toBe('2026-01-05T06:30');

    // Stopping a one-off alarm auto-disables it; stopping a repeating alarm keeps it enabled
    state = clockReducer(state, {
      type: 'TOGGLE_ALARM',
      id: 'one-off',
      enabled: true,
    });
    state = clockReducer(state, {
      type: 'ENQUEUE_RINGING_ALERT',
      alert: {
        id: 'alarm:one-off',
        kind: 'alarm',
        sourceId: 'one-off',
        label: 'Flight',
        soundId: 'little-bird',
        scheduledTimeText: '6:30',
        snoozeEnabled: true,
        snoozeDurationMinutes: 5,
        silentCompletion: false,
        triggeredAtWallMs: 2_000_000,
      },
    });
    state = clockReducer(state, { type: 'STOP_ACTIVE_ALARM' });
    expect(
      state.persisted.alarms.find((a) => a.id === 'one-off')?.enabled,
    ).toBe(false);

    state = clockReducer(state, {
      type: 'ENQUEUE_RINGING_ALERT',
      alert: {
        id: 'alarm:daily',
        kind: 'alarm',
        sourceId: 'daily',
        label: 'Gym',
        soundId: 'radial',
        scheduledTimeText: '5:45',
        snoozeEnabled: true,
        snoozeDurationMinutes: 9,
        silentCompletion: false,
        triggeredAtWallMs: 2_000_000,
      },
    });
    state = clockReducer(state, { type: 'STOP_ACTIVE_ALARM' });
    expect(
      state.persisted.alarms.find((a) => a.id === 'daily')?.enabled,
    ).toBe(true);
  });

  it('purges stale ringing alerts and active snoozes across alarm/sleep lifecycle edits without dropping queued timer alerts', () => {
    let state = createInitialStoreState();
    state = clockReducer(state, {
      type: 'ADD_ALARM',
      alarm: {
        id: 'a-edit',
        hour: 7,
        minute: 0,
        label: 'Work',
        repeatDays: [],
        soundId: 'radial',
        enabled: true,
        snoozeEnabled: true,
        snoozeDurationMinutes: 6,
        lastFiredMinuteKey: null,
      },
    });
    state = clockReducer(state, {
      type: 'UPDATE_SLEEP_SCHEDULE',
      patch: { enabled: true, wakeHour: 7, wakeMinute: 0 },
    });
    state = clockReducer(state, {
      type: 'START_TIMER',
      id: 't-coexist',
      label: 'Brew',
      durationMs: 5_000,
      soundId: 'radar',
      nowPerf: 0,
      nowWall: 1_000,
    });

    // Simultaneous Timer + Alarm + Sleep | Wake Up in ringingQueue
    state = clockReducer(state, {
      type: 'COMPLETE_TIMERS',
      ids: ['t-coexist'],
      nowWall: 6_000,
    });
    state = clockReducer(state, {
      type: 'FIRE_DUE_ALARMS',
      alerts: [
        {
          id: 'alarm:a-edit',
          kind: 'alarm',
          sourceId: 'a-edit',
          label: 'Work',
          soundId: 'radial',
          scheduledTimeText: '7:00',
          snoozeEnabled: true,
          snoozeDurationMinutes: 6,
          silentCompletion: false,
          triggeredAtWallMs: 6_000,
        },
        {
          id: 'sleep-wake:sleep-wake',
          kind: 'sleep-wake',
          sourceId: 'sleep-wake',
          label: 'Wake Up',
          soundId: 'reflection-default',
          scheduledTimeText: '7:00',
          snoozeEnabled: true,
          snoozeDurationMinutes: 9,
          silentCompletion: false,
          triggeredAtWallMs: 6_000,
        },
      ],
      firedAlarmIds: ['a-edit'],
      firedSleepWake: true,
      firedSnoozeAlarmIds: [],
      minuteKey: '2026-01-05T07:00',
    });

    expect(state.runtime.ringingQueue.map((a) => a.id)).toEqual([
      'timer:t-coexist',
      'alarm:a-edit',
      'sleep-wake:sleep-wake',
    ]);
    expect(state.persisted.pendingAlarmAlerts?.map((a) => a.id)).toEqual([
      'alarm:a-edit',
      'sleep-wake:sleep-wake',
    ]);

    // Repeating front timer (CANCEL_TIMER + START_TIMER) must NOT pop alarm:a-edit
    state = clockReducer(state, { type: 'CANCEL_TIMER', id: 't-coexist' });
    state = clockReducer(state, {
      type: 'START_TIMER',
      id: 't-repeat',
      label: 'Brew',
      durationMs: 5_000,
      soundId: 'radar',
      nowPerf: 6_000,
      nowWall: 7_000,
    });
    expect(state.runtime.ringingQueue.map((a) => a.id)).toEqual([
      'alarm:a-edit',
      'sleep-wake:sleep-wake',
    ]);

    // Snoozing a one-off alarm keeps it enabled: true until explicitly stopped
    state = clockReducer(state, {
      type: 'SNOOZE_ACTIVE_ALARM',
      nowWallMs: 10_000,
    });
    expect(
      state.persisted.alarms.find((a) => a.id === 'a-edit')?.enabled,
    ).toBe(true);
    expect(state.persisted.activeSnoozes).toEqual([
      { alarmId: 'a-edit', targetWallMs: 10_000 + 6 * 60_000, durationMinutes: 6 },
    ]);
    expect(state.runtime.ringingQueue.map((a) => a.id)).toEqual([
      'sleep-wake:sleep-wake',
    ]);
    expect(state.persisted.pendingAlarmAlerts?.map((a) => a.id)).toEqual([
      'sleep-wake:sleep-wake',
    ]);

    // Changing Sleep | Wake Up time purges its active ringing alert & snooze
    state = clockReducer(state, {
      type: 'UPDATE_SLEEP_SCHEDULE',
      patch: { wakeHour: 8, wakeMinute: 15 },
    });
    expect(state.runtime.ringingQueue).toEqual([]);
    expect(state.persisted.pendingAlarmAlerts).toEqual([]);

    // Disabling Snooze via UPDATE_ALARM clears existing activeSnooze for that alarm
    const existingAlarm = state.persisted.alarms.find((a) => a.id === 'a-edit')!;
    state = clockReducer(state, {
      type: 'UPDATE_ALARM',
      alarm: { ...existingAlarm, snoozeEnabled: false },
    });
    expect(state.persisted.activeSnoozes).toEqual([]);

    // Re-enqueue alarm:a-edit and verify DELETE_ALARM purges it from ringingQueue & pendingAlarmAlerts
    state = clockReducer(state, {
      type: 'ENQUEUE_RINGING_ALERT',
      alert: {
        id: 'alarm:a-edit',
        kind: 'alarm',
        sourceId: 'a-edit',
        label: 'Work',
        soundId: 'radial',
        scheduledTimeText: '7:00',
        snoozeEnabled: false,
        snoozeDurationMinutes: 6,
        silentCompletion: false,
        triggeredAtWallMs: 20_000,
      },
    });
    expect(state.runtime.ringingQueue).toHaveLength(1);
    state = clockReducer(state, { type: 'DELETE_ALARM', id: 'a-edit' });
    expect(state.runtime.ringingQueue).toEqual([]);
    expect(state.persisted.pendingAlarmAlerts).toEqual([]);
  });
});
