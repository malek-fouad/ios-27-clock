export type ClockTab = 'world-clock' | 'alarms' | 'stopwatch' | 'timers';

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface ClockSettings {
  use24Hour: boolean;
  glassOpacity: number;
  preferSingleTapStop: boolean;
  alarmTimerVolume: number;
  fullscreenDesktop: boolean;
  desktopViewportFit: 'scale' | 'scroll';
  worldClockViewMode: 'digital' | 'analog';
  showBatteryPercentage: boolean;
  smoothScrolling: boolean;
  lastTimerDurationSec: number;
  lastTimerSoundId: string;
}

export interface WorldClockEntry {
  id: string;
  city: string;
  country: string;
  timeZone: string;
}

export interface SleepSchedule {
  enabled: boolean;
  bedtimeHour: number;
  bedtimeMinute: number;
  wakeHour: number;
  wakeMinute: number;
  repeatDays: Weekday[];
  soundId: string;
  snoozeEnabled: boolean;
  snoozeDurationMinutes: number;
  lastFiredMinuteKey: string | null;
}

export interface AlarmItem {
  id: string;
  hour: number;
  minute: number;
  label: string;
  repeatDays: Weekday[];
  soundId: string;
  enabled: boolean;
  snoozeEnabled: boolean;
  snoozeDurationMinutes: number;
  lastFiredMinuteKey: string | null;
}

export interface ActiveSnooze {
  alarmId: string;
  targetWallMs: number;
  durationMinutes: number;
}

export interface StopwatchLap {
  lapNumber: number;
  splitMs: number;
  totalMs: number;
}

export interface StopwatchState {
  status: 'idle' | 'running' | 'paused';
  accumulatedMs: number;
  startedAtWallMs: number | null;
  startedAtPerfMs: number | null;
  lastLapTotalMs: number;
  laps: StopwatchLap[];
  activeFace: 'digital' | 'analog';
}

export interface TimerItem {
  id: string;
  label: string;
  durationMs: number;
  remainingAtAnchorMs: number;
  status: 'running' | 'paused' | 'completed';
  startedAtWallMs: number | null;
  startedAtPerfMs: number | null;
  soundId: string;
  createdAtWallMs: number;
}

export interface RecentTimer {
  id: string;
  durationMs: number;
  label: string;
  soundId: string;
  lastUsedWallMs: number;
}

export interface CustomRingtoneMeta {
  id: string;
  name: string;
  durationSec: number;
  mimeType: string;
  createdAtWallMs: number;
}

export interface RingingAlert {
  id: string;
  kind: 'alarm' | 'sleep-wake' | 'timer';
  sourceId: string;
  label: string;
  soundId: string;
  scheduledTimeText?: string;
  snoozeEnabled: boolean;
  snoozeDurationMinutes: number;
  repeatDurationMs?: number;
  repeatLabel?: string;
  silentCompletion: boolean;
  triggeredAtWallMs: number;
}

export interface ClockPersistedState {
  schemaVersion: 1;
  activeTab: ClockTab;
  settings: ClockSettings;
  worldClocks: WorldClockEntry[];
  sleepSchedule: SleepSchedule;
  alarms: AlarmItem[];
  activeSnoozes: ActiveSnooze[];
  pendingAlarmAlerts?: RingingAlert[];
  stopwatch: StopwatchState;
  timers: TimerItem[];
  recentTimers: RecentTimer[];
  customRingtones: CustomRingtoneMeta[];
}

export interface ClockRuntimeState {
  ringingQueue: RingingAlert[];
}

export interface ClockStoreState {
  persisted: ClockPersistedState;
  runtime: ClockRuntimeState;
}
