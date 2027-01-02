import { GlassPill } from '../../components/glass/GlassPill';
import { WebGLGlassButton } from '../../components/glass/WebGLGlassButton';
import type { TimerItem } from '../../types/clock';
import { RadialProgressRing } from './RadialProgressRing';
import { computeTimerEndWallMs, formatTimerCountdown } from './timerMath';
import styles from './ActiveTimerView.module.css';

interface ActiveTimerExpandedProps {
  timer: TimerItem;
  remainingMs: number;
  nowWallMs: number;
  use24Hour: boolean;
  onBack: () => void;
  onPause: () => void;
  onResume: () => void;
  onCancel: () => void;
}

export function ActiveTimerExpanded({
  timer,
  remainingMs,
  nowWallMs,
  use24Hour,
  onBack,
  onPause,
  onResume,
  onCancel,
}: ActiveTimerExpandedProps) {
  const isPaused = timer.status === 'paused';
  const endWallMs = computeTimerEndWallMs(remainingMs, nowWallMs);

  return (
    <div className={styles.expanded}>
      <div className={styles.expandedHeader}>
        <GlassPill variant="circle" ariaLabel="Back to timers" onClick={onBack}>
          <svg width="10" height="16" viewBox="0 0 10 16" fill="none">
            <path
              d="M8.5 1.5L2 8l6.5 6.5"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </GlassPill>
        <h2 className={styles.expandedLabel}>{timer.label || 'Timer'}</h2>
        <div aria-hidden="true" />
      </div>

      <div className={styles.ringWrap}>
        <RadialProgressRing
          durationMs={timer.durationMs}
          remainingMs={remainingMs}
          endWallMs={endWallMs}
          paused={isPaused}
          use24Hour={use24Hour}
        />
      </div>

      <div className={styles.expandedControls}>
        <WebGLGlassButton
          preset="control"
          tint="neutral"
          className={`${styles.circleBtn} ${styles.btnCancel}`}
          onClick={onCancel}
        >
          Cancel
        </WebGLGlassButton>

        <WebGLGlassButton
          preset="control"
          tint={isPaused ? 'emerald' : 'amber'}
          stateKey={isPaused ? 'resume' : 'pause'}
          className={`${styles.circleBtn} ${
            isPaused ? styles.btnResume : styles.btnPause
          }`}
          onClick={isPaused ? onResume : onPause}
        >
          {isPaused ? 'Resume' : 'Pause'}
        </WebGLGlassButton>
      </div>
    </div>
  );
}

interface ActiveTimerRowProps {
  timer: TimerItem;
  remainingMs: number;
  editMode: boolean;
  onExpand: () => void;
  onPause: () => void;
  onResume: () => void;
  onCancel: () => void;
}

export function ActiveTimerRow({
  timer,
  remainingMs,
  editMode,
  onExpand,
  onPause,
  onResume,
  onCancel,
}: ActiveTimerRowProps) {
  const isPaused = timer.status === 'paused';
  const progressPct = Math.min(
    100,
    Math.max(0, (remainingMs / Math.max(1, timer.durationMs)) * 100),
  );

  return (
    <div className={styles.compactRow}>
      {editMode ? (
        <button
          type="button"
          className={styles.deleteBtn}
          aria-label={`Cancel ${timer.label || 'Timer'}`}
          onClick={onCancel}
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path
              d="M2.2 6h7.6"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>
      ) : null}

      <button
        type="button"
        className={styles.compactMain}
        onClick={onExpand}
        aria-label={`Expand ${timer.label || 'Timer'}, ${formatTimerCountdown(remainingMs)} remaining`}
      >
        <div className={styles.compactTop}>
          <span
            className={`${styles.compactCountdown} ${
              isPaused ? styles.compactCountdownPaused : ''
            }`}
          >
            {formatTimerCountdown(remainingMs)}
          </span>
        </div>
        <span className={styles.compactLabel}>{timer.label || 'Timer'}</span>
        <div className={styles.progressTrack} aria-hidden="true">
          <div
            className={`${styles.progressFill} ${
              isPaused ? styles.progressFillPaused : ''
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </button>

      {!editMode ? (
        <WebGLGlassButton
          preset="circle"
          tint={isPaused ? 'emerald' : 'amber'}
          stateKey={isPaused ? 'resume' : 'pause'}
          className={`${styles.compactToggle} ${
            isPaused ? styles.toggleResume : styles.togglePause
          }`}
          aria-label={isPaused ? `Resume ${timer.label || 'Timer'}` : `Pause ${timer.label || 'Timer'}`}
          onClick={isPaused ? onResume : onPause}
        >
          {isPaused ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M7.5 4.8L19.2 12L7.5 19.2V4.8Z" />
            </svg>
          ) : (
            <svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor">
              <rect x="3" y="2.5" width="3.6" height="11" rx="1" />
              <rect x="9.4" y="2.5" width="3.6" height="11" rx="1" />
            </svg>
          )}
        </WebGLGlassButton>
      ) : null}
    </div>
  );
}
