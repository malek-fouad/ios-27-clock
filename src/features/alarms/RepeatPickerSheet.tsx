import { GlassPill } from '../../components/glass/GlassPill';
import { GlassSheet } from '../../components/glass/GlassSheet';
import type { Weekday } from '../../types/clock';
import { WEEKDAY_FULL, normalizeWeekdays } from './alarmMath';
import styles from './RepeatPickerSheet.module.css';

interface RepeatPickerSheetProps {
  open: boolean;
  selectedDays: readonly Weekday[];
  onChange: (nextDays: Weekday[]) => void;
  onClose: () => void;
}

const WEEKDAY_ORDER: readonly Weekday[] = [0, 1, 2, 3, 4, 5, 6];

export function RepeatPickerSheet({
  open,
  selectedDays,
  onChange,
  onClose,
}: RepeatPickerSheetProps) {
  const toggleDay = (day: Weekday) => {
    const exists = selectedDays.includes(day);
    const next = exists
      ? selectedDays.filter((d) => d !== day)
      : [...selectedDays, day];
    onChange(normalizeWeekdays(next));
  };

  return (
    <GlassSheet
      open={open}
      onClose={onClose}
      title="Repeat"
      presentation="push"
      leftAction={
        <GlassPill
          variant="pill"
          className={styles.backPill}
          ariaLabel="Back"
          onClick={onClose}
        >
          <svg width="10" height="16" viewBox="0 0 10 16" fill="none">
            <path
              d="M8.5 1.5L2 8l6.5 6.5"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>Back</span>
        </GlassPill>
      }
    >
      <div className={styles.card}>
        {WEEKDAY_ORDER.map((day) => {
          const checked = selectedDays.includes(day);
          return (
            <button
              key={day}
              type="button"
              role="checkbox"
              aria-checked={checked}
              className={styles.row}
              onClick={() => toggleDay(day)}
            >
              <span>{WEEKDAY_FULL[day]}</span>
              <span className={styles.check} aria-hidden="true">
                {checked ? (
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path
                      d="M3 8.5l3.2 3.2L13 4.8"
                      stroke="currentColor"
                      strokeWidth="2.3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
    </GlassSheet>
  );
}
