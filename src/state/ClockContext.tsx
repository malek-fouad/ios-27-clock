import { useEffect, useMemo, useReducer, useRef } from 'react';
import type { ReactNode } from 'react';
import { audioEngine } from '../audio/audioEngine';
import { loadRingtoneManifest } from '../audio/ringtoneCatalog';
import {
  SLEEP_WAKE_ALARM_ID,
  evaluateDueAlarmsAndSnoozes,
  getNextAlarmFireDate,
} from '../features/alarms/alarmMath';
import {
  clearDesktopRingingTopmost,
  listenDesktopTriggerDue,
  syncDesktopSchedule,
  wakeDesktopForRinging,
  type DesktopScheduledTrigger,
} from '../platform/desktopBridge';
import { reconcileStopwatchOnHydrate } from '../features/stopwatch/stopwatchMath';
import {
  buildTimerRingingAlert,
  findNewlyExpiredTimers,
  getTimerRemainingMs,
  reconcileTimersOnHydrate,
} from '../features/timers/timerMath';
import { clockReducer, createInitialStoreState } from './clockReducer';
import { ClockContext } from './clockStore';
import { loadPersistedState, savePersistedState } from './persistence';

interface ClockProviderProps {
  children: ReactNode;
}

export function ClockProvider({ children }: ClockProviderProps) {
  const [state, dispatch] = useReducer(clockReducer, undefined, () => {
    const loaded = loadPersistedState();
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : 0;
    const nowWall = Date.now();
    const timerHydration = reconcileTimersOnHydrate(
      loaded.timers,
      nowPerf,
      nowWall,
    );
    const alarmEval = evaluateDueAlarmsAndSnoozes(
      loaded.alarms,
      loaded.sleepSchedule,
      loaded.activeSnoozes,
      new Date(nowWall),
      loaded.settings.use24Hour,
    );
    const firedAlarmSet = new Set(alarmEval.firedAlarmIds);
    const firedSnoozeSet = new Set(alarmEval.firedSnoozeAlarmIds);

    const restoredPendingAlarmAlerts = (loaded.pendingAlarmAlerts ?? []).filter(
      (alert) => {
        if (alert.kind === 'sleep-wake') return loaded.sleepSchedule.enabled;
        if (alert.kind === 'alarm') {
          const backing = loaded.alarms.find((a) => a.id === alert.sourceId);
          return Boolean(backing && backing.enabled);
        }
        return false;
      },
    );

    const seenHydratedIds = new Set<string>();
    const hydratedAlerts = [
      ...restoredPendingAlarmAlerts,
      ...alarmEval.dueAlerts,
      ...timerHydration.expiredWhileClosed.map((timer) =>
        buildTimerRingingAlert(timer, nowWall),
      ),
    ].filter((alert) => {
      if (seenHydratedIds.has(alert.id)) return false;
      seenHydratedIds.add(alert.id);
      return true;
    });

    const initial = createInitialStoreState({
      ...loaded,
      stopwatch: reconcileStopwatchOnHydrate(
        loaded.stopwatch,
        nowPerf,
        nowWall,
      ),
      timers: timerHydration.timers,
      alarms: loaded.alarms.map((alarm) =>
        firedAlarmSet.has(alarm.id)
          ? { ...alarm, lastFiredMinuteKey: alarmEval.minuteKey }
          : alarm,
      ),
      sleepSchedule: alarmEval.firedSleepWake
        ? {
            ...loaded.sleepSchedule,
            lastFiredMinuteKey: alarmEval.minuteKey,
          }
        : loaded.sleepSchedule,
      activeSnoozes:
        firedSnoozeSet.size > 0
          ? loaded.activeSnoozes.filter((s) => !firedSnoozeSet.has(s.alarmId))
          : loaded.activeSnoozes,
      pendingAlarmAlerts: hydratedAlerts.filter(
        (a) => a.kind === 'alarm' || a.kind === 'sleep-wake',
      ),
    });
    if (hydratedAlerts.length > 0) {
      initial.runtime.ringingQueue = hydratedAlerts;
    }
    return initial;
  });

  const latestPersistedRef = useRef(state.persisted);
  const checkTimersRef = useRef<() => void>(() => undefined);
  const checkAlarmsRef = useRef<() => void>(() => undefined);
  const wasRingingRef = useRef(false);

  useEffect(() => {
    latestPersistedRef.current = state.persisted;
  }, [state.persisted]);

  useEffect(() => {
    document.documentElement.style.setProperty(
      '--glass-opacity',
      String(state.persisted.settings.glassOpacity),
    );
  }, [state.persisted.settings.glassOpacity]);

  useEffect(() => {
    audioEngine.setVolume(state.persisted.settings.alarmTimerVolume);
  }, [state.persisted.settings.alarmTimerVolume]);

  useEffect(() => {
    const detach = audioEngine.attachUnlockListeners();
    return () => {
      detach();
      audioEngine.stopPreview();
    };
  }, []);

  useEffect(() => {
    audioEngine.stopPreview();
  }, [state.persisted.activeTab]);

  // Global timer completion scheduler (fires even when user is on another tab)
  useEffect(() => {
    const runningTimers = state.persisted.timers.filter(
      (t) => t.status === 'running',
    );
    if (runningTimers.length === 0) return;

    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    const checkExpiries = () => {
      const nowPerf = performance.now();
      const nowWall = Date.now();
      const expired = findNewlyExpiredTimers(runningTimers, nowPerf, nowWall);
      if (expired.length > 0) {
        dispatch({
          type: 'COMPLETE_TIMERS',
          ids: expired.map((t) => t.id),
          nowWall,
        });
        return;
      }

      const soonestMs = Math.min(
        ...runningTimers.map((t) => getTimerRemainingMs(t, nowPerf, nowWall)),
      );
      const delay = Math.max(25, Math.min(soonestMs + 20, 60_000));
      timeoutId = globalThis.setTimeout(checkExpiries, delay);
    };

    checkTimersRef.current = checkExpiries;
    checkExpiries();

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (timeoutId !== undefined) globalThis.clearTimeout(timeoutId);
        checkExpiries();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      checkTimersRef.current = () => undefined;
      if (timeoutId !== undefined) globalThis.clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [state.persisted.timers]);

  // Global alarm & custom snooze scheduler (fires across all tabs)
  const { alarms, sleepSchedule, activeSnoozes } = state.persisted;
  const use24Hour = state.persisted.settings.use24Hour;

  useEffect(() => {
    const hasAnyActive =
      sleepSchedule.enabled ||
      alarms.some((a) => a.enabled) ||
      activeSnoozes.length > 0;
    if (!hasAnyActive) return;

    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    const checkAlarms = () => {
      const nowDate = new Date();
      const nowMs = nowDate.getTime();
      const result = evaluateDueAlarmsAndSnoozes(
        alarms,
        sleepSchedule,
        activeSnoozes,
        nowDate,
        use24Hour,
      );

      if (
        result.dueAlerts.length > 0 ||
        result.firedAlarmIds.length > 0 ||
        result.firedSleepWake ||
        result.firedSnoozeAlarmIds.length > 0
      ) {
        dispatch({
          type: 'FIRE_DUE_ALARMS',
          alerts: result.dueAlerts,
          firedAlarmIds: result.firedAlarmIds,
          firedSleepWake: result.firedSleepWake,
          firedSnoozeAlarmIds: result.firedSnoozeAlarmIds,
          minuteKey: result.minuteKey,
        });
      }

      const msUntilNextMinute = 60_000 - (nowMs % 60_000) + 50;
      const msUntilSoonestSnooze =
        activeSnoozes.length > 0
          ? Math.max(
              50,
              Math.min(...activeSnoozes.map((s) => s.targetWallMs - nowMs)) + 25,
            )
          : Infinity;
      const nextDelay = Math.max(
        50,
        Math.min(msUntilNextMinute, msUntilSoonestSnooze, 30_000),
      );
      timeoutId = globalThis.setTimeout(checkAlarms, nextDelay);
    };

    checkAlarmsRef.current = checkAlarms;
    checkAlarms();

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (timeoutId !== undefined) globalThis.clearTimeout(timeoutId);
        checkAlarms();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      checkAlarmsRef.current = () => undefined;
      if (timeoutId !== undefined) globalThis.clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [alarms, sleepSchedule, activeSnoozes, use24Hour]);

  // Keep native Tauri background scheduler synced with upcoming alarm/snooze/timer fire times
  useEffect(() => {
    const nowDate = new Date();
    const nowWall = nowDate.getTime();
    const nowPerf = typeof performance !== 'undefined' ? performance.now() : 0;
    const triggers: DesktopScheduledTrigger[] = [];

    if (sleepSchedule.enabled) {
      triggers.push({
        id: `sleep-wake:${SLEEP_WAKE_ALARM_ID}`,
        kind: 'sleep-wake',
        label: 'Wake Up',
        fireAtMs: getNextAlarmFireDate(
          {
            hour: sleepSchedule.wakeHour,
            minute: sleepSchedule.wakeMinute,
            repeatDays: sleepSchedule.repeatDays,
          },
          nowDate,
        ).getTime(),
      });
    }

    for (const alarm of alarms) {
      if (!alarm.enabled) continue;
      triggers.push({
        id: `alarm:${alarm.id}`,
        kind: 'alarm',
        label: alarm.label.trim() || 'Alarm',
        fireAtMs: getNextAlarmFireDate(alarm, nowDate).getTime(),
      });
    }

    for (const snooze of activeSnoozes) {
      const isSleepWake = snooze.alarmId === SLEEP_WAKE_ALARM_ID;
      const backingAlarm = isSleepWake
        ? null
        : alarms.find((a) => a.id === snooze.alarmId);
      if (!isSleepWake && (!backingAlarm || !backingAlarm.enabled)) continue;
      if (isSleepWake && !sleepSchedule.enabled) continue;
      triggers.push({
        id: `snooze:${snooze.alarmId}`,
        kind: isSleepWake ? 'sleep-wake' : 'alarm',
        label: isSleepWake
          ? 'Wake Up (Snooze)'
          : `${backingAlarm?.label.trim() || 'Alarm'} (Snooze)`,
        fireAtMs: Math.round(snooze.targetWallMs),
      });
    }

    for (const timer of state.persisted.timers) {
      if (timer.status !== 'running') continue;
      const remaining = getTimerRemainingMs(timer, nowPerf, nowWall);
      triggers.push({
        id: `timer:${timer.id}`,
        kind: 'timer',
        label: timer.label.trim() || 'Timer',
        fireAtMs: Math.round(nowWall + remaining),
      });
    }

    void syncDesktopSchedule(triggers);
  }, [alarms, sleepSchedule, activeSnoozes, state.persisted.timers]);

  // Listen for native Rust background wake events
  useEffect(() => {
    let disposed = false;
    let unlisten: (() => void) | undefined;

    void listenDesktopTriggerDue(() => {
      checkTimersRef.current();
      checkAlarmsRef.current();
    }).then((fn) => {
      if (disposed) {
        fn();
      } else {
        unlisten = fn;
      }
    });

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  // Drive audio engine & desktop wake/topmost state from front of ringingQueue
  const activeAlert = state.runtime.ringingQueue[0] ?? null;
  const activeAlertId = activeAlert?.id ?? null;
  const activeAlertKind = activeAlert?.kind ?? null;
  const activeAlertLabel = activeAlert?.label ?? null;
  const activeAlertSoundId = activeAlert?.soundId ?? null;
  const activeAlertSilent = activeAlert?.silentCompletion ?? false;

  useEffect(() => {
    if (activeAlertId && activeAlertKind) {
      wasRingingRef.current = true;
      const title = activeAlertKind === 'timer' ? 'Timer Done' : 'Alarm';
      const body = activeAlertLabel?.trim() || title;
      void wakeDesktopForRinging(title, body);
    } else if (wasRingingRef.current) {
      wasRingingRef.current = false;
      void clearDesktopRingingTopmost();
    }
  }, [activeAlertId, activeAlertKind, activeAlertLabel]);

  useEffect(() => {
    if (!activeAlertId || !activeAlertSoundId) {
      audioEngine.stopRinging();
      return;
    }
    if (activeAlertSilent) {
      audioEngine.stopAll();
      return;
    }

    let cancelled = false;
    void loadRingtoneManifest().then((manifest) => {
      if (cancelled) return;
      void audioEngine.startRinging(activeAlertSoundId, manifest);
    });

    return () => {
      cancelled = true;
      audioEngine.stopRinging();
    };
  }, [activeAlertId, activeAlertSoundId, activeAlertSilent]);

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      savePersistedState(state.persisted);
    }, 100);
    return () => {
      window.clearTimeout(timerId);
    };
  }, [state.persisted]);

  useEffect(() => {
    const flush = () => {
      savePersistedState(latestPersistedRef.current);
    };
    window.addEventListener('beforeunload', flush);
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('beforeunload', flush);
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, []);

  const value = useMemo(() => ({ state, dispatch }), [state]);

  return (
    <ClockContext.Provider value={value}>{children}</ClockContext.Provider>
  );
}
