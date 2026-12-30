import {
  formatStopwatchTime,
  getChronographAngles,
} from './stopwatchMath';
import styles from './AnalogStopwatch.module.css';

interface AnalogStopwatchProps {
  totalElapsedMs: number;
  currentLapMs: number;
  showLapHand: boolean;
}

interface TickDef {
  key: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  stroke: string;
  width: number;
}

interface NumeralDef {
  label: string;
  x: number;
  y: number;
}

const CX = 150;
const CY = 150;
const OUTER_R = 140;

const OUTER_TICKS: readonly TickDef[] = Array.from({ length: 240 }, (_, i) => {
  const angle = (i / 240) * Math.PI * 2;
  const isMajor = i % 20 === 0; // every 5s
  const isSecond = i % 4 === 0; // every 1s
  const length = isMajor ? 14 : isSecond ? 11 : 6.5;
  const rInner = OUTER_R - length;
  return {
    key: i,
    x1: CX + Math.sin(angle) * rInner,
    y1: CY - Math.cos(angle) * rInner,
    x2: CX + Math.sin(angle) * OUTER_R,
    y2: CY - Math.cos(angle) * OUTER_R,
    stroke: isMajor || isSecond ? '#FFFFFF' : 'rgba(255, 255, 255, 0.34)',
    width: isMajor ? 2.1 : isSecond ? 1.4 : 0.9,
  };
});

const OUTER_NUMERALS: readonly NumeralDef[] = [
  5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60,
].map((num) => {
  const angle = ((num % 60) / 60) * Math.PI * 2;
  const r = 109;
  return {
    label: String(num),
    x: CX + Math.sin(angle) * r,
    y: CY - Math.cos(angle) * r,
  };
});

const SUB_CX = 150;
const SUB_CY = 96;
const SUB_R = 30;

const SUB_TICKS: readonly TickDef[] = Array.from({ length: 60 }, (_, i) => {
  const angle = (i / 60) * Math.PI * 2;
  const isMajor = i % 10 === 0; // every 5 min
  const isMinute = i % 2 === 0;
  const length = isMajor ? 6 : isMinute ? 4.5 : 3;
  const rInner = SUB_R - length;
  return {
    key: i,
    x1: SUB_CX + Math.sin(angle) * rInner,
    y1: SUB_CY - Math.cos(angle) * rInner,
    x2: SUB_CX + Math.sin(angle) * SUB_R,
    y2: SUB_CY - Math.cos(angle) * SUB_R,
    stroke: isMajor ? '#FFFFFF' : isMinute ? 'rgba(255,255,255,0.62)' : 'rgba(255,255,255,0.28)',
    width: isMajor ? 1.3 : 0.9,
  };
});

export function AnalogStopwatch({
  totalElapsedMs,
  currentLapMs,
  showLapHand,
}: AnalogStopwatchProps) {
  const { secondDeg, lapDeg, minuteSubDialDeg } = getChronographAngles(
    totalElapsedMs,
    currentLapMs,
  );

  return (
    <svg
      className={styles.dial}
      viewBox="0 0 300 300"
      role="img"
      aria-label={`Analog stopwatch ${formatStopwatchTime(totalElapsedMs)}`}
    >
      {/* Outer dial ticks */}
      {OUTER_TICKS.map((t) => (
        <line
          key={t.key}
          x1={t.x1}
          y1={t.y1}
          x2={t.x2}
          y2={t.y2}
          stroke={t.stroke}
          strokeWidth={t.width}
          strokeLinecap="butt"
        />
      ))}

      {/* Outer dial numerals */}
      {OUTER_NUMERALS.map((n) => (
        <text
          key={n.label}
          x={n.x}
          y={n.y}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="21"
          fontWeight="400"
          fill="#FFFFFF"
        >
          {n.label}
        </text>
      ))}

      {/* Inner 30-minute sub-dial */}
      {SUB_TICKS.map((t) => (
        <line
          key={`sub-${t.key}`}
          x1={t.x1}
          y1={t.y1}
          x2={t.x2}
          y2={t.y2}
          stroke={t.stroke}
          strokeWidth={t.width}
        />
      ))}
      <text
        x={SUB_CX}
        y={SUB_CY - 16}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="10"
        fontWeight="500"
        fill="#FFFFFF"
      >
        30
      </text>
      <text
        x={SUB_CX + 14.5}
        y={SUB_CY + 8.5}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="10"
        fontWeight="500"
        fill="#FFFFFF"
      >
        10
      </text>
      <text
        x={SUB_CX - 14.5}
        y={SUB_CY + 8.5}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="10"
        fontWeight="500"
        fill="#FFFFFF"
      >
        20
      </text>

      {/* Sub-dial orange minute hand */}
      <g transform={`rotate(${minuteSubDialDeg} ${SUB_CX} ${SUB_CY})`}>
        <line
          x1={SUB_CX}
          y1={SUB_CY}
          x2={SUB_CX}
          y2={SUB_CY - 28}
          stroke="#FF9F0A"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>
      <circle cx={SUB_CX} cy={SUB_CY} r="3" fill="#FF9F0A" />

      {/* Compact digital readout below hub */}
      <text
        x={CX}
        y={204}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="20"
        fill="#FFFFFF"
        className={styles.readout}
      >
        {formatStopwatchTime(totalElapsedMs)}
      </text>

      {/* Secondary blue current-lap hand (visible after Lap 1) */}
      {showLapHand ? (
        <g transform={`rotate(${lapDeg} ${CX} ${CY})`}>
          <line
            x1={CX}
            y1={CY + 24}
            x2={CX}
            y2={12}
            stroke="#0A84FF"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </g>
      ) : null}

      {/* Primary orange sweep second hand */}
      <g transform={`rotate(${secondDeg} ${CX} ${CY})`}>
        <line
          x1={CX}
          y1={CY + 24}
          x2={CX}
          y2={12}
          stroke="#FF9F0A"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </g>

      {/* Main hub ring */}
      <circle cx={CX} cy={CY} r="4.8" fill="#000000" stroke="#FF9F0A" strokeWidth="2.2" />
    </svg>
  );
}
