import type {
  AlarmItem,
  ClockPersistedState,
  ClockSettings,
  ClockStoreState,
  ClockTab,
  CustomRingtoneMeta,
  RingingAlert,
  SleepSchedule,
  TimerItem,
  WorldClockEntry,
} from '../types/clock';
import { CUSTOM_SOUND_PREFIX } from '../audio/ringtoneCatalog';
import {
  SLEEP_WAKE_ALARM_ID,
  clampSnoozeMinutes,
  normalizeWeekdays,
  scheduleSnooze,
  sortAlarmsChronologically,
} from '../features/alarms/alarmMath';
import { getStopwatchElapsedMs } from '../features/stopwatch/stopwatchMath';
import {
  buildTimerRingingAlert,
  getTimerRemainingMs,
  upsertRecentTimer,
} from '../features/timers/timerMath';
import { createDefaultState, sanitizeSettings } from './persistence';

export type ClockAction =
  | { type: 'SET_ACTIVE_TAB'; tab: ClockTab }
  | { type: 'UPDATE_SETTINGS'; patch: Partial<ClockSettings> }
  | { type: 'ADD_WORLD_CLOCK'; entry: WorldClockEntry }
  | { type: 'DELETE_WORLD_CLOCK'; id: string }
  | { type: 'REORDER_WORLD_CLOCKS'; fromIndex: number; toIndex: number }
  | { type: 'START_STOPWATCH'; nowPerf: number; nowWall: number }
  | { type: 'STOP_STOPWATCH'; nowPerf: number; nowWall: number }
  | { type: 'RECORD_STOPWATCH_LAP'; nowPerf: number; nowWall: number }
  | { type: 'RESET_STOPWATCH' }
  | { type: 'SET_STOPWATCH_FACE'; face: 'digital' | 'analog' }
  | {
      type: 'START_TIMER';
      id: string;
      label: string;
      durationMs: number;
      soundId: string;
      nowPerf: number;
      nowWall: number;
    }
  | { type: 'PAUSE_TIMER'; id: string; nowPerf: number; nowWall: number }
  | { type: 'RESUME_TIMER'; id: string; nowPerf: number; nowWall: number }
  | { type: 'CANCEL_TIMER'; id: string }
  | { type: 'COMPLETE_TIMERS'; ids: string[]; nowWall: number }
  | { type: 'DELETE_RECENT_TIMER'; id: string }
  | { type: 'ADD_ALARM'; alarm: AlarmItem }
  | { type: 'UPDATE_ALARM'; alarm: AlarmItem }
  | { type: 'TOGGLE_ALARM'; id: string; enabled: boolean }
  | { type: 'DELETE_ALARM'; id: string }
  | { type: 'UPDATE_SLEEP_SCHEDULE'; patch: Partial<SleepSchedule> }
  | {
      type: 'FIRE_DUE_ALARMS';
      alerts: RingingAlert[];
      firedAlarmIds: string[];
      firedSleepWake: boolean;
      firedSnoozeAlarmIds: string[];
      minuteKey: string;
    }
  | { type: 'SNOOZE_ACTIVE_ALARM'; nowWallMs: number }
  | { type: 'STOP_ACTIVE_ALARM' }
  | { type: 'ADD_CUSTOM_RINGTONE'; ringtone: CustomRingtoneMeta }
  | { type: 'DELETE_CUSTOM_RINGTONE'; id: string }
  | { type: 'ENQUEUE_RINGING_ALERT'; alert: RingingAlert }
  | { type: 'DISMISS_ACTIVE_ALERT' }
  | { type: 'RESET_PERSISTED_STATE'; next?: ClockPersistedState };

function syncPendingAlarmAlerts(queue: readonly RingingAlert[]): RingingAlert[] {
  return queue.filter((a) => a.kind === 'alarm' || a.kind === 'sleep-wake');
}

export function createInitialStoreState(
  persisted: ClockPersistedState = createDefaultState(),
): ClockStoreState {
  return {
    persisted: {
      ...persisted,
      pendingAlarmAlerts: persisted.pendingAlarmAlerts ?? [],
    },
    runtime: {
      ringingQueue: [],
    },
  };
}

export function clockReducer(
  state: ClockStoreState,
  action: ClockAction,
): ClockStoreState {
  switch (action.type) {
    case 'SET_ACTIVE_TAB':
      if (state.persisted.activeTab === action.tab) return state;
      return {
        ...state,
        persisted: {
          ...state.persisted,
          activeTab: action.tab,
        },
      };

    case 'UPDATE_SETTINGS': {
      const merged = sanitizeSettings({
        ...state.persisted.settings,
        ...action.patch,
      });
      return {
        ...state,
        persisted: {
          ...state.persisted,
          settings: merged,
        },
      };
    }

    case 'ADD_WORLD_CLOCK': {
      const exists = state.persisted.worldClocks.some(
        (item) => item.timeZone === action.entry.timeZone,
      );
      if (exists) return state;
      return {
        ...state,
        persisted: {
          ...state.persisted,
          worldClocks: [...state.persisted.worldClocks, action.entry],
        },
      };
    }

    case 'DELETE_WORLD_CLOCK':
      return {
        ...state,
        persisted: {
          ...state.persisted,
          worldClocks: state.persisted.worldClocks.filter(
            (item) => item.id !== action.id,
          ),
        },
      };

    case 'REORDER_WORLD_CLOCKS': {
      const list = state.persisted.worldClocks;
      const { fromIndex, toIndex } = action;
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= list.length ||
        toIndex >= list.length
      ) {
        return state;
      }
      const next = [...list];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return {
        ...state,
        persisted: {
          ...state.persisted,
          worldClocks: next,
        },
      };
    }

    case 'START_STOPWATCH': {
      const sw = state.persisted.stopwatch;
      if (sw.status === 'running') return state;
      return {
        ...state,
        persisted: {
          ...state.persisted,
          stopwatch: {
            ...sw,
            status: 'running',
            startedAtPerfMs: action.nowPerf,
            startedAtWallMs: action.nowWall,
          },
        },
      };
    }

    case 'STOP_STOPWATCH': {
      const sw = state.persisted.stopwatch;
      if (sw.status !== 'running') return state;
      const elapsed = getStopwatchElapsedMs(sw, action.nowPerf, action.nowWall);
      return {
        ...state,
        persisted: {
          ...state.persisted,
          stopwatch: {
            ...sw,
            status: 'paused',
            accumulatedMs: elapsed,
            startedAtPerfMs: null,
            startedAtWallMs: null,
          },
        },
      };
    }

    case 'RECORD_STOPWATCH_LAP': {
      const sw = state.persisted.stopwatch;
      if (sw.status !== 'running') return state;
      const totalMs = getStopwatchElapsedMs(sw, action.nowPerf, action.nowWall);
      const splitMs = Math.max(0, totalMs - sw.lastLapTotalMs);
      return {
        ...state,
        persisted: {
          ...state.persisted,
          stopwatch: {
            ...sw,
            lastLapTotalMs: totalMs,
            laps: [
              ...sw.laps,
              {
                lapNumber: sw.laps.length + 1,
                splitMs,
                totalMs,
              },
            ],
          },
        },
      };
    }

    case 'RESET_STOPWATCH': {
      const sw = state.persisted.stopwatch;
      if (sw.status === 'running') return state;
      return {
        ...state,
        persisted: {
          ...state.persisted,
          stopwatch: {
            status: 'idle',
            accumulatedMs: 0,
            startedAtWallMs: null,
            startedAtPerfMs: null,
            lastLapTotalMs: 0,
            laps: [],
            activeFace: sw.activeFace,
          },
        },
      };
    }

    case 'SET_STOPWATCH_FACE':
      if (state.persisted.stopwatch.activeFace === action.face) return state;
      return {
        ...state,
        persisted: {
          ...state.persisted,
          stopwatch: {
            ...state.persisted.stopwatch,
            activeFace: action.face,
          },
        },
      };

    case 'START_TIMER': {
      if (action.durationMs <= 0) return state;
      const newTimer = {
        id: action.id,
        label: action.label.trim(),
        durationMs: action.durationMs,
        remainingAtAnchorMs: action.durationMs,
        status: 'running' as const,
        startedAtWallMs: action.nowWall,
        startedAtPerfMs: action.nowPerf,
        soundId: action.soundId,
        createdAtWallMs: action.nowWall,
      };
      const savedDurationSec = Math.max(
        1,
        Math.min(86399, Math.round(action.durationMs / 1000)),
      );
      return {
        ...state,
        persisted: {
          ...state.persisted,
          settings: {
            ...state.persisted.settings,
            lastTimerDurationSec: savedDurationSec,
            lastTimerSoundId:
              action.soundId || state.persisted.settings.lastTimerSoundId,
          },
          timers: [newTimer, ...state.persisted.timers],
          recentTimers: upsertRecentTimer(
            state.persisted.recentTimers,
            {
              durationMs: action.durationMs,
              label: action.label,
              soundId: action.soundId,
            },
            action.nowWall,
          ),
        },
      };
    }

    case 'PAUSE_TIMER': {
      let changed = false;
      let expiredOnPause: TimerItem | null = null;
      const nextTimers = state.persisted.timers.map((timer) => {
        if (timer.id !== action.id || timer.status !== 'running') return timer;
        changed = true;
        const remaining = getTimerRemainingMs(
          timer,
          action.nowPerf,
          action.nowWall,
        );
        if (remaining <= 0) {
          const completed: TimerItem = {
            ...timer,
            status: 'completed',
            remainingAtAnchorMs: 0,
            startedAtWallMs: null,
            startedAtPerfMs: null,
          };
          expiredOnPause = completed;
          return completed;
        }
        return {
          ...timer,
          status: 'paused' as const,
          remainingAtAnchorMs: remaining,
          startedAtWallMs: null,
          startedAtPerfMs: null,
        };
      });
      if (!changed) return state;

      let nextQueue = state.runtime.ringingQueue;
      if (expiredOnPause) {
        const alert = buildTimerRingingAlert(expiredOnPause, action.nowWall);
        if (!nextQueue.some((a) => a.id === alert.id)) {
          nextQueue = [...nextQueue, alert];
        }
      }

      return {
        ...state,
        persisted: {
          ...state.persisted,
          timers: nextTimers,
        },
        runtime:
          nextQueue === state.runtime.ringingQueue
            ? state.runtime
            : { ...state.runtime, ringingQueue: nextQueue },
      };
    }

    case 'RESUME_TIMER': {
      let changed = false;
      const nextTimers = state.persisted.timers.map((timer) => {
        if (
          timer.id !== action.id ||
          timer.status !== 'paused' ||
          timer.remainingAtAnchorMs <= 0
        ) {
          return timer;
        }
        changed = true;
        return {
          ...timer,
          status: 'running' as const,
          startedAtWallMs: action.nowWall,
          startedAtPerfMs: action.nowPerf,
        };
      });
      if (!changed) return state;
      return {
        ...state,
        persisted: {
          ...state.persisted,
          timers: nextTimers,
        },
      };
    }

    case 'CANCEL_TIMER': {
      const nextQueue = state.runtime.ringingQueue.filter(
        (a) => !(a.kind === 'timer' && a.sourceId === action.id),
      );
      return {
        ...state,
        persisted: {
          ...state.persisted,
          timers: state.persisted.timers.filter(
            (timer) => timer.id !== action.id,
          ),
        },
        runtime:
          nextQueue.length === state.runtime.ringingQueue.length
            ? state.runtime
            : { ...state.runtime, ringingQueue: nextQueue },
      };
    }

    case 'COMPLETE_TIMERS': {
      if (action.ids.length === 0) return state;
      const idSet = new Set(action.ids);
      const completedItems: TimerItem[] = [];
      const nextTimers = state.persisted.timers.map((timer) => {
        if (!idSet.has(timer.id) || timer.status === 'completed') return timer;
        const done = {
          ...timer,
          status: 'completed' as const,
          remainingAtAnchorMs: 0,
          startedAtWallMs: null,
          startedAtPerfMs: null,
        };
        completedItems.push(done);
        return done;
      });
      if (completedItems.length === 0) return state;

      completedItems.sort(
        (a, b) =>
          a.createdAtWallMs - b.createdAtWallMs || a.id.localeCompare(b.id),
      );
      const existingAlertIds = new Set(
        state.runtime.ringingQueue.map((a) => a.id),
      );
      const newAlerts = completedItems
        .map((item) => buildTimerRingingAlert(item, action.nowWall))
        .filter((alert) => !existingAlertIds.has(alert.id));

      return {
        ...state,
        persisted: {
          ...state.persisted,
          timers: nextTimers,
        },
        runtime: {
          ...state.runtime,
          ringingQueue: [...state.runtime.ringingQueue, ...newAlerts],
        },
      };
    }

    case 'DELETE_RECENT_TIMER':
      return {
        ...state,
        persisted: {
          ...state.persisted,
          recentTimers: state.persisted.recentTimers.filter(
            (item) => item.id !== action.id,
          ),
        },
      };

    case 'ADD_ALARM': {
      const normalized: AlarmItem = {
        ...action.alarm,
        label: action.alarm.label.trim() || 'Alarm',
        repeatDays: normalizeWeekdays(action.alarm.repeatDays),
        snoozeDurationMinutes: clampSnoozeMinutes(
          action.alarm.snoozeDurationMinutes,
        ),
        lastFiredMinuteKey: null,
      };
      return {
        ...state,
        persisted: {
          ...state.persisted,
          alarms: sortAlarmsChronologically([
            ...state.persisted.alarms,
            normalized,
          ]),
        },
      };
    }

    case 'UPDATE_ALARM': {
      let timeChangedOrDisabled = false;
      const nextAlarms = state.persisted.alarms.map((existing) => {
        if (existing.id !== action.alarm.id) return existing;
        const timeChanged =
          existing.hour !== action.alarm.hour ||
          existing.minute !== action.alarm.minute;
        timeChangedOrDisabled = timeChanged || !action.alarm.enabled;
        return {
          ...action.alarm,
          label: action.alarm.label.trim() || 'Alarm',
          repeatDays: normalizeWeekdays(action.alarm.repeatDays),
          snoozeDurationMinutes: clampSnoozeMinutes(
            action.alarm.snoozeDurationMinutes,
          ),
          lastFiredMinuteKey: timeChanged
            ? null
            : existing.lastFiredMinuteKey,
        };
      });
      const clearSnooze = timeChangedOrDisabled || !action.alarm.snoozeEnabled;
      const nextQueue = timeChangedOrDisabled
        ? state.runtime.ringingQueue.filter(
            (a) => !(a.kind === 'alarm' && a.sourceId === action.alarm.id),
          )
        : state.runtime.ringingQueue;
      return {
        ...state,
        persisted: {
          ...state.persisted,
          alarms: sortAlarmsChronologically(nextAlarms),
          activeSnoozes: clearSnooze
            ? state.persisted.activeSnoozes.filter(
                (s) => s.alarmId !== action.alarm.id,
              )
            : state.persisted.activeSnoozes,
          pendingAlarmAlerts: syncPendingAlarmAlerts(nextQueue),
        },
        runtime:
          nextQueue === state.runtime.ringingQueue
            ? state.runtime
            : { ...state.runtime, ringingQueue: nextQueue },
      };
    }

    case 'TOGGLE_ALARM': {
      const nextQueue = action.enabled
        ? state.runtime.ringingQueue
        : state.runtime.ringingQueue.filter(
            (a) => !(a.kind === 'alarm' && a.sourceId === action.id),
          );
      return {
        ...state,
        persisted: {
          ...state.persisted,
          alarms: state.persisted.alarms.map((alarm) =>
            alarm.id === action.id
              ? { ...alarm, enabled: action.enabled }
              : alarm,
          ),
          activeSnoozes: action.enabled
            ? state.persisted.activeSnoozes
            : state.persisted.activeSnoozes.filter(
                (s) => s.alarmId !== action.id,
              ),
          pendingAlarmAlerts: syncPendingAlarmAlerts(nextQueue),
        },
        runtime:
          nextQueue === state.runtime.ringingQueue
            ? state.runtime
            : { ...state.runtime, ringingQueue: nextQueue },
      };
    }

    case 'DELETE_ALARM': {
      const nextQueue = state.runtime.ringingQueue.filter(
        (a) => !(a.kind === 'alarm' && a.sourceId === action.id),
      );
      return {
        ...state,
        persisted: {
          ...state.persisted,
          alarms: state.persisted.alarms.filter((a) => a.id !== action.id),
          activeSnoozes: state.persisted.activeSnoozes.filter(
            (s) => s.alarmId !== action.id,
          ),
          pendingAlarmAlerts: syncPendingAlarmAlerts(nextQueue),
        },
        runtime:
          nextQueue.length === state.runtime.ringingQueue.length
            ? state.runtime
            : { ...state.runtime, ringingQueue: nextQueue },
      };
    }

    case 'UPDATE_SLEEP_SCHEDULE': {
      const prev = state.persisted.sleepSchedule;
      const merged: SleepSchedule = {
        ...prev,
        ...action.patch,
      };
      const timeChanged =
        prev.wakeHour !== merged.wakeHour ||
        prev.wakeMinute !== merged.wakeMinute;
      const nextSleep: SleepSchedule = {
        ...merged,
        repeatDays: normalizeWeekdays(merged.repeatDays),
        snoozeDurationMinutes: clampSnoozeMinutes(merged.snoozeDurationMinutes),
        lastFiredMinuteKey: timeChanged ? null : prev.lastFiredMinuteKey,
      };
      const shouldPurgeAlert = !nextSleep.enabled || timeChanged;
      const shouldClearSnooze = shouldPurgeAlert || !nextSleep.snoozeEnabled;
      const nextQueue = shouldPurgeAlert
        ? state.runtime.ringingQueue.filter(
            (a) =>
              !(
                a.kind === 'sleep-wake' && a.sourceId === SLEEP_WAKE_ALARM_ID
              ),
          )
        : state.runtime.ringingQueue;
      return {
        ...state,
        persisted: {
          ...state.persisted,
          sleepSchedule: nextSleep,
          activeSnoozes: shouldClearSnooze
            ? state.persisted.activeSnoozes.filter(
                (s) => s.alarmId !== SLEEP_WAKE_ALARM_ID,
              )
            : state.persisted.activeSnoozes,
          pendingAlarmAlerts: syncPendingAlarmAlerts(nextQueue),
        },
        runtime:
          nextQueue === state.runtime.ringingQueue
            ? state.runtime
            : { ...state.runtime, ringingQueue: nextQueue },
      };
    }

    case 'FIRE_DUE_ALARMS': {
      const firedSet = new Set(action.firedAlarmIds);
      const snoozeSet = new Set(action.firedSnoozeAlarmIds);
      const existingAlertIds = new Set(
        state.runtime.ringingQueue.map((a) => a.id),
      );
      const newAlerts = action.alerts.filter((a) => !existingAlertIds.has(a.id));
      const nextQueue =
        newAlerts.length > 0
          ? [...state.runtime.ringingQueue, ...newAlerts]
          : state.runtime.ringingQueue;

      return {
        ...state,
        persisted: {
          ...state.persisted,
          alarms: state.persisted.alarms.map((alarm) =>
            firedSet.has(alarm.id)
              ? { ...alarm, lastFiredMinuteKey: action.minuteKey }
              : alarm,
          ),
          sleepSchedule: action.firedSleepWake
            ? {
                ...state.persisted.sleepSchedule,
                lastFiredMinuteKey: action.minuteKey,
              }
            : state.persisted.sleepSchedule,
          activeSnoozes:
            snoozeSet.size > 0
              ? state.persisted.activeSnoozes.filter(
                  (s) => !snoozeSet.has(s.alarmId),
                )
              : state.persisted.activeSnoozes,
          pendingAlarmAlerts: syncPendingAlarmAlerts(nextQueue),
        },
        runtime:
          newAlerts.length > 0
            ? {
                ...state.runtime,
                ringingQueue: nextQueue,
              }
            : state.runtime,
      };
    }

    case 'SNOOZE_ACTIVE_ALARM': {
      const active = state.runtime.ringingQueue[0];
      if (!active || active.kind === 'timer') return state;
      const nextSnoozes = scheduleSnooze(
        state.persisted.activeSnoozes,
        active.sourceId,
        action.nowWallMs,
        active.snoozeDurationMinutes,
      );
      const nextQueue = state.runtime.ringingQueue.slice(1);
      return {
        ...state,
        persisted: {
          ...state.persisted,
          activeSnoozes: nextSnoozes,
          pendingAlarmAlerts: syncPendingAlarmAlerts(nextQueue),
        },
        runtime: {
          ...state.runtime,
          ringingQueue: nextQueue,
        },
      };
    }

    case 'STOP_ACTIVE_ALARM': {
      const active = state.runtime.ringingQueue[0];
      if (!active) return state;
      const nextQueue = state.runtime.ringingQueue.slice(1);
      if (active.kind === 'timer') {
        return {
          ...state,
          persisted: {
            ...state.persisted,
            timers: state.persisted.timers.filter(
              (t) => t.id !== active.sourceId,
            ),
            pendingAlarmAlerts: syncPendingAlarmAlerts(nextQueue),
          },
          runtime: {
            ...state.runtime,
            ringingQueue: nextQueue,
          },
        };
      }

      const isSleepWake = active.kind === 'sleep-wake';
      return {
        ...state,
        persisted: {
          ...state.persisted,
          activeSnoozes: state.persisted.activeSnoozes.filter(
            (s) => s.alarmId !== active.sourceId,
          ),
          alarms: isSleepWake
            ? state.persisted.alarms
            : state.persisted.alarms.map((alarm) =>
                alarm.id === active.sourceId && alarm.repeatDays.length === 0
                  ? { ...alarm, enabled: false }
                  : alarm,
              ),
          sleepSchedule:
            isSleepWake &&
            state.persisted.sleepSchedule.repeatDays.length === 0
              ? { ...state.persisted.sleepSchedule, enabled: false }
              : state.persisted.sleepSchedule,
          pendingAlarmAlerts: syncPendingAlarmAlerts(nextQueue),
        },
        runtime: {
          ...state.runtime,
          ringingQueue: nextQueue,
        },
      };
    }

    case 'ADD_CUSTOM_RINGTONE':
      return {
        ...state,
        persisted: {
          ...state.persisted,
          customRingtones: [
            action.ringtone,
            ...state.persisted.customRingtones.filter(
              (c) => c.id !== action.ringtone.id,
            ),
          ],
        },
      };

    case 'DELETE_CUSTOM_RINGTONE': {
      const removedSoundId = `${CUSTOM_SOUND_PREFIX}${action.id}`;
      return {
        ...state,
        persisted: {
          ...state.persisted,
          customRingtones: state.persisted.customRingtones.filter(
            (c) => c.id !== action.id,
          ),
          sleepSchedule:
            state.persisted.sleepSchedule.soundId === removedSoundId
              ? {
                  ...state.persisted.sleepSchedule,
                  soundId: 'reflection-default',
                }
              : state.persisted.sleepSchedule,
          alarms: state.persisted.alarms.map((alarm) =>
            alarm.soundId === removedSoundId
              ? { ...alarm, soundId: 'radial' }
              : alarm,
          ),
          timers: state.persisted.timers.map((timer) =>
            timer.soundId === removedSoundId
              ? { ...timer, soundId: 'radial' }
              : timer,
          ),
        },
      };
    }

    case 'ENQUEUE_RINGING_ALERT': {
      const exists = state.runtime.ringingQueue.some(
        (item) => item.id === action.alert.id,
      );
      if (exists) return state;
      const nextQueue = [...state.runtime.ringingQueue, action.alert];
      return {
        persisted: {
          ...state.persisted,
          pendingAlarmAlerts: syncPendingAlarmAlerts(nextQueue),
        },
        runtime: {
          ...state.runtime,
          ringingQueue: nextQueue,
        },
      };
    }

    case 'DISMISS_ACTIVE_ALERT': {
      if (state.runtime.ringingQueue.length === 0) return state;
      const nextQueue = state.runtime.ringingQueue.slice(1);
      return {
        persisted: {
          ...state.persisted,
          pendingAlarmAlerts: syncPendingAlarmAlerts(nextQueue),
        },
        runtime: {
          ...state.runtime,
          ringingQueue: nextQueue,
        },
      };
    }

    case 'RESET_PERSISTED_STATE':
      return {
        persisted: action.next ?? createDefaultState(),
        runtime: {
          ringingQueue: [],
        },
      };

    default:
      return state;
  }
}
