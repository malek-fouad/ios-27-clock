import { formatBellTime, formatTimerCountdown } from './timerMath';
import styles from './RadialProgressRing.module.css';

interface RadialProgressRingProps {
  durationMs: number;
  remainingMs: number;
  endWallMs: number;
  paused: boolean;
  use24Hour: boolean;
}

const SIZE = 296;
const STROKE = 8;
const RADIUS = (SIZE - STROKE) / 2 - 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function RadialProgressRing({
  durationMs,
  remainingMs,
  endWallMs,
  paused,
  use24Hour,
}: RadialProgressRingProps) {
  const safeDuration = Math.max(1, durationMs);
  const progress = Math.min(1, Math.max(0, remainingMs / safeDuration));
  const dashOffset = CIRCUMFERENCE * (1 - progress);
  const countdownText = formatTimerCountdown(remainingMs);
  const hasHours = remainingMs >= 3_600_000 || durationMs >= 3_600_000;

  return (
    <div className={styles.wrap}>
      <svg
        className={styles.svg}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        aria-hidden="true"
      >
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke="rgba(255, 255, 255, 0.12)"
          strokeWidth={STROKE}
        />
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke="#FF9F0A"
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={dashOffset}
          opacity={paused ? 0.6 : 1}
        />
      </svg>

      <div className={styles.center}>
        <span
          className={`${styles.countdown} ${
            hasHours ? styles.countdownHours : ''
          }`}
          aria-label={`Remaining ${countdownText}`}
        >
          {countdownText}
        </span>
        <span
          className={`${styles.bellRow} ${paused ? styles.bellDimmed : ''}`}
          aria-label={`Ends at ${formatBellTime(endWallMs, use24Hour)}`}
        >
          <svg width="14" height="14" viewBox="0 0 18 18" fill="currentColor">
            <path d="M9 1.6a1.1 1.1 0 0 0-1.1 1.1v.4A5 5 0 0 0 4 8v3.2L2.6 13a.8.8 0 0 0 .6 1.3h11.6a.8.8 0 0 0 .6-1.3L14 11.2V8a5 5 0 0 0-3.9-4.9v-.4A1.1 1.1 0 0 0 9 1.6Zm-1.8 13.7a1.8 1.8 0 0 0 3.6 0H7.2Z" />
          </svg>
          <span>{formatBellTime(endWallMs, use24Hour)}</span>
        </span>
      </div>
    </div>
  );
}
