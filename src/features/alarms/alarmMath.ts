import { SOUND_ID_NONE } from '../../audio/ringtoneCatalog';
import type {
  ActiveSnooze,
  AlarmItem,
  RingingAlert,
  SleepSchedule,
  Weekday,
} from '../../types/clock';

export const SLEEP_WAKE_ALARM_ID = 'sleep-wake';
export const SNOOZE_MIN_MINUTES = 1;
export const SNOOZE_MAX_MINUTES = 15;

export const WEEKDAY_SHORT: readonly string[] = [
  'Sun',
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
];

export const WEEKDAY_FULL: readonly string[] = [
  'Every Sunday',
  'Every Monday',
  'Every Tuesday',
  'Every Wednesday',
  'Every Thursday',
  'Every Friday',
  'Every Saturday',
];

export function clampSnoozeMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return 9;
  return Math.round(
    Math.min(SNOOZE_MAX_MINUTES, Math.max(SNOOZE_MIN_MINUTES, minutes)),
  );
}

export function normalizeWeekdays(days: readonly Weekday[]): Weekday[] {
  const seen = new Set<Weekday>();
  for (const d of days) {
    if (d >= 0 && d <= 6) seen.add(d);
  }
  return Array.from(seen).sort((a, b) => a - b);
}

export function formatRepeatSummary(days: readonly Weekday[]): string {
  const sorted = normalizeWeekdays(days);
  if (sorted.length === 0) return 'Never';
  if (sorted.length === 7) return 'Every day';
  if (
    sorted.length === 5 &&
    sorted[0] === 1 &&
    sorted[1] === 2 &&
    sorted[2] === 3 &&
    sorted[3] === 4 &&
    sorted[4] === 5
  ) {
    return 'Weekdays';
  }
  if (sorted.length === 2 && sorted[0] === 0 && sorted[1] === 6) {
    return 'Weekends';
  }
  return sorted.map((d) => WEEKDAY_SHORT[d]).join(', ');
}

export function sortAlarmsChronologically(
  alarms: readonly AlarmItem[],
): AlarmItem[] {
  return [...alarms].sort(
    (a, b) =>
      a.hour * 60 + a.minute - (b.hour * 60 + b.minute) ||
      a.id.localeCompare(b.id),
  );
}

export function formatAlarmTime(
  hour24: number,
  minute: number,
  use24Hour: boolean,
): { digits: string; period: string; full: string } {
  const mm = String(minute).padStart(2, '0');
  if (use24Hour) {
    const digits = `${String(hour24).padStart(2, '0')}:${mm}`;
    return { digits, period: '', full: digits };
  }
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const h12 = hour24 % 12 || 12;
  const digits = `${h12}:${mm}`;
  return { digits, period, full: `${digits} ${period}` };
}

export function toLocalMinuteKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

export interface SchedulableAlarm {
  hour: number;
  minute: number;
  repeatDays: readonly Weekday[];
  enabled: boolean;
  lastFiredMinuteKey: string | null;
}

export type LocalScheduleResolver = (
  year: number,
  monthIndex: number,
  day: number,
  hour: number,
  minute: number,
) => { year: number; monthIndex: number; day: number; hour: number; minute: number };

export const defaultLocalScheduleResolver: LocalScheduleResolver = (
  year,
  monthIndex,
  day,
  hour,
  minute,
) => {
  const resolved = new Date(year, monthIndex, day, hour, minute, 0, 0);
  return {
    year: resolved.getFullYear(),
    monthIndex: resolved.getMonth(),
    day: resolved.getDate(),
    hour: resolved.getHours(),
    minute: resolved.getMinutes(),
  };
};

export function shouldAlarmFireAt(
  alarm: SchedulableAlarm,
  nowDate: Date,
  resolveLocal: LocalScheduleResolver = defaultLocalScheduleResolver,
): boolean {
  if (!alarm.enabled) return false;

  // Resolve through local calendar Date so a spring-forward nonexistent time
  // (e.g. 02:30 -> 03:30) fires at its normalized post-jump time on the same day,
  // while fall-back repeated hours still match once and deduplicate via minuteKey.
  const effective = resolveLocal(
    nowDate.getFullYear(),
    nowDate.getMonth(),
    nowDate.getDate(),
    alarm.hour,
    alarm.minute,
  );
  if (
    effective.year !== nowDate.getFullYear() ||
    effective.monthIndex !== nowDate.getMonth() ||
    effective.day !== nowDate.getDate() ||
    effective.hour !== nowDate.getHours() ||
    effective.minute !== nowDate.getMinutes()
  ) {
    return false;
  }

  const weekday = nowDate.getDay() as Weekday;
  if (alarm.repeatDays.length > 0 && !alarm.repeatDays.includes(weekday)) {
    return false;
  }
  return alarm.lastFiredMinuteKey !== toLocalMinuteKey(nowDate);
}

/**
 * Steps local calendar days (never + 86_400_000 ms) so DST spring-forward/fall-back
 * and midnight rollovers preserve exact local wall hour and minute.
 */
export function getNextAlarmFireDate(
  alarm: { hour: number; minute: number; repeatDays: readonly Weekday[] },
  fromDate: Date,
): Date {
  const baseYear = fromDate.getFullYear();
  const baseMonth = fromDate.getMonth();
  const baseDay = fromDate.getDate();
  const fromMs = fromDate.getTime();
  const allowed = normalizeWeekdays(alarm.repeatDays);

  for (let dayOffset = 0; dayOffset <= 8; dayOffset++) {
    const candidate = new Date(
      baseYear,
      baseMonth,
      baseDay + dayOffset,
      alarm.hour,
      alarm.minute,
      0,
      0,
    );
    if (candidate.getTime() <= fromMs) continue;
    const candidateWeekday = candidate.getDay() as Weekday;
    if (allowed.length === 0 || allowed.includes(candidateWeekday)) {
      return candidate;
    }
  }

  return new Date(baseYear, baseMonth, baseDay + 1, alarm.hour, alarm.minute, 0, 0);
}

export function scheduleSnooze(
  existingSnoozes: readonly ActiveSnooze[],
  alarmId: string,
  nowWallMs: number,
  durationMinutes: number,
): ActiveSnooze[] {
  const mins = clampSnoozeMinutes(durationMinutes);
  const next: ActiveSnooze = {
    alarmId,
    targetWallMs: nowWallMs + mins * 60_000,
    durationMinutes: mins,
  };
  return [
    ...existingSnoozes.filter((s) => s.alarmId !== alarmId),
    next,
  ];
}

export function formatSnoozeCountdown(remainingMs: number): string {
  const totalSeconds = Math.ceil(Math.max(0, remainingMs) / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function buildAlarmRingingAlert(params: {
  kind: 'alarm' | 'sleep-wake';
  sourceId: string;
  label: string;
  hour: number;
  minute: number;
  soundId: string;
  snoozeEnabled: boolean;
  snoozeDurationMinutes: number;
  use24Hour: boolean;
  triggeredAtWallMs: number;
}): RingingAlert {
  const formatted = formatAlarmTime(params.hour, params.minute, params.use24Hour);
  return {
    id: `${params.kind}:${params.sourceId}`,
    kind: params.kind,
    sourceId: params.sourceId,
    label: params.label.trim() || (params.kind === 'sleep-wake' ? 'Wake Up' : 'Alarm'),
    soundId: params.soundId,
    scheduledTimeText: formatted.digits,
    snoozeEnabled: params.snoozeEnabled,
    snoozeDurationMinutes: clampSnoozeMinutes(params.snoozeDurationMinutes),
    silentCompletion: params.soundId === SOUND_ID_NONE,
    triggeredAtWallMs: params.triggeredAtWallMs,
  };
}

export interface DueEvaluationResult {
  dueAlerts: RingingAlert[];
  firedAlarmIds: string[];
  firedSleepWake: boolean;
  firedSnoozeAlarmIds: string[];
  minuteKey: string;
}

export function evaluateDueAlarmsAndSnoozes(
  alarms: readonly AlarmItem[],
  sleepSchedule: SleepSchedule,
  activeSnoozes: readonly ActiveSnooze[],
  nowDate: Date,
  use24Hour: boolean,
  resolveLocal: LocalScheduleResolver = defaultLocalScheduleResolver,
): DueEvaluationResult {
  const nowMs = nowDate.getTime();
  const minuteKey = toLocalMinuteKey(nowDate);
  const dueAlerts: RingingAlert[] = [];
  const seenAlertIds = new Set<string>();
  const firedAlarmIds: string[] = [];
  const firedSnoozeAlarmIds: string[] = [];
  let firedSleepWake = false;

  // 1. Evaluate due snoozes first (oldest target first)
  const dueSnoozes = [...activeSnoozes]
    .filter((s) => s.targetWallMs <= nowMs)
    .sort((a, b) => a.targetWallMs - b.targetWallMs || a.alarmId.localeCompare(b.alarmId));

  for (const snooze of dueSnoozes) {
    firedSnoozeAlarmIds.push(snooze.alarmId);

    if (snooze.alarmId === SLEEP_WAKE_ALARM_ID) {
      if (!sleepSchedule.enabled) continue;
      const alert = buildAlarmRingingAlert({
        kind: 'sleep-wake',
        sourceId: SLEEP_WAKE_ALARM_ID,
        label: 'Wake Up',
        hour: sleepSchedule.wakeHour,
        minute: sleepSchedule.wakeMinute,
        soundId: sleepSchedule.soundId,
        snoozeEnabled: sleepSchedule.snoozeEnabled,
        snoozeDurationMinutes: sleepSchedule.snoozeDurationMinutes,
        use24Hour,
        triggeredAtWallMs: nowMs,
      });
      if (!seenAlertIds.has(alert.id)) {
        seenAlertIds.add(alert.id);
        dueAlerts.push(alert);
      }
    } else {
      const alarm = alarms.find((a) => a.id === snooze.alarmId);
      if (!alarm || !alarm.enabled) continue;
      const alert = buildAlarmRingingAlert({
        kind: 'alarm',
        sourceId: alarm.id,
        label: alarm.label,
        hour: alarm.hour,
        minute: alarm.minute,
        soundId: alarm.soundId,
        snoozeEnabled: alarm.snoozeEnabled,
        snoozeDurationMinutes: alarm.snoozeDurationMinutes,
        use24Hour,
        triggeredAtWallMs: nowMs,
      });
      if (!seenAlertIds.has(alert.id)) {
        seenAlertIds.add(alert.id);
        dueAlerts.push(alert);
      }
    }
  }

  // 2. Evaluate Sleep | Wake Up schedule
  if (
    shouldAlarmFireAt(
      {
        hour: sleepSchedule.wakeHour,
        minute: sleepSchedule.wakeMinute,
        repeatDays: sleepSchedule.repeatDays,
        enabled: sleepSchedule.enabled,
        lastFiredMinuteKey: sleepSchedule.lastFiredMinuteKey,
      },
      nowDate,
      resolveLocal,
    )
  ) {
    firedSleepWake = true;
    const alert = buildAlarmRingingAlert({
      kind: 'sleep-wake',
      sourceId: SLEEP_WAKE_ALARM_ID,
      label: 'Wake Up',
      hour: sleepSchedule.wakeHour,
      minute: sleepSchedule.wakeMinute,
      soundId: sleepSchedule.soundId,
      snoozeEnabled: sleepSchedule.snoozeEnabled,
      snoozeDurationMinutes: sleepSchedule.snoozeDurationMinutes,
      use24Hour,
      triggeredAtWallMs: nowMs,
    });
    if (!seenAlertIds.has(alert.id)) {
      seenAlertIds.add(alert.id);
      dueAlerts.push(alert);
    }
  }

  // 3. Evaluate regular alarms in chronological order
  for (const alarm of sortAlarmsChronologically(alarms)) {
    if (!shouldAlarmFireAt(alarm, nowDate, resolveLocal)) continue;
    firedAlarmIds.push(alarm.id);
    const alert = buildAlarmRingingAlert({
      kind: 'alarm',
      sourceId: alarm.id,
      label: alarm.label,
      hour: alarm.hour,
      minute: alarm.minute,
      soundId: alarm.soundId,
      snoozeEnabled: alarm.snoozeEnabled,
      snoozeDurationMinutes: alarm.snoozeDurationMinutes,
      use24Hour,
      triggeredAtWallMs: nowMs,
    });
    if (!seenAlertIds.has(alert.id)) {
      seenAlertIds.add(alert.id);
      dueAlerts.push(alert);
    }
  }

  return {
    dueAlerts,
    firedAlarmIds,
    firedSleepWake,
    firedSnoozeAlarmIds,
    minuteKey,
  };
}
