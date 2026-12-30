import { describe, expect, it } from 'vitest';
import type { ActiveSnooze, AlarmItem, SleepSchedule } from '../../../types/clock';
import {
  type LocalScheduleResolver,
  SLEEP_WAKE_ALARM_ID,
  evaluateDueAlarmsAndSnoozes,
  formatAlarmTime,
  formatRepeatSummary,
  formatSnoozeCountdown,
  getNextAlarmFireDate,
  scheduleSnooze,
  shouldAlarmFireAt,
  sortAlarmsChronologically,
  toLocalMinuteKey,
} from '../alarmMath';

function makeAlarm(overrides?: Partial<AlarmItem>): AlarmItem {
  return {
    id: 'a-1',
    hour: 7,
    minute: 0,
    label: 'Alarm',
    repeatDays: [],
    soundId: 'radial',
    enabled: true,
    snoozeEnabled: true,
    snoozeDurationMinutes: 9,
    lastFiredMinuteKey: null,
    ...overrides,
  };
}

function makeSleep(overrides?: Partial<SleepSchedule>): SleepSchedule {
  return {
    enabled: false,
    bedtimeHour: 23,
    bedtimeMinute: 0,
    wakeHour: 7,
    wakeMinute: 0,
    repeatDays: [1, 2, 3, 4, 5],
    soundId: 'reflection-default',
    snoozeEnabled: true,
    snoozeDurationMinutes: 9,
    lastFiredMinuteKey: null,
    ...overrides,
  };
}

describe('alarmMath', () => {
  it('formats smart repeat summaries accurately', () => {
    expect(formatRepeatSummary([])).toBe('Never');
    expect(formatRepeatSummary([0, 1, 2, 3, 4, 5, 6])).toBe('Every day');
    expect(formatRepeatSummary([5, 1, 3, 2, 4])).toBe('Weekdays');
    expect(formatRepeatSummary([6, 0])).toBe('Weekends');
    expect(formatRepeatSummary([6])).toBe('Sat');
    expect(formatRepeatSummary([5, 1, 3])).toBe('Mon, Wed, Fri');
  });

  it('sorts alarms chronologically by time of day with deterministic ID tie-break', () => {
    const sorted = sortAlarmsChronologically([
      makeAlarm({ id: 'b', hour: 8, minute: 15 }),
      makeAlarm({ id: 'c', hour: 6, minute: 30 }),
      makeAlarm({ id: 'a', hour: 8, minute: 15 }),
      makeAlarm({ id: 'd', hour: 0, minute: 5 }),
    ]);
    expect(sorted.map((a) => a.id)).toEqual(['d', 'c', 'a', 'b']);
  });

  it('prevents double-firing within the same minute key and respects repeat days', () => {
    const monday7 = new Date(2026, 0, 5, 7, 0, 10); // Mon Jan 5, 2026
    const key = toLocalMinuteKey(monday7);
    const weekdayAlarm = makeAlarm({ repeatDays: [1, 2, 3, 4, 5] });

    expect(shouldAlarmFireAt(weekdayAlarm, monday7)).toBe(true);
    expect(
      shouldAlarmFireAt({ ...weekdayAlarm, lastFiredMinuteKey: key }, monday7),
    ).toBe(false);

    const sunday7 = new Date(2026, 0, 4, 7, 0, 0); // Sun
    expect(shouldAlarmFireAt(weekdayAlarm, sunday7)).toBe(false);

    const tuesday7 = new Date(2026, 0, 6, 7, 0, 0); // Tue
    expect(
      shouldAlarmFireAt({ ...weekdayAlarm, lastFiredMinuteKey: key }, tuesday7),
    ).toBe(true);
  });

  it('rolls over midnight and preserves local wall hour/minute across calendar DST boundaries', () => {
    // Friday 23:59 -> Saturday 00:00
    const fridayLate = new Date(2026, 0, 2, 23, 59, 0);
    const nextMidnight = getNextAlarmFireDate(
      { hour: 0, minute: 0, repeatDays: [6] },
      fridayLate,
    );
    expect(nextMidnight.getDay()).toBe(6);
    expect(nextMidnight.getHours()).toBe(0);
    expect(nextMidnight.getMinutes()).toBe(0);

    // Local calendar stepping preserves exact wall hour/minute across spring-forward & fall-back
    const springDay = new Date(2026, 2, 7, 23, 0, 0); // day before typical March DST change
    const springNext = getNextAlarmFireDate(
      { hour: 7, minute: 30, repeatDays: [] },
      springDay,
    );
    expect(springNext.getFullYear()).toBe(2026);
    expect(springNext.getMonth()).toBe(2);
    expect(springNext.getDate()).toBe(8);
    expect(springNext.getHours()).toBe(7);
    expect(springNext.getMinutes()).toBe(30);

    const fallDay = new Date(2026, 10, 1, 0, 30, 0); // typical November DST change
    const fallNext = getNextAlarmFireDate(
      { hour: 7, minute: 30, repeatDays: [] },
      fallDay,
    );
    expect(fallNext.getDate()).toBe(1);
    expect(fallNext.getHours()).toBe(7);
    expect(fallNext.getMinutes()).toBe(30);
  });

  it('schedules custom 1–15 min snooze and replaces existing snooze for the same alarm without stacking', () => {
    const base = 1_000_000;
    let snoozes: ActiveSnooze[] = [];

    snoozes = scheduleSnooze(snoozes, 'a-1', base, 5);
    expect(snoozes).toEqual([
      { alarmId: 'a-1', targetWallMs: base + 5 * 60_000, durationMinutes: 5 },
    ]);

    // Re-snoozing replaces instead of stacking, and clamps 0 -> 1 and 99 -> 15
    snoozes = scheduleSnooze(snoozes, 'a-1', base + 10_000, 0);
    expect(snoozes).toHaveLength(1);
    expect(snoozes[0]?.durationMinutes).toBe(1);
    expect(snoozes[0]?.targetWallMs).toBe(base + 10_000 + 60_000);

    snoozes = scheduleSnooze(snoozes, 'a-1', base, 99);
    expect(snoozes).toHaveLength(1);
    expect(snoozes[0]?.durationMinutes).toBe(15);
    expect(snoozes[0]?.targetWallMs).toBe(base + 15 * 60_000);
  });

  it('formats alarm times and snooze countdown cleanly', () => {
    expect(formatAlarmTime(0, 5, false)).toEqual({
      digits: '12:05',
      period: 'AM',
      full: '12:05 AM',
    });
    expect(formatAlarmTime(19, 30, true)).toEqual({
      digits: '19:30',
      period: '',
      full: '19:30',
    });
    expect(formatSnoozeCountdown(299_100)).toBe('05:00');
    expect(formatSnoozeCountdown(299_000)).toBe('04:59');
  });

  it('fires due snoozes on hydrate/evaluation and ignores snoozes for disabled alarms', () => {
    const now = new Date(2026, 0, 5, 7, 10, 0);
    const nowMs = now.getTime();

    const enabledAlarm = makeAlarm({ id: 'a-on', hour: 7, minute: 0, enabled: true });
    const disabledAlarm = makeAlarm({ id: 'a-off', hour: 7, minute: 0, enabled: false });
    const sleep = makeSleep({ enabled: true, wakeHour: 7, wakeMinute: 10 });

    const snoozes: ActiveSnooze[] = [
      { alarmId: 'a-on', targetWallMs: nowMs - 1000, durationMinutes: 5 },
      { alarmId: 'a-off', targetWallMs: nowMs - 2000, durationMinutes: 5 },
      { alarmId: 'a-future', targetWallMs: nowMs + 60_000, durationMinutes: 5 },
    ];

    const res = evaluateDueAlarmsAndSnoozes(
      [enabledAlarm, disabledAlarm],
      sleep,
      snoozes,
      now,
      false,
    );
    expect(res.firedSnoozeAlarmIds.sort()).toEqual(['a-off', 'a-on']);
    expect(res.firedSleepWake).toBe(true);
    expect(res.dueAlerts.map((a) => a.id)).toEqual([
      'alarm:a-on',
      `sleep-wake:${SLEEP_WAKE_ALARM_ID}`,
    ]);
  });

  it('fires DST spring-forward skipped wall-time alarms once at their normalized post-jump time and never double-fires on fall-back repeated hours', () => {
    // Simulated spring-forward Sunday (2026-03-08) where 02:00..02:59 jumps to 03:00..03:59
    const springForwardResolver: LocalScheduleResolver = (
      year,
      monthIndex,
      day,
      hour,
      minute,
    ) => {
      if (year === 2026 && monthIndex === 2 && day === 8 && hour === 2) {
        return { year, monthIndex, day, hour: 3, minute };
      }
      return { year, monthIndex, day, hour, minute };
    };

    const skippedAlarm = makeAlarm({
      id: 'dst-spring',
      hour: 2,
      minute: 30,
      repeatDays: [0], // Sunday
    });
    const skippedSleep = makeSleep({
      enabled: true,
      wakeHour: 2,
      wakeMinute: 30,
      repeatDays: [0],
    });

    const at0159 = new Date(2026, 2, 8, 1, 59, 0);
    const at0300 = new Date(2026, 2, 8, 3, 0, 0);
    const at0330 = new Date(2026, 2, 8, 3, 30, 0);

    expect(
      shouldAlarmFireAt(skippedAlarm, at0159, springForwardResolver),
    ).toBe(false);
    expect(
      shouldAlarmFireAt(skippedAlarm, at0300, springForwardResolver),
    ).toBe(false);

    const springEval = evaluateDueAlarmsAndSnoozes(
      [skippedAlarm],
      skippedSleep,
      [],
      at0330,
      false,
      springForwardResolver,
    );
    expect(springEval.firedAlarmIds).toEqual(['dst-spring']);
    expect(springEval.firedSleepWake).toBe(true);
    expect(springEval.dueAlerts.map((a) => a.id)).toEqual([
      `sleep-wake:${SLEEP_WAKE_ALARM_ID}`,
      'alarm:dst-spring',
    ]);

    // Same normalized minute will not double-fire once lastFiredMinuteKey is stamped
    expect(
      shouldAlarmFireAt(
        { ...skippedAlarm, lastFiredMinuteKey: springEval.minuteKey },
        at0330,
        springForwardResolver,
      ),
    ).toBe(false);

    // DST fall-back repeated hour (01:30 occurring twice on 2026-11-01):
    // First 01:30 fires and stamps '2026-11-01T01:30'; second 01:30 has identical local minute key and is suppressed.
    const fallAlarm = makeAlarm({
      id: 'dst-fall',
      hour: 1,
      minute: 30,
      repeatDays: [0],
    });
    const first0130 = new Date(2026, 10, 1, 1, 30, 5);
    expect(shouldAlarmFireAt(fallAlarm, first0130)).toBe(true);
    const stampedKey = toLocalMinuteKey(first0130);

    const repeated0130 = new Date(2026, 10, 1, 1, 30, 45);
    expect(
      shouldAlarmFireAt(
        { ...fallAlarm, lastFiredMinuteKey: stampedKey },
        repeated0130,
      ),
    ).toBe(false);
  });
});
