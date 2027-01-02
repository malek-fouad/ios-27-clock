import { motion } from 'motion/react';
import styles from './StatusBarIcons.module.css';

const BATTERY_SPRING = {
  type: 'spring' as const,
  visualDuration: 0.32,
  bounce: 0,
};

export function StatusBarCellular() {
  return (
    <svg
      className={styles.cellular}
      width="18"
      height="11.5"
      viewBox="0 0 18 12"
      fill="currentColor"
      aria-hidden="true"
    >
      <rect x="0.3" y="7.3" width="3" height="4.2" rx="1" />
      <rect x="5.0" y="5.3" width="3" height="6.2" rx="1" />
      <rect x="9.7" y="2.9" width="3" height="8.6" rx="1" />
      <rect x="14.4" y="0.5" width="3" height="11.0" rx="1" />
    </svg>
  );
}

export function StatusBarWifi() {
  return (
    <svg
      className={styles.wifi}
      width="16.5"
      height="11.8"
      viewBox="0 0 17 12"
      fill="currentColor"
      stroke="none"
      aria-hidden="true"
    >
      {/* Top solid band (r_in=8.2, r_out=10.1 centered at 8.5, 11.4) */}
      <path d="M 1.36 4.26 A 10.1 10.1 0 0 1 15.64 4.26 L 14.30 5.60 A 8.2 8.2 0 0 0 2.70 5.60 Z" />
      {/* Middle solid band (r_in=4.4, r_out=6.3 centered at 8.5, 11.4) */}
      <path d="M 4.05 6.95 A 6.3 6.3 0 0 1 12.95 6.95 L 11.61 8.29 A 4.4 4.4 0 0 0 5.39 8.29 Z" />
      {/* Bottom filled rounded wedge dot (r=2.75 centered at 8.5, 11.4) */}
      <path d="M 6.56 9.46 A 2.75 2.75 0 0 1 10.44 9.46 L 8.88 11.02 Q 8.5 11.42 8.12 11.02 Z" />
    </svg>
  );
}

interface StatusBarBatteryProps {
  level: number;
  charging: boolean;
  showPercentage: boolean;
}

export function StatusBarBattery({
  level,
  charging,
  showPercentage,
}: StatusBarBatteryProps) {
  const clampedLevel = Math.max(1, Math.min(100, Math.round(level)));
  const isActivelyCharging = charging && clampedLevel < 100;
  const fillColor = isActivelyCharging
    ? '#30d158'
    : !charging && clampedLevel <= 10
      ? '#ff453a'
      : !charging && clampedLevel <= 20
        ? '#ffcc00'
        : '#ffffff';

  const isThreeDigit = clampedLevel >= 100;

  return (
    <div
      className={styles.batteryWrap}
      aria-label={`Battery ${clampedLevel}%${isActivelyCharging ? ', charging' : ''}`}
    >
      <motion.div
        className={styles.batteryShell}
        initial={false}
        animate={
          showPercentage
            ? {
                backgroundColor: 'rgba(255, 255, 255, 0.42)',
                boxShadow: 'inset 0 0 0 0px rgba(255, 255, 255, 0)',
              }
            : {
                backgroundColor: 'rgba(255, 255, 255, 0)',
                boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.46)',
              }
        }
        transition={BATTERY_SPRING}
      >
        <motion.div
          className={styles.batteryFill}
          initial={false}
          animate={
            showPercentage
              ? {
                  top: 0,
                  bottom: 0,
                  left: 0,
                  width: (clampedLevel / 100) * 25,
                  borderRadius: 0,
                  backgroundColor: fillColor,
                }
              : {
                  top: 2,
                  bottom: 2,
                  left: 2,
                  width: Math.max(1.5, (clampedLevel / 100) * 21),
                  borderRadius: 1.8,
                  backgroundColor: fillColor,
                }
          }
          transition={BATTERY_SPRING}
        />
        <motion.div
          className={styles.batteryPctLayer}
          initial={false}
          animate={
            showPercentage
              ? { opacity: 1, scale: 1, filter: 'blur(0px)' }
              : { opacity: 0, scale: 0.65, filter: 'blur(2px)' }
          }
          transition={BATTERY_SPRING}
          aria-hidden="true"
        >
          <svg
            className={styles.batteryPctSvg}
            viewBox="0 0 25 12.5"
            width="25"
            height="12.5"
            aria-hidden="true"
          >
            <text
              className={styles.batteryPctText}
              x={isThreeDigit ? 12.1 : 12.5}
              y={6.45}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={isThreeDigit ? 9.5 : 10.5}
              letterSpacing={isThreeDigit ? '-0.05em' : '-0.02em'}
            >
              {clampedLevel}
            </text>
          </svg>
        </motion.div>
      </motion.div>
      <span className={styles.batteryNub} aria-hidden="true" />
    </div>
  );
}
