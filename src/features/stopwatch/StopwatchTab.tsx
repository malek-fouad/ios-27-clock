import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { GlassPill } from '../../components/glass/GlassPill';
import { WebGLGlassButton } from '../../components/glass/WebGLGlassButton';
import { getElementRenderScale } from '../../components/glass/scaleUtils';
import { useClock } from '../../state/clockStore';
import { AnalogStopwatch } from './AnalogStopwatch';
import {
  createStopwatchSpaceController,
  formatStopwatchTime,
  getCurrentLapMs,
  getLapExtremes,
  getStopwatchElapsedMs,
} from './stopwatchMath';
import styles from './StopwatchTab.module.css';

interface StopwatchTabProps {
  onOpenSettings: () => void;
}

function SettingsGearIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="1.9" />
      <path
        d="M12 2.8v2.1M12 19.1v2.1M4.9 4.9l1.5 1.5M17.6 17.6l1.5 1.5M2.8 12h2.1M19.1 12h2.1M4.9 19.1l1.5-1.5M17.6 6.4l1.5-1.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return Boolean(
    target.closest('[contenteditable="true"], [role="listbox"], [role="slider"]'),
  );
}

export function StopwatchTab({ onOpenSettings }: StopwatchTabProps) {
  const { state, dispatch } = useClock();
  const { stopwatch } = state.persisted;
  const isRunning = stopwatch.status === 'running';
  const isIdle = stopwatch.status === 'idle';
  const isAnalog = stopwatch.activeFace === 'analog';

  // Live reading is tagged with the run anchor it was computed for, so a stale value from a
  // previous run (e.g. after Reset -> Start) is never painted.
  const [live, setLive] = useState<{ anchor: number | null; ms: number }>(() => ({
    anchor: stopwatch.startedAtPerfMs,
    ms: getStopwatchElapsedMs(
      stopwatch,
      typeof performance !== 'undefined' ? performance.now() : 0,
      Date.now(),
    ),
  }));
  const swipeStartXRef = useRef<number | null>(null);
  const swipeScaleRef = useRef(1);
  const [swipeDragPx, setSwipeDragPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  // RAF loop runs only while stopwatch is running; never accumulates elapsed time.
  const { accumulatedMs, startedAtPerfMs, startedAtWallMs, lastLapTotalMs } =
    stopwatch;
  useEffect(() => {
    if (!isRunning) return;
    let rafId = 0;

    const snapshot = {
      status: 'running' as const,
      accumulatedMs,
      startedAtPerfMs,
      startedAtWallMs,
      lastLapTotalMs,
      laps: [],
      activeFace: 'digital' as const,
    };

    const loop = () => {
      setLive({
        anchor: startedAtPerfMs,
        ms: getStopwatchElapsedMs(snapshot, performance.now(), Date.now()),
      });
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [isRunning, accumulatedMs, startedAtPerfMs, startedAtWallMs, lastLapTotalMs]);

  const statusRef = useRef(stopwatch.status);
  useEffect(() => {
    statusRef.current = stopwatch.status;
  }, [stopwatch.status]);

  // iOS 27 hardware Spacebar shortcut to start / pause / resume.
  // Stable across status flips so consumedSpace survives between keydown and keyup.
  useEffect(() => {
    const controller = createStopwatchSpaceController(() => {
      const nowPerf = performance.now();
      const nowWall = Date.now();
      if (statusRef.current === 'running') {
        dispatch({ type: 'STOP_STOPWATCH', nowPerf, nowWall });
      } else {
        dispatch({ type: 'START_STOPWATCH', nowPerf, nowWall });
      }
    });

    const onKeyDown = (event: KeyboardEvent) => {
      controller.onKeyDown(event, {
        isEditableFocused:
          isEditableElement(event.target) ||
          isEditableElement(document.activeElement),
        hasOpenModal: Boolean(
          document.querySelector('[role="dialog"][aria-modal="true"]'),
        ),
      });
    };

    const onKeyUp = (event: KeyboardEvent) => {
      controller.onKeyUp(event);
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
    };
  }, [dispatch]);

  const rawRunningMs =
    live.anchor === stopwatch.startedAtPerfMs ? live.ms : stopwatch.accumulatedMs;
  const displayElapsedMs = isRunning
    ? Math.max(rawRunningMs, stopwatch.accumulatedMs, stopwatch.lastLapTotalMs)
    : Math.max(stopwatch.accumulatedMs, stopwatch.lastLapTotalMs);
  const displayLapMs = getCurrentLapMs(stopwatch, displayElapsedMs);
  const formattedTotal = formatStopwatchTime(displayElapsedMs);
  const hasHours = displayElapsedMs >= 3_600_000;

  const extremes = useMemo(
    () => getLapExtremes(stopwatch.laps),
    [stopwatch.laps],
  );

  const completedDescending = useMemo(
    () => [...stopwatch.laps].reverse(),
    [stopwatch.laps],
  );

  const showLiveLapRow = !isIdle || stopwatch.laps.length > 0;

  const handleToggleStartStop = () => {
    const p = performance.now();
    const w = Date.now();
    if (isRunning) {
      dispatch({ type: 'STOP_STOPWATCH', nowPerf: p, nowWall: w });
    } else {
      dispatch({ type: 'START_STOPWATCH', nowPerf: p, nowWall: w });
    }
  };

  const handleLeftButton = () => {
    if (isRunning) {
      dispatch({
        type: 'RECORD_STOPWATCH_LAP',
        nowPerf: performance.now(),
        nowWall: Date.now(),
      });
    } else if (stopwatch.status === 'paused') {
      dispatch({ type: 'RESET_STOPWATCH' });
    }
  };

  const handleSwipeStart = (event: PointerEvent<HTMLDivElement>) => {
    swipeStartXRef.current = event.clientX;
    swipeScaleRef.current = getElementRenderScale(event.currentTarget);
    setSwipeDragPx(0);
    setIsDragging(true);
  };

  const handleSwipeMove = (event: PointerEvent<HTMLDivElement>) => {
    if (swipeStartXRef.current === null) return;
    setSwipeDragPx((event.clientX - swipeStartXRef.current) / swipeScaleRef.current);
  };

  const handleSwipeEnd = () => {
    if (swipeStartXRef.current === null) return;
    const dx = swipeDragPx;
    swipeStartXRef.current = null;
    setSwipeDragPx(0);
    setIsDragging(false);
    if (dx < -40 && !isAnalog) {
      dispatch({ type: 'SET_STOPWATCH_FACE', face: 'analog' });
    } else if (dx > 40 && isAnalog) {
      dispatch({ type: 'SET_STOPWATCH_FACE', face: 'digital' });
    }
  };

  const baseTranslate = isAnalog ? '-50%' : '0%';

  return (
    <div className={styles.wrapper}>
      <div className={styles.topBar}>
        <GlassPill
          variant="circle"
          className={styles.settingsGear}
          ariaLabel="Open settings"
          onClick={onOpenSettings}
        >
          <SettingsGearIcon />
        </GlassPill>
      </div>

      <div
        className={styles.carousel}
        onPointerDown={handleSwipeStart}
        onPointerMove={handleSwipeMove}
        onPointerUp={handleSwipeEnd}
        onPointerCancel={handleSwipeEnd}
      >
        <div
          className={styles.track}
          style={{
            transform: `translateX(calc(${baseTranslate} + ${swipeDragPx * 0.45}px))`,
            transition: isDragging
              ? 'none'
              : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <div className={styles.slide} aria-hidden={isAnalog}>
            <div
              className={`${styles.digitalReadout} ${
                hasHours ? styles.digitalReadoutHours : ''
              }`}
              aria-label={`Elapsed time ${formattedTotal}`}
            >
              {formattedTotal}
            </div>
          </div>

          <div className={styles.slide} aria-hidden={!isAnalog}>
            <AnalogStopwatch
              totalElapsedMs={displayElapsedMs}
              currentLapMs={displayLapMs}
              showLapHand={stopwatch.laps.length >= 1}
            />
          </div>
        </div>
      </div>

      <div className={styles.controls}>
        <WebGLGlassButton
          preset="control"
          tint="neutral"
          stateKey={`${stopwatch.status}-${isIdle}`}
          className={`${styles.controlBtn} ${styles.btnLap}`}
          disabled={isIdle}
          onClick={handleLeftButton}
        >
          {stopwatch.status === 'paused' ? 'Reset' : 'Lap'}
        </WebGLGlassButton>

        <div className={styles.dots} role="group" aria-label="Stopwatch face">
          <button
            type="button"
            className={styles.dotBtn}
            aria-label="Digital face"
            aria-pressed={!isAnalog}
            onClick={() =>
              dispatch({ type: 'SET_STOPWATCH_FACE', face: 'digital' })
            }
          >
            <span className={`${styles.dot} ${!isAnalog ? styles.dotActive : ''}`} />
          </button>
          <button
            type="button"
            className={styles.dotBtn}
            aria-label="Analog face"
            aria-pressed={isAnalog}
            onClick={() =>
              dispatch({ type: 'SET_STOPWATCH_FACE', face: 'analog' })
            }
          >
            <span className={`${styles.dot} ${isAnalog ? styles.dotActive : ''}`} />
          </button>
        </div>

        <WebGLGlassButton
          preset="control"
          tint={isRunning ? 'crimson' : 'emerald'}
          stateKey={isRunning ? 'stop' : 'start'}
          className={`${styles.controlBtn} ${
            isRunning ? styles.btnStop : styles.btnStart
          }`}
          onClick={handleToggleStartStop}
        >
          {isRunning ? 'Stop' : 'Start'}
        </WebGLGlassButton>
      </div>

      <div className={styles.lapList} aria-label="Laps">
        {showLiveLapRow ? (
          <div className={styles.lapRow} data-testid="live-lap-row">
            <span>Lap {stopwatch.laps.length + 1}</span>
            <span>{formatStopwatchTime(displayLapMs)}</span>
          </div>
        ) : null}

        {completedDescending.map((lap) => {
          const isFastest = lap.lapNumber === extremes.fastestLapNumber;
          const isSlowest = lap.lapNumber === extremes.slowestLapNumber;
          const cls = [
            styles.lapRow,
            isFastest && styles.lapFastest,
            isSlowest && styles.lapSlowest,
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <div
              key={lap.lapNumber}
              className={cls}
              data-lap-status={
                isFastest ? 'fastest' : isSlowest ? 'slowest' : 'normal'
              }
            >
              <span>Lap {lap.lapNumber}</span>
              <span>{formatStopwatchTime(lap.splitMs)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
