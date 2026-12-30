import { getAnalogHandAngles } from './worldClockMath';
import styles from './MiniAnalogClock.module.css';

interface MiniAnalogClockProps {
  nowMs: number;
  timeZone: string;
  city: string;
}

const TICK_INDICES = Array.from({ length: 12 }, (_, i) => i);

export function MiniAnalogClock({
  nowMs,
  timeZone,
  city,
}: MiniAnalogClockProps) {
  const { hourDeg, minuteDeg, secondDeg, isDaytime } = getAnalogHandAngles(
    nowMs,
    timeZone,
  );

  const faceFill = isDaytime ? '#FFFFFF' : '#2C2C2E';
  const ink = isDaytime ? '#000000' : '#FFFFFF';
  const tickColor = isDaytime ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.48)';

  return (
    <svg
      className={styles.clock}
      viewBox="0 0 60 60"
      role="img"
      aria-label={`${city} analog clock (${isDaytime ? 'daytime' : 'nighttime'})`}
    >
      <circle cx="30" cy="30" r="28" fill={faceFill} />
      {TICK_INDICES.map((i) => {
        const angle = (i * 30 * Math.PI) / 180;
        const x1 = 30 + Math.sin(angle) * 23;
        const y1 = 30 - Math.cos(angle) * 23;
        const x2 = 30 + Math.sin(angle) * 26;
        const y2 = 30 - Math.cos(angle) * 26;
        return (
          <line
            key={i}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={tickColor}
            strokeWidth={i % 3 === 0 ? 1.4 : 1}
            strokeLinecap="round"
          />
        );
      })}
      <text
        x="30"
        y="14"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="7.5"
        fontWeight="600"
        fill={ink}
      >
        12
      </text>
      <text
        x="46"
        y="30"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="7.5"
        fontWeight="600"
        fill={ink}
      >
        3
      </text>
      <text
        x="30"
        y="46.5"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="7.5"
        fontWeight="600"
        fill={ink}
      >
        6
      </text>
      <text
        x="14"
        y="30"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="7.5"
        fontWeight="600"
        fill={ink}
      >
        9
      </text>

      {/* Hour hand */}
      <g transform={`rotate(${hourDeg} 30 30)`}>
        <line
          x1="30"
          y1="30"
          x2="30"
          y2="17"
          stroke={ink}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </g>

      {/* Minute hand */}
      <g transform={`rotate(${minuteDeg} 30 30)`}>
        <line
          x1="30"
          y1="30"
          x2="30"
          y2="10"
          stroke={ink}
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </g>

      {/* Second hand */}
      <g transform={`rotate(${secondDeg} 30 30)`}>
        <line
          x1="30"
          y1="35"
          x2="30"
          y2="8"
          stroke="#FF9F0A"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
      </g>

      <circle cx="30" cy="30" r="2.2" fill="#FF9F0A" />
      <circle cx="30" cy="30" r="0.9" fill={faceFill} />
    </svg>
  );
}
