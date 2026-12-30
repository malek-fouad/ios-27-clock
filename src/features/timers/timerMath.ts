import {
  SOUND_ID_NONE,
  SOUND_ID_STOP_PLAYING,
} from '../../audio/ringtoneCatalog';
import type { RecentTimer, RingingAlert, TimerItem } from '../../types/clock';

export const TIMER_SUSPEND_GAP_MS = 2000;
export const MAX_RECENT_TIMERS = 20;

export function getTimerRemainingMs(
  timer: TimerItem,
  nowPerf: number,
  nowWall: number,
): number {
  if (timer.status === 'completed') return 0;
  const anchorRemaining = Math.max(
    0,
    Math.min(timer.durationMs, timer.remainingAtAnchorMs),
  );
  if (timer.status !== 'running') {
    return anchorRemaining;
  }

  const wallElapsed =
    timer.startedAtWallMs !== null
      ? Math.max(0, nowWall - timer.startedAtWallMs)
      : null;

  let elapsed = 0;
  if (timer.startedAtPerfMs !== null) {
    const perfElapsed = Math.max(0, nowPerf - timer.startedAtPerfMs);
    elapsed =
      wallElapsed !== null && wallElapsed - perfElapsed > TIMER_SUSPEND_GAP_MS
        ? wallElapsed
        : perfElapsed;
  } else if (wallElapsed !== null) {
    elapsed = wallElapsed;
  }

  return Math.max(0, anchorRemaining - elapsed);
}

export function reconcileTimersOnHydrate(
  timers: readonly TimerItem[],
  nowPerf: number,
  nowWall: number,
): { timers: TimerItem[]; expiredWhileClosed: TimerItem[] } {
  const reconciled: TimerItem[] = [];
  const expiredWhileClosed: TimerItem[] = [];

  for (const timer of timers) {
    if (timer.status === 'completed') {
      // Unacknowledged completion persisted before user slid to stop: re-surface alert on reload.
      const completed: TimerItem = {
        ...timer,
        remainingAtAnchorMs: 0,
        startedAtWallMs: null,
        startedAtPerfMs: null,
      };
      reconciled.push(completed);
      expiredWhileClosed.push(completed);
      continue;
    }

    if (timer.status !== 'running') {
      reconciled.push({
        ...timer,
        remainingAtAnchorMs: Math.max(
          0,
          Math.min(timer.durationMs, timer.remainingAtAnchorMs),
        ),
        startedAtPerfMs: null,
      });
      continue;
    }

    const remaining = getTimerRemainingMs(
      { ...timer, startedAtPerfMs: null },
      nowPerf,
      nowWall,
    );

    if (remaining <= 0) {
      const completed: TimerItem = {
        ...timer,
        status: 'completed',
        remainingAtAnchorMs: 0,
        startedAtWallMs: null,
        startedAtPerfMs: null,
      };
      reconciled.push(completed);
      expiredWhileClosed.push(completed);
    } else {
      reconciled.push({
        ...timer,
        remainingAtAnchorMs: remaining,
        startedAtWallMs: nowWall,
        startedAtPerfMs: nowPerf,
      });
    }
  }

  expiredWhileClosed.sort(
    (a, b) => a.createdAtWallMs - b.createdAtWallMs || a.id.localeCompare(b.id),
  );

  return { timers: reconciled, expiredWhileClosed };
}

export function findNewlyExpiredTimers(
  timers: readonly TimerItem[],
  nowPerf: number,
  nowWall: number,
): TimerItem[] {
  return timers
    .filter(
      (timer) =>
        timer.status === 'running' &&
        getTimerRemainingMs(timer, nowPerf, nowWall) <= 0,
    )
    .sort(
      (a, b) => a.createdAtWallMs - b.createdAtWallMs || a.id.localeCompare(b.id),
    );
}

export function formatTimerCountdown(remainingMs: number): string {
  const totalSeconds = Math.ceil(Math.max(0, remainingMs) / 1000);
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = totalMinutes % 60;
  const hours = Math.floor(totalMinutes / 60);

  const ss = String(seconds).padStart(2, '0');
  if (hours >= 1) {
    const mm = String(minutes).padStart(2, '0');
    return `${hours}:${mm}:${ss}`;
  }
  const mm = String(minutes).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function formatRecentDuration(durationMs: number): string {
  const totalSeconds = Math.max(0, Math.round(durationMs / 1000));
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = totalMinutes % 60;
  const hours = Math.floor(totalMinutes / 60);
  const ss = String(seconds).padStart(2, '0');

  if (hours >= 1) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${ss}`;
  }
  return `${minutes}:${ss}`;
}

export function computeTimerEndWallMs(
  remainingMs: number,
  nowWall: number,
): number {
  return nowWall + Math.max(0, remainingMs);
}

export function formatBellTime(
  targetWallMs: number,
  use24Hour: boolean,
): string {
  const date = new Date(targetWallMs);
  const h24 = date.getHours();
  const mm = String(date.getMinutes()).padStart(2, '0');
  if (use24Hour) {
    return `${String(h24).padStart(2, '0')}:${mm}`;
  }
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return `${h12}:${mm} ${period}`;
}

export function upsertRecentTimer(
  recents: readonly RecentTimer[],
  entry: { durationMs: number; label: string; soundId: string },
  nowWallMs: number,
  idGenerator?: () => string,
): RecentTimer[] {
  const normalizedLabel = entry.label.trim();
  const keyLabel = normalizedLabel.toLowerCase();

  const existing = recents.find(
    (r) =>
      r.durationMs === entry.durationMs &&
      r.label.trim().toLowerCase() === keyLabel,
  );

  const labelSlug = encodeURIComponent(keyLabel || 'default');
  const nextEntry: RecentTimer = {
    id:
      existing?.id ??
      (idGenerator ? idGenerator() : `recent-${entry.durationMs}-${labelSlug}`),
    durationMs: entry.durationMs,
    label: normalizedLabel,
    soundId: entry.soundId,
    lastUsedWallMs: nowWallMs,
  };

  return [
    nextEntry,
    ...recents.filter((r) => r.id !== nextEntry.id),
  ].slice(0, MAX_RECENT_TIMERS);
}

export function buildTimerRingingAlert(
  timer: TimerItem,
  triggeredAtWallMs: number,
): RingingAlert {
  return {
    id: `timer:${timer.id}`,
    kind: 'timer',
    sourceId: timer.id,
    label: timer.label.trim() || 'Timer',
    soundId: timer.soundId,
    snoozeEnabled: false,
    snoozeDurationMinutes: 9,
    repeatDurationMs: timer.durationMs,
    repeatLabel: timer.label,
    silentCompletion:
      timer.soundId === SOUND_ID_STOP_PLAYING ||
      timer.soundId === SOUND_ID_NONE,
    triggeredAtWallMs,
  };
}
