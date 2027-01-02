import type {
  ActiveSnooze,
  AlarmItem,
  ClockPersistedState,
  ClockSettings,
  ClockTab,
  CustomRingtoneMeta,
  RecentTimer,
  RingingAlert,
  SleepSchedule,
  StopwatchLap,
  StopwatchState,
  TimerItem,
  Weekday,
  WorldClockEntry,
} from '../types/clock';

export const STORAGE_KEY = 'ios-clock-v1';
export const SCHEMA_VERSION = 1 as const;

export const GLASS_OPACITY_MIN = 0.15;
export const GLASS_OPACITY_MAX = 0.85;
export const SNOOZE_MIN_MINUTES = 1;
export const SNOOZE_MAX_MINUTES = 15;

const VALID_TABS: ReadonlySet<string> = new Set<ClockTab>([
  'world-clock',
  'alarms',
  'stopwatch',
  'timers',
]);

export function clampNumber(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function asString(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function asNullableString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function asNullableFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function asIntRange(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.round(Math.min(max, Math.max(min, value)));
}

function sanitizeWeekdays(value: unknown): Weekday[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<Weekday>();
  for (const item of value) {
    if (
      typeof item === 'number' &&
      Number.isInteger(item) &&
      item >= 0 &&
      item <= 6
    ) {
      seen.add(item as Weekday);
    }
  }
  return Array.from(seen).sort((a, b) => a - b);
}

export function createDefaultSettings(): ClockSettings {
  return {
    use24Hour: false,
    glassOpacity: 0.42,
    preferSingleTapStop: false,
    alarmTimerVolume: 0.85,
    fullscreenDesktop: false,
    desktopViewportFit: 'scale',
    worldClockViewMode: 'digital',
    showBatteryPercentage: true,
    smoothScrolling: true,
    lastTimerDurationSec: 180,
    lastTimerSoundId: 'radial',
  };
}

export function createDefaultSleepSchedule(): SleepSchedule {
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
  };
}

export function createDefaultStopwatch(): StopwatchState {
  return {
    status: 'idle',
    accumulatedMs: 0,
    startedAtWallMs: null,
    startedAtPerfMs: null,
    lastLapTotalMs: 0,
    laps: [],
    activeFace: 'digital',
  };
}

export function createDefaultWorldClocks(): WorldClockEntry[] {
  return [
    { id: 'wc-toronto', city: 'Toronto', country: 'Canada', timeZone: 'America/Toronto' },
    { id: 'wc-vancouver', city: 'Vancouver', country: 'Canada', timeZone: 'America/Vancouver' },
    { id: 'wc-london', city: 'London', country: 'United Kingdom', timeZone: 'Europe/London' },
    { id: 'wc-sydney', city: 'Sydney', country: 'Australia', timeZone: 'Australia/Sydney' },
    { id: 'wc-paris', city: 'Paris', country: 'France', timeZone: 'Europe/Paris' },
    { id: 'wc-tokyo', city: 'Tokyo', country: 'Japan', timeZone: 'Asia/Tokyo' },
    { id: 'wc-beijing', city: 'Beijing', country: 'China', timeZone: 'Asia/Shanghai' },
  ];
}

export function createDefaultAlarms(): AlarmItem[] {
  return [
    {
      id: 'alarm-default-600',
      hour: 6,
      minute: 0,
      label: 'Alarm',
      repeatDays: [1, 2, 3, 4, 5],
      soundId: 'reflection-default',
      enabled: false,
      snoozeEnabled: true,
      snoozeDurationMinutes: 9,
      lastFiredMinuteKey: null,
    },
    {
      id: 'alarm-default-730',
      hour: 7,
      minute: 30,
      label: 'Morning Run',
      repeatDays: [0, 6],
      soundId: 'little-bird',
      enabled: false,
      snoozeEnabled: true,
      snoozeDurationMinutes: 9,
      lastFiredMinuteKey: null,
    },
  ];
}

export function createDefaultState(): ClockPersistedState {
  return {
    schemaVersion: SCHEMA_VERSION,
    activeTab: 'world-clock',
    settings: createDefaultSettings(),
    worldClocks: createDefaultWorldClocks(),
    sleepSchedule: createDefaultSleepSchedule(),
    alarms: createDefaultAlarms(),
    activeSnoozes: [],
    pendingAlarmAlerts: [],
    stopwatch: createDefaultStopwatch(),
    timers: [],
    recentTimers: [],
    customRingtones: [],
  };
}

export function sanitizeSettings(raw: unknown): ClockSettings {
  const defaults = createDefaultSettings();
  const obj = asRecord(raw);
  if (!obj) return defaults;
  return {
    use24Hour: asBoolean(obj.use24Hour, defaults.use24Hour),
    glassOpacity: clampNumber(
      obj.glassOpacity,
      GLASS_OPACITY_MIN,
      GLASS_OPACITY_MAX,
      defaults.glassOpacity,
    ),
    preferSingleTapStop: asBoolean(
      obj.preferSingleTapStop,
      defaults.preferSingleTapStop,
    ),
    alarmTimerVolume: clampNumber(
      obj.alarmTimerVolume,
      0,
      1,
      defaults.alarmTimerVolume,
    ),
    fullscreenDesktop: asBoolean(
      obj.fullscreenDesktop,
      defaults.fullscreenDesktop,
    ),
    desktopViewportFit:
      obj.desktopViewportFit === 'scroll' ? 'scroll' : 'scale',
    worldClockViewMode:
      obj.worldClockViewMode === 'analog' ? 'analog' : 'digital',
    showBatteryPercentage: asBoolean(
      obj.showBatteryPercentage,
      defaults.showBatteryPercentage,
    ),
    smoothScrolling: asBoolean(obj.smoothScrolling, defaults.smoothScrolling),
    lastTimerDurationSec: asIntRange(
      obj.lastTimerDurationSec,
      1,
      86399,
      defaults.lastTimerDurationSec,
    ),
    lastTimerSoundId:
      asString(obj.lastTimerSoundId, defaults.lastTimerSoundId) ||
      defaults.lastTimerSoundId,
  };
}

function sanitizeWorldClocks(raw: unknown): WorldClockEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: WorldClockEntry[] = [];
  for (const item of raw) {
    const obj = asRecord(item);
    if (!obj) continue;
    if (
      typeof obj.id !== 'string' ||
      typeof obj.city !== 'string' ||
      typeof obj.timeZone !== 'string'
    ) {
      continue;
    }
    out.push({
      id: obj.id,
      city: obj.city,
      country: asString(obj.country, ''),
      timeZone: obj.timeZone,
    });
  }
  return out;
}

function sanitizeSleepSchedule(raw: unknown): SleepSchedule {
  const defaults = createDefaultSleepSchedule();
  const obj = asRecord(raw);
  if (!obj) return defaults;
  return {
    enabled: asBoolean(obj.enabled, defaults.enabled),
    bedtimeHour: asIntRange(obj.bedtimeHour, 0, 23, defaults.bedtimeHour),
    bedtimeMinute: asIntRange(obj.bedtimeMinute, 0, 59, defaults.bedtimeMinute),
    wakeHour: asIntRange(obj.wakeHour, 0, 23, defaults.wakeHour),
    wakeMinute: asIntRange(obj.wakeMinute, 0, 59, defaults.wakeMinute),
    repeatDays: Array.isArray(obj.repeatDays)
      ? sanitizeWeekdays(obj.repeatDays)
      : defaults.repeatDays,
    soundId: asString(obj.soundId, defaults.soundId),
    snoozeEnabled: asBoolean(obj.snoozeEnabled, defaults.snoozeEnabled),
    snoozeDurationMinutes: asIntRange(
      obj.snoozeDurationMinutes,
      SNOOZE_MIN_MINUTES,
      SNOOZE_MAX_MINUTES,
      defaults.snoozeDurationMinutes,
    ),
    lastFiredMinuteKey: asNullableString(obj.lastFiredMinuteKey),
  };
}

function sanitizeAlarms(raw: unknown): AlarmItem[] {
  if (!Array.isArray(raw)) return [];
  const out: AlarmItem[] = [];
  for (const item of raw) {
    const obj = asRecord(item);
    if (!obj || typeof obj.id !== 'string') continue;
    out.push({
      id: obj.id,
      hour: asIntRange(obj.hour, 0, 23, 7),
      minute: asIntRange(obj.minute, 0, 59, 0),
      label: asString(obj.label, 'Alarm'),
      repeatDays: sanitizeWeekdays(obj.repeatDays),
      soundId: asString(obj.soundId, 'radial'),
      enabled: asBoolean(obj.enabled, true),
      snoozeEnabled: asBoolean(obj.snoozeEnabled, true),
      snoozeDurationMinutes: asIntRange(
        obj.snoozeDurationMinutes,
        SNOOZE_MIN_MINUTES,
        SNOOZE_MAX_MINUTES,
        9,
      ),
      lastFiredMinuteKey: asNullableString(obj.lastFiredMinuteKey),
    });
  }
  return out;
}

function sanitizeSnoozes(raw: unknown): ActiveSnooze[] {
  if (!Array.isArray(raw)) return [];
  const byAlarmId = new Map<string, ActiveSnooze>();
  for (const item of raw) {
    const obj = asRecord(item);
    if (
      !obj ||
      typeof obj.alarmId !== 'string' ||
      typeof obj.targetWallMs !== 'number' ||
      !Number.isFinite(obj.targetWallMs)
    ) {
      continue;
    }
    byAlarmId.set(obj.alarmId, {
      alarmId: obj.alarmId,
      targetWallMs: obj.targetWallMs,
      durationMinutes: asIntRange(
        obj.durationMinutes,
        SNOOZE_MIN_MINUTES,
        SNOOZE_MAX_MINUTES,
        9,
      ),
    });
  }
  return Array.from(byAlarmId.values());
}

function sanitizePendingAlarmAlerts(raw: unknown): RingingAlert[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: RingingAlert[] = [];
  for (const item of raw) {
    const obj = asRecord(item);
    if (
      !obj ||
      typeof obj.id !== 'string' ||
      (obj.kind !== 'alarm' && obj.kind !== 'sleep-wake') ||
      typeof obj.sourceId !== 'string'
    ) {
      continue;
    }
    if (seen.has(obj.id)) continue;
    seen.add(obj.id);
    out.push({
      id: obj.id,
      kind: obj.kind,
      sourceId: obj.sourceId,
      label: asString(obj.label, obj.kind === 'sleep-wake' ? 'Wake Up' : 'Alarm'),
      soundId: asString(obj.soundId, 'radial'),
      scheduledTimeText:
        typeof obj.scheduledTimeText === 'string'
          ? obj.scheduledTimeText
          : undefined,
      snoozeEnabled: asBoolean(obj.snoozeEnabled, true),
      snoozeDurationMinutes: asIntRange(
        obj.snoozeDurationMinutes,
        SNOOZE_MIN_MINUTES,
        SNOOZE_MAX_MINUTES,
        9,
      ),
      silentCompletion: asBoolean(obj.silentCompletion, false),
      triggeredAtWallMs:
        asNullableFiniteNumber(obj.triggeredAtWallMs) ?? Date.now(),
    });
  }
  return out;
}

function sanitizeStopwatch(raw: unknown): StopwatchState {
  const defaults = createDefaultStopwatch();
  const obj = asRecord(raw);
  if (!obj) return defaults;

  const status =
    obj.status === 'running' || obj.status === 'paused' ? obj.status : 'idle';
  const laps: StopwatchLap[] = [];
  if (Array.isArray(obj.laps)) {
    for (const item of obj.laps) {
      const lap = asRecord(item);
      if (
        !lap ||
        typeof lap.lapNumber !== 'number' ||
        typeof lap.splitMs !== 'number' ||
        typeof lap.totalMs !== 'number' ||
        !Number.isFinite(lap.splitMs) ||
        !Number.isFinite(lap.totalMs)
      ) {
        continue;
      }
      laps.push({
        lapNumber: Math.max(1, Math.round(lap.lapNumber)),
        splitMs: Math.max(0, lap.splitMs),
        totalMs: Math.max(0, lap.totalMs),
      });
    }
  }

  const rawLastLap = Math.max(
    0,
    asNullableFiniteNumber(obj.lastLapTotalMs) ?? 0,
  );
  const rawAccum = Math.max(0, asNullableFiniteNumber(obj.accumulatedMs) ?? 0);

  return {
    status,
    accumulatedMs:
      status === 'idle'
        ? 0
        : status === 'paused'
          ? Math.max(rawAccum, rawLastLap)
          : rawAccum,
    startedAtWallMs:
      status === 'running' ? asNullableFiniteNumber(obj.startedAtWallMs) : null,
    startedAtPerfMs: null,
    lastLapTotalMs: status === 'idle' ? 0 : rawLastLap,
    laps: status === 'idle' ? [] : laps,
    activeFace: obj.activeFace === 'analog' ? 'analog' : 'digital',
  };
}

function sanitizeTimers(raw: unknown): TimerItem[] {
  if (!Array.isArray(raw)) return [];
  const out: TimerItem[] = [];
  for (const item of raw) {
    const obj = asRecord(item);
    if (
      !obj ||
      typeof obj.id !== 'string' ||
      typeof obj.durationMs !== 'number' ||
      !Number.isFinite(obj.durationMs) ||
      obj.durationMs <= 0
    ) {
      continue;
    }
    const clampedRemaining = Math.min(
      obj.durationMs,
      Math.max(
        0,
        asNullableFiniteNumber(obj.remainingAtAnchorMs) ?? obj.durationMs,
      ),
    );
    const rawStatus =
      obj.status === 'running' || obj.status === 'completed'
        ? obj.status
        : 'paused';
    const status =
      rawStatus === 'paused' && clampedRemaining <= 0 ? 'completed' : rawStatus;
    out.push({
      id: obj.id,
      label: asString(obj.label, ''),
      durationMs: obj.durationMs,
      remainingAtAnchorMs: status === 'completed' ? 0 : clampedRemaining,
      status,
      startedAtWallMs:
        status === 'running'
          ? asNullableFiniteNumber(obj.startedAtWallMs)
          : null,
      startedAtPerfMs: null,
      soundId: asString(obj.soundId, 'radial'),
      createdAtWallMs: asNullableFiniteNumber(obj.createdAtWallMs) ?? Date.now(),
    });
  }
  return out;
}

function sanitizeRecentTimers(raw: unknown): RecentTimer[] {
  if (!Array.isArray(raw)) return [];
  const out: RecentTimer[] = [];
  for (const item of raw) {
    const obj = asRecord(item);
    if (
      !obj ||
      typeof obj.id !== 'string' ||
      typeof obj.durationMs !== 'number' ||
      !Number.isFinite(obj.durationMs) ||
      obj.durationMs <= 0
    ) {
      continue;
    }
    out.push({
      id: obj.id,
      durationMs: obj.durationMs,
      label: asString(obj.label, ''),
      soundId: asString(obj.soundId, 'radial'),
      lastUsedWallMs: asNullableFiniteNumber(obj.lastUsedWallMs) ?? 0,
    });
  }
  return out;
}

function sanitizeCustomRingtones(raw: unknown): CustomRingtoneMeta[] {
  if (!Array.isArray(raw)) return [];
  const out: CustomRingtoneMeta[] = [];
  for (const item of raw) {
    const obj = asRecord(item);
    if (
      !obj ||
      typeof obj.id !== 'string' ||
      typeof obj.name !== 'string' ||
      typeof obj.durationSec !== 'number' ||
      !Number.isFinite(obj.durationSec) ||
      obj.durationSec <= 0 ||
      obj.durationSec > 30
    ) {
      continue;
    }
    out.push({
      id: obj.id,
      name: obj.name,
      durationSec: obj.durationSec,
      mimeType: asString(obj.mimeType, 'audio/mpeg'),
      createdAtWallMs: asNullableFiniteNumber(obj.createdAtWallMs) ?? 0,
    });
  }
  return out;
}

export function loadPersistedState(
  storage?: Pick<Storage, 'getItem'>,
): ClockPersistedState {
  const target =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!target) return createDefaultState();

  let rawText: string | null = null;
  try {
    rawText = target.getItem(STORAGE_KEY);
  } catch {
    return createDefaultState();
  }
  if (!rawText) return createDefaultState();

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return createDefaultState();
  }

  const root = asRecord(parsed);
  if (!root || root.schemaVersion !== SCHEMA_VERSION) {
    return createDefaultState();
  }

  const activeTab: ClockTab =
    typeof root.activeTab === 'string' && VALID_TABS.has(root.activeTab)
      ? (root.activeTab as ClockTab)
      : 'world-clock';

  return {
    schemaVersion: SCHEMA_VERSION,
    activeTab,
    settings: sanitizeSettings(root.settings),
    worldClocks: Array.isArray(root.worldClocks)
      ? sanitizeWorldClocks(root.worldClocks)
      : createDefaultWorldClocks(),
    sleepSchedule: sanitizeSleepSchedule(root.sleepSchedule),
    alarms: Array.isArray(root.alarms)
      ? sanitizeAlarms(root.alarms)
      : createDefaultAlarms(),
    activeSnoozes: sanitizeSnoozes(root.activeSnoozes),
    pendingAlarmAlerts: sanitizePendingAlarmAlerts(root.pendingAlarmAlerts),
    stopwatch: sanitizeStopwatch(root.stopwatch),
    timers: sanitizeTimers(root.timers),
    recentTimers: sanitizeRecentTimers(root.recentTimers),
    customRingtones: sanitizeCustomRingtones(root.customRingtones),
  };
}

export function stripRuntimeAnchors(
  state: ClockPersistedState,
): ClockPersistedState {
  return {
    ...state,
    stopwatch: {
      ...state.stopwatch,
      startedAtPerfMs: null,
    },
    timers: state.timers.map((timer) => ({
      ...timer,
      startedAtPerfMs: null,
    })),
  };
}

export function savePersistedState(
  state: ClockPersistedState,
  storage?: Pick<Storage, 'setItem'>,
): boolean {
  const target =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!target) return false;

  try {
    const clean = stripRuntimeAnchors(state);
    target.setItem(STORAGE_KEY, JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}
