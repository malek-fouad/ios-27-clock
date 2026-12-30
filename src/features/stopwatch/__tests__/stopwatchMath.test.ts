import { describe, expect, it, vi } from 'vitest';
import type { StopwatchLap, StopwatchState } from '../../../types/clock';
import {
  SUSPEND_GAP_MS,
  createStopwatchSpaceController,
  formatStopwatchTime,
  getChronographAngles,
  getCurrentLapMs,
  getLapExtremes,
  getStopwatchElapsedMs,
  reconcileStopwatchOnHydrate,
} from '../stopwatchMath';

function makeStopwatch(overrides?: Partial<StopwatchState>): StopwatchState {
  return {
    status: 'idle',
    accumulatedMs: 0,
    startedAtWallMs: null,
    startedAtPerfMs: null,
    lastLapTotalMs: 0,
    laps: [],
    activeFace: 'digital',
    ...overrides,
  };
}

describe('stopwatchMath', () => {
  it('computes drift-free monotonic elapsed time across running and paused states', () => {
    const running = makeStopwatch({
      status: 'running',
      accumulatedMs: 2500,
      startedAtPerfMs: 1000,
      startedAtWallMs: 1700000000000,
    });
    expect(getStopwatchElapsedMs(running, 1750, 1700000000900)).toBe(3250);

    const paused = makeStopwatch({
      status: 'paused',
      accumulatedMs: 3250,
    });
    expect(getStopwatchElapsedMs(paused, 9999, 1700000999999)).toBe(3250);
  });

  it('reconciles a running stopwatch across simulated tab sleep / page reload', () => {
    const hydrated = makeStopwatch({
      status: 'running',
      accumulatedMs: 5000,
      startedAtWallMs: 1_000_000,
      startedAtPerfMs: null,
    });

    // 2 minutes later after reload
    const reconciled = reconcileStopwatchOnHydrate(hydrated, 50, 1_120_000);
    expect(reconciled.accumulatedMs).toBe(125_000);
    expect(reconciled.startedAtPerfMs).toBe(50);
    expect(reconciled.startedAtWallMs).toBe(1_120_000);
    expect(getStopwatchElapsedMs(reconciled, 1050, 1_121_000)).toBe(126_000);
  });

  it('formats MM:SS.cc below 1 hour and H:MM:SS.cc at or above 1 hour', () => {
    expect(formatStopwatchTime(0)).toBe('00:00.00');
    expect(formatStopwatchTime(5729)).toBe('00:05.72');
    expect(formatStopwatchTime(3_599_990)).toBe('59:59.99');
    expect(formatStopwatchTime(3_600_000)).toBe('1:00:00.00');
    expect(formatStopwatchTime(12 * 3_600_000 + 3 * 60_000 + 4_500)).toBe(
      '12:03:04.50',
    );
  });

  it('computes current lap delta and chronograph hand angles independently', () => {
    const sw = makeStopwatch({
      status: 'running',
      lastLapTotalMs: 15_000,
    });
    expect(getCurrentLapMs(sw, 30_000)).toBe(15_000);

    const angles = getChronographAngles(30_000, 15_000);
    expect(angles.secondDeg).toBeCloseTo(180);
    expect(angles.lapDeg).toBeCloseTo(90);
    expect(angles.minuteSubDialDeg).toBeCloseTo(6);

    expect(getChronographAngles(900_000, 0).minuteSubDialDeg).toBeCloseTo(180);
  });

  it('suppresses fastest/slowest highlighting until >= 2 completed laps exist', () => {
    expect(getLapExtremes([])).toEqual({
      fastestLapNumber: null,
      slowestLapNumber: null,
    });
    expect(
      getLapExtremes([{ lapNumber: 1, splitMs: 500, totalMs: 500 }]),
    ).toEqual({
      fastestLapNumber: null,
      slowestLapNumber: null,
    });
  });

  it('highlights exact fastest and slowest laps and handles ties deterministically', () => {
    const laps: StopwatchLap[] = [
      { lapNumber: 1, splitMs: 1780, totalMs: 1780 },
      { lapNumber: 2, splitMs: 980, totalMs: 2760 },
      { lapNumber: 3, splitMs: 790, totalMs: 3550 },
    ];
    expect(getLapExtremes(laps)).toEqual({
      fastestLapNumber: 3,
      slowestLapNumber: 1,
    });

    // Partial tie picks first occurrence deterministically
    const partialTie: StopwatchLap[] = [
      { lapNumber: 1, splitMs: 500, totalMs: 500 },
      { lapNumber: 2, splitMs: 1000, totalMs: 1500 },
      { lapNumber: 3, splitMs: 1000, totalMs: 2500 },
    ];
    expect(getLapExtremes(partialTie)).toEqual({
      fastestLapNumber: 1,
      slowestLapNumber: 2,
    });

    // All-equal tie suppresses both highlights
    const allEqual: StopwatchLap[] = [
      { lapNumber: 1, splitMs: 1000, totalMs: 1000 },
      { lapNumber: 2, splitMs: 1000, totalMs: 2000 },
    ];
    expect(getLapExtremes(allEqual)).toEqual({
      fastestLapNumber: null,
      slowestLapNumber: null,
    });
  });

  it('switches to wall-clock delta when OS suspend freezes performance.now() past SUSPEND_GAP_MS', () => {
    const running = makeStopwatch({
      status: 'running',
      accumulatedMs: 1000,
      startedAtPerfMs: 500,
      startedAtWallMs: 10_000,
    });
    // performance.now() advanced only 200ms while Date.now() advanced 60_000ms (OS sleep)
    const elapsed = getStopwatchElapsedMs(
      running,
      700,
      10_000 + 60_000,
    );
    expect(60_000 - 200).toBeGreaterThan(SUSPEND_GAP_MS);
    expect(elapsed).toBe(61_000);
  });

  it('never drops total elapsed below lastLapTotalMs after backward wall-clock jump on reload', () => {
    const withLap = makeStopwatch({
      status: 'running',
      accumulatedMs: 0,
      startedAtWallMs: 50_000,
      startedAtPerfMs: null,
      lastLapTotalMs: 5000,
      laps: [{ lapNumber: 1, splitMs: 5000, totalMs: 5000 }],
    });

    // Wall clock jumped backward before reload (nowWall = 48_000 < 50_000)
    const reconciled = reconcileStopwatchOnHydrate(withLap, 100, 48_000);
    expect(reconciled.accumulatedMs).toBe(5000);
    const total = getStopwatchElapsedMs(reconciled, 350, 48_250);
    expect(total).toBe(5250);
    expect(reconciled.laps[0]!.splitMs + getCurrentLapMs(reconciled, total)).toBe(
      total,
    );
  });

  it('prevents Spacebar double-toggle across keydown -> status change -> keyup and respects input/modal guards', () => {
    let status: 'idle' | 'running' | 'paused' = 'idle';
    const onToggle = vi.fn(() => {
      status = status === 'running' ? 'paused' : 'running';
    });
    const controller = createStopwatchSpaceController(onToggle);

    const keyDownPrevent = vi.fn();
    const repeatPrevent = vi.fn();
    const keyUpPrevent = vi.fn();

    controller.onKeyDown(
      { code: 'Space', key: ' ', repeat: false, preventDefault: keyDownPrevent },
      { isEditableFocused: false, hasOpenModal: false },
    );
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(status).toBe('running');
    expect(keyDownPrevent).toHaveBeenCalledTimes(1);

    // Held auto-repeat still prevents focused button click without re-toggling
    controller.onKeyDown(
      { code: 'Space', key: ' ', repeat: true, preventDefault: repeatPrevent },
      { isEditableFocused: false, hasOpenModal: false },
    );
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(repeatPrevent).toHaveBeenCalledTimes(1);

    // Matching keyup after status already flipped to 'running' still prevents button synthetic click
    controller.onKeyUp({ code: 'Space', key: ' ', preventDefault: keyUpPrevent });
    expect(keyUpPrevent).toHaveBeenCalledTimes(1);
    expect(onToggle).toHaveBeenCalledTimes(1);

    // Disabled when an input is focused or a modal is open
    const inputPrevent = vi.fn();
    controller.onKeyDown(
      { code: 'Space', key: ' ', repeat: false, preventDefault: inputPrevent },
      { isEditableFocused: true, hasOpenModal: false },
    );
    controller.onKeyDown(
      { code: 'Space', key: ' ', repeat: false, preventDefault: inputPrevent },
      { isEditableFocused: false, hasOpenModal: true },
    );
    expect(inputPrevent).not.toHaveBeenCalled();
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
