import type { StopwatchLap, StopwatchState } from '../../types/clock';

/**
 * performance.now() can stop advancing while the OS is suspended (e.g. macOS sleep),
 * while Date.now() keeps counting. If the wall clock outran the monotonic clock by more
 * than this gap, assume a suspend and trust the wall-clock delta instead.
 */
export const SUSPEND_GAP_MS = 2000;

export function getStopwatchElapsedMs(
  sw: StopwatchState,
  nowPerf: number,
  nowWall: number,
): number {
  if (sw.status === 'idle') {
    return 0;
  }
  const floorMs = Math.max(0, sw.accumulatedMs, sw.lastLapTotalMs);
  if (sw.status !== 'running') {
    return floorMs;
  }
  const wallDelta =
    sw.startedAtWallMs !== null ? Math.max(0, nowWall - sw.startedAtWallMs) : null;
  if (sw.startedAtPerfMs !== null) {
    const perfDelta = Math.max(0, nowPerf - sw.startedAtPerfMs);
    const delta =
      wallDelta !== null && wallDelta - perfDelta > SUSPEND_GAP_MS
        ? wallDelta
        : perfDelta;
    return Math.max(floorMs, sw.accumulatedMs + delta);
  }
  if (wallDelta !== null) {
    return Math.max(floorMs, sw.accumulatedMs + wallDelta);
  }
  return floorMs;
}

export function getCurrentLapMs(
  sw: StopwatchState,
  totalElapsedMs: number,
): number {
  return Math.max(0, totalElapsedMs - sw.lastLapTotalMs);
}

export function reconcileStopwatchOnHydrate(
  sw: StopwatchState,
  nowPerf: number,
  nowWall: number,
): StopwatchState {
  if (sw.status === 'idle') {
    return {
      ...sw,
      accumulatedMs: 0,
      lastLapTotalMs: 0,
      startedAtWallMs: null,
      startedAtPerfMs: null,
    };
  }
  if (sw.status !== 'running') {
    return {
      ...sw,
      accumulatedMs: Math.max(0, sw.accumulatedMs, sw.lastLapTotalMs),
      startedAtPerfMs: null,
    };
  }
  const deltaWall =
    sw.startedAtWallMs !== null ? Math.max(0, nowWall - sw.startedAtWallMs) : 0;
  return {
    ...sw,
    accumulatedMs: Math.max(
      0,
      sw.lastLapTotalMs,
      sw.accumulatedMs + deltaWall,
    ),
    startedAtWallMs: nowWall,
    startedAtPerfMs: nowPerf,
  };
}

export function formatStopwatchTime(ms: number): string {
  const totalCentiseconds = Math.floor(Math.max(0, ms) / 10);
  const centiseconds = totalCentiseconds % 100;
  const totalSeconds = Math.floor(totalCentiseconds / 100);
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = totalMinutes % 60;
  const hours = Math.floor(totalMinutes / 60);

  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  const cc = String(centiseconds).padStart(2, '0');

  if (hours >= 1) {
    return `${hours}:${mm}:${ss}.${cc}`;
  }
  return `${mm}:${ss}.${cc}`;
}

export interface LapExtremes {
  fastestLapNumber: number | null;
  slowestLapNumber: number | null;
}

export function getLapExtremes(
  completedLaps: readonly StopwatchLap[],
): LapExtremes {
  if (completedLaps.length < 2) {
    return { fastestLapNumber: null, slowestLapNumber: null };
  }

  let fastest = completedLaps[0]!;
  let slowest = completedLaps[0]!;

  for (let i = 1; i < completedLaps.length; i++) {
    const lap = completedLaps[i]!;
    if (lap.splitMs < fastest.splitMs) {
      fastest = lap;
    }
    if (lap.splitMs > slowest.splitMs) {
      slowest = lap;
    }
  }

  if (fastest.splitMs === slowest.splitMs) {
    return { fastestLapNumber: null, slowestLapNumber: null };
  }

  return {
    fastestLapNumber: fastest.lapNumber,
    slowestLapNumber: slowest.lapNumber,
  };
}

export interface ChronographAngles {
  secondDeg: number;
  lapDeg: number;
  minuteSubDialDeg: number;
}

export function getChronographAngles(
  totalElapsedMs: number,
  currentLapMs: number,
): ChronographAngles {
  const safeTotal = Math.max(0, totalElapsedMs);
  const safeLap = Math.max(0, currentLapMs);
  return {
    secondDeg: ((safeTotal % 60_000) / 60_000) * 360,
    lapDeg: ((safeLap % 60_000) / 60_000) * 360,
    minuteSubDialDeg: ((safeTotal % 1_800_000) / 1_800_000) * 360,
  };
}

export interface SpaceShortcutEventLike {
  code?: string;
  key?: string;
  repeat?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  preventDefault: () => void;
}

export interface SpaceShortcutController {
  onKeyDown: (
    event: SpaceShortcutEventLike,
    context: { isEditableFocused: boolean; hasOpenModal: boolean },
  ) => void;
  onKeyUp: (event: SpaceShortcutEventLike) => void;
}

/**
 * Stateful Spacebar shortcut controller kept across status transitions so
 * keydown -> state flip -> keyup still cancels the matching keyup and never
 * lets a focused <button> fire a second synthetic click.
 */
export function createStopwatchSpaceController(
  onToggle: () => void,
): SpaceShortcutController {
  let consumedSpace = false;

  const isSpaceKey = (event: SpaceShortcutEventLike): boolean =>
    event.code === 'Space' || event.key === ' ';

  return {
    onKeyDown(event, { isEditableFocused, hasOpenModal }) {
      if (!isSpaceKey(event)) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (isEditableFocused || hasOpenModal) return;

      event.preventDefault();
      if (event.repeat) return;
      consumedSpace = true;
      onToggle();
    },
    onKeyUp(event) {
      if (!isSpaceKey(event) || !consumedSpace) return;
      consumedSpace = false;
      event.preventDefault();
    },
  };
}
