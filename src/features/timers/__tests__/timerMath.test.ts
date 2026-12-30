import { describe, expect, it } from 'vitest';
import { SOUND_ID_STOP_PLAYING } from '../../../audio/ringtoneCatalog';
import type { RecentTimer, TimerItem } from '../../../types/clock';
import {
  MAX_RECENT_TIMERS,
  TIMER_SUSPEND_GAP_MS,
  buildTimerRingingAlert,
  computeTimerEndWallMs,
  findNewlyExpiredTimers,
  formatBellTime,
  formatRecentDuration,
  formatTimerCountdown,
  getTimerRemainingMs,
  reconcileTimersOnHydrate,
  upsertRecentTimer,
} from '../timerMath';

function makeTimer(overrides?: Partial<TimerItem>): TimerItem {
  return {
    id: 't-1',
    label: 'Tea',
    durationMs: 60_000,
    remainingAtAnchorMs: 60_000,
    status: 'running',
    startedAtWallMs: 1_000_000,
    startedAtPerfMs: 1000,
    soundId: 'radar',
    createdAtWallMs: 1_000_000,
    ...overrides,
  };
}

describe('timerMath', () => {
  it('computes monotonic remaining ms, paused anchor, and OS suspend wall-clock fallback', () => {
    const running = makeTimer();
    expect(getTimerRemainingMs(running, 16_000, 1_015_000)).toBe(45_000);

    // OS sleep froze performance.now() while Date.now() jumped 30s
    expect(30_000 - 200).toBeGreaterThan(TIMER_SUSPEND_GAP_MS);
    expect(getTimerRemainingMs(running, 1200, 1_030_000)).toBe(30_000);

    const paused = makeTimer({ status: 'paused', remainingAtAnchorMs: 22_000 });
    expect(getTimerRemainingMs(paused, 99_999, 1_999_999)).toBe(22_000);

    const completed = makeTimer({ status: 'completed', remainingAtAnchorMs: 0 });
    expect(getTimerRemainingMs(completed, 1000, 1_000_000)).toBe(0);
  });

  it('reconciles running timers on reload and flags timers that expired while closed', () => {
    const active = makeTimer({
      id: 'active',
      durationMs: 120_000,
      remainingAtAnchorMs: 120_000,
      startedAtWallMs: 1_000_000,
      startedAtPerfMs: null,
    });
    const expired = makeTimer({
      id: 'expired',
      durationMs: 30_000,
      remainingAtAnchorMs: 30_000,
      startedAtWallMs: 1_000_000,
      startedAtPerfMs: null,
    });

    const result = reconcileTimersOnHydrate([active, expired], 50, 1_045_000);
    expect(result.timers[0]?.status).toBe('running');
    expect(result.timers[0]?.remainingAtAnchorMs).toBe(75_000);
    expect(result.timers[0]?.startedAtPerfMs).toBe(50);

    expect(result.timers[1]?.status).toBe('completed');
    expect(result.timers[1]?.remainingAtAnchorMs).toBe(0);
    expect(result.expiredWhileClosed.map((t) => t.id)).toEqual(['expired']);
  });

  it('detects two simultaneous same-millisecond timer expiries deterministically', () => {
    const tA = makeTimer({
      id: 'a',
      createdAtWallMs: 1_000_000,
      remainingAtAnchorMs: 10_000,
      startedAtPerfMs: 100,
      startedAtWallMs: 1_000_000,
    });
    const tB = makeTimer({
      id: 'b',
      createdAtWallMs: 1_000_000,
      remainingAtAnchorMs: 10_000,
      startedAtPerfMs: 100,
      startedAtWallMs: 1_000_000,
    });
    const tStillRunning = makeTimer({
      id: 'c',
      remainingAtAnchorMs: 15_000,
      startedAtPerfMs: 100,
      startedAtWallMs: 1_000_000,
    });

    const expired = findNewlyExpiredTimers(
      [tB, tStillRunning, tA],
      10_100,
      1_010_000,
    );
    expect(expired.map((t) => t.id)).toEqual(['a', 'b']);
  });

  it('formats countdown with ceiling rounding and recents compactly', () => {
    expect(formatTimerCountdown(0)).toBe('00:00');
    expect(formatTimerCountdown(1)).toBe('00:01');
    expect(formatTimerCountdown(1000)).toBe('00:01');
    expect(formatTimerCountdown(1001)).toBe('00:02');
    expect(formatTimerCountdown(3_600_000)).toBe('1:00:00');

    expect(formatRecentDuration(5_000)).toBe('0:05');
    expect(formatRecentDuration(180_000)).toBe('3:00');
    expect(formatRecentDuration(3_900_000)).toBe('1:05:00');
  });

  it('computes bell target completion time in 12h and 24h formats', () => {
    const base = new Date(2026, 0, 15, 5, 30, 0).getTime();
    const end = computeTimerEndWallMs(7 * 60_000, base);
    expect(formatBellTime(end, false)).toBe('5:37 AM');
    expect(formatBellTime(end, true)).toBe('05:37');
  });

  it('deduplicates, reorders, and caps Recents at MAX_RECENT_TIMERS', () => {
    let recents: RecentTimer[] = [];
    for (let i = 1; i <= MAX_RECENT_TIMERS + 3; i++) {
      recents = upsertRecentTimer(
        recents,
        { durationMs: i * 1000, label: `T${i}`, soundId: 'radar' },
        i,
        () => `r-${i}`,
      );
    }
    expect(recents).toHaveLength(MAX_RECENT_TIMERS);

    // Re-adding an existing duration + label moves it to front without duplicating
    const existing = recents[5]!;
    const updated = upsertRecentTimer(
      recents,
      { durationMs: existing.durationMs, label: existing.label, soundId: 'little-bird' },
      999,
    );
    expect(updated).toHaveLength(MAX_RECENT_TIMERS);
    expect(updated[0]?.id).toBe(existing.id);
    expect(updated[0]?.soundId).toBe('little-bird');
  });

  it('marks Stop Playing alerts as silentCompletion: true and preserves exact repeatLabel', () => {
    const silent = buildTimerRingingAlert(
      makeTimer({ label: 'Timer', soundId: SOUND_ID_STOP_PLAYING }),
      1_000_000,
    );
    expect(silent.silentCompletion).toBe(true);
    expect(silent.repeatDurationMs).toBe(60_000);
    expect(silent.repeatLabel).toBe('Timer');

    const unlabelled = buildTimerRingingAlert(
      makeTimer({ label: '', soundId: 'radar' }),
      1_000_000,
    );
    expect(unlabelled.silentCompletion).toBe(false);
    expect(unlabelled.label).toBe('Timer');
    expect(unlabelled.repeatLabel).toBe('');
  });

  it('re-surfaces persisted completed timers on reload and resists backward system clock skew', () => {
    const alreadyCompleted = makeTimer({
      id: 'unacknowledged',
      status: 'completed',
      remainingAtAnchorMs: 0,
      startedAtWallMs: null,
      startedAtPerfMs: null,
    });
    const skewedRunning = makeTimer({
      id: 'skewed',
      durationMs: 60_000,
      remainingAtAnchorMs: 45_000,
      status: 'running',
      startedAtWallMs: 1_000_000,
      startedAtPerfMs: null,
    });

    // Wall clock jumped backward before reload (900_000 < 1_000_000)
    const hydrated = reconcileTimersOnHydrate(
      [alreadyCompleted, skewedRunning],
      100,
      900_000,
    );
    expect(hydrated.expiredWhileClosed.map((t) => t.id)).toEqual([
      'unacknowledged',
    ]);
    expect(hydrated.timers[1]?.remainingAtAnchorMs).toBe(45_000);
    expect(hydrated.timers[1]?.startedAtWallMs).toBe(900_000);

    // In-session backward wall-clock jump is ignored in favor of monotonic perf delta
    const inSession = makeTimer({
      durationMs: 60_000,
      remainingAtAnchorMs: 60_000,
      startedAtPerfMs: 1000,
      startedAtWallMs: 1_000_000,
    });
    expect(getTimerRemainingMs(inSession, 11_000, 500_000)).toBe(50_000);
  });
});
