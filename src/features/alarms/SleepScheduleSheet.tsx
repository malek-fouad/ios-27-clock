import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { getRingtoneDisplayName } from '../../audio/ringtoneCatalog';
import { GlassPill } from '../../components/glass/GlassPill';
import { GlassSheet } from '../../components/glass/GlassSheet';
import { LiquidSwitch } from '../../components/glass/LiquidSwitch';
import {
  ScrollWheelPicker,
  type WheelOption,
} from '../../components/glass/ScrollWheelPicker';
import { SoundPickerSheet } from '../../components/sound/SoundPickerSheet';
import { IOS_SPRING_SNAPPY } from '../../styles/appleMotion';
import type {
  CustomRingtoneMeta,
  SleepSchedule,
  Weekday,
} from '../../types/clock';
import {
  SNOOZE_MAX_MINUTES,
  SNOOZE_MIN_MINUTES,
  formatRepeatSummary,
} from './alarmMath';
import { RepeatPickerSheet } from './RepeatPickerSheet';
import styles from './AlarmEditSheet.module.css';

interface SleepScheduleSheetProps {
  open: boolean;
  schedule: SleepSchedule;
  use24Hour: boolean;
  customRingtones: readonly CustomRingtoneMeta[];
  onSave: (patch: Partial<SleepSchedule>) => void;
  onClose: () => void;
}

const HOUR_12_OPTIONS: readonly WheelOption<number>[] = Array.from(
  { length: 12 },
  (_, i) => ({ value: i + 1, label: String(i + 1) }),
);
const HOUR_24_OPTIONS: readonly WheelOption<number>[] = Array.from(
  { length: 24 },
  (_, i) => ({ value: i, label: String(i).padStart(2, '0') }),
);
const MINUTE_OPTIONS: readonly WheelOption<number>[] = Array.from(
  { length: 60 },
  (_, i) => ({ value: i, label: String(i).padStart(2, '0') }),
);
const PERIOD_OPTIONS: readonly WheelOption<'AM' | 'PM'>[] = [
  { value: 'AM', label: 'AM' },
  { value: 'PM', label: 'PM' },
];
const SNOOZE_DURATION_OPTIONS: readonly WheelOption<number>[] = Array.from(
  { length: SNOOZE_MAX_MINUTES - SNOOZE_MIN_MINUTES + 1 },
  (_, i) => {
    const mins = SNOOZE_MIN_MINUTES + i;
    return { value: mins, label: String(mins) };
  },
);

function to24Hour(hour12: number, period: 'AM' | 'PM'): number {
  if (period === 'AM') return hour12 === 12 ? 0 : hour12;
  return hour12 === 12 ? 12 : hour12 + 12;
}

function from24Hour(hour24: number): { hour12: number; period: 'AM' | 'PM' } {
  const period: 'AM' | 'PM' = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 || 12;
  return { hour12, period };
}

export function SleepScheduleSheet({
  open,
  schedule,
  use24Hour,
  customRingtones,
  onSave,
  onClose,
}: SleepScheduleSheetProps) {
  const [enabled, setEnabled] = useState(schedule.enabled);
  const [wakeHour, setWakeHour] = useState(schedule.wakeHour);
  const [wakeMinute, setWakeMinute] = useState(schedule.wakeMinute);
  const [repeatDays, setRepeatDays] = useState<Weekday[]>(schedule.repeatDays);
  const [soundId, setSoundId] = useState(schedule.soundId);
  const [snoozeEnabled, setSnoozeEnabled] = useState(schedule.snoozeEnabled);
  const [snoozeDurationMinutes, setSnoozeDurationMinutes] = useState(
    schedule.snoozeDurationMinutes,
  );
  const [snoozeWheelOpen, setSnoozeWheelOpen] = useState(false);
  const [repeatOpen, setRepeatOpen] = useState(false);
  const [soundOpen, setSoundOpen] = useState(false);

  const { hour12, period } = from24Hour(wakeHour);

  const handleSave = () => {
    onSave({
      enabled,
      wakeHour,
      wakeMinute,
      repeatDays,
      soundId,
      snoozeEnabled,
      snoozeDurationMinutes,
    });
    onClose();
  };

  return (
    <>
      <GlassSheet
        open={open}
        onClose={onClose}
        title="Sleep | Wake Up"
        leftAction={
          <GlassPill variant="circle" ariaLabel="Cancel" onClick={onClose}>
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
              <path
                d="M3.5 3.5l9 9M12.5 3.5l-9 9"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </GlassPill>
        }
        rightAction={
          <GlassPill
            variant="orange-circle"
            ariaLabel="Save sleep schedule"
            onClick={handleSave}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path
                d="M3.2 8.4l3.2 3.2 6.4-6.8"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </GlassPill>
        }
      >
        <div
          className={`${styles.wheelWrap} ${use24Hour ? styles.wheel2 : styles.wheel3}`}
        >
          <div className={styles.unifiedBand} aria-hidden="true" />
          {use24Hour ? (
            <ScrollWheelPicker
              items={HOUR_24_OPTIONS}
              value={wakeHour}
              onChange={setWakeHour}
              ariaLabel="Wake up hour"
              showSelectionBand={false}
            />
          ) : (
            <ScrollWheelPicker
              items={HOUR_12_OPTIONS}
              value={hour12}
              onChange={(h) => setWakeHour(to24Hour(h, period))}
              ariaLabel="Wake up hour"
              showSelectionBand={false}
            />
          )}
          <ScrollWheelPicker
            items={MINUTE_OPTIONS}
            value={wakeMinute}
            onChange={setWakeMinute}
            ariaLabel="Wake up minute"
            showSelectionBand={false}
          />
          {!use24Hour ? (
            <ScrollWheelPicker
              items={PERIOD_OPTIONS}
              value={period}
              onChange={(p) => setWakeHour(to24Hour(hour12, p))}
              ariaLabel="Wake up AM or PM"
              showSelectionBand={false}
            />
          ) : null}
        </div>

        <div className={styles.card}>
          <div className={styles.row}>
            <span className={styles.rowLabel}>Wake-Up Alarm</span>
            <LiquidSwitch
              checked={enabled}
              ariaLabel="Wake-Up Alarm"
              onChange={setEnabled}
            />
          </div>

          <button
            type="button"
            className={`${styles.row} ${styles.rowBtn}`}
            onClick={() => setRepeatOpen(true)}
          >
            <span className={styles.rowLabel}>Repeat</span>
            <span className={styles.rowValue}>
              <span className={styles.valueText}>
                {formatRepeatSummary(repeatDays)}
              </span>
              <svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                <path
                  d="M5 2.5L9.5 7 5 11.5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </button>

          <button
            type="button"
            className={`${styles.row} ${styles.rowBtn}`}
            onClick={() => setSoundOpen(true)}
          >
            <span className={styles.rowLabel}>Sound</span>
            <span className={styles.rowValue}>
              <span className={styles.valueText}>
                {getRingtoneDisplayName(soundId, customRingtones)}
              </span>
              <svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                <path
                  d="M5 2.5L9.5 7 5 11.5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </button>

          <div className={styles.row}>
            <span className={styles.rowLabel}>Snooze</span>
            <LiquidSwitch
              checked={snoozeEnabled}
              ariaLabel="Snooze"
              onChange={(next) => {
                setSnoozeEnabled(next);
                if (!next) setSnoozeWheelOpen(false);
              }}
            />
          </div>

          {snoozeEnabled ? (
            <>
              <button
                type="button"
                className={`${styles.row} ${styles.rowBtn}`}
                aria-expanded={snoozeWheelOpen}
                onClick={() => setSnoozeWheelOpen((prev) => !prev)}
              >
                <span className={styles.rowLabel}>Snooze Duration</span>
                <span className={styles.orangeValue}>
                  {snoozeDurationMinutes} min
                </span>
              </button>
              <AnimatePresence initial={false}>
                {snoozeWheelOpen ? (
                  <motion.div
                    key="sleep-snooze-wheel"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={IOS_SPRING_SNAPPY}
                    style={{ overflow: 'hidden' }}
                  >
                    <div className={styles.snoozeWheelWrap}>
                      <ScrollWheelPicker
                        items={SNOOZE_DURATION_OPTIONS}
                        value={snoozeDurationMinutes}
                        onChange={setSnoozeDurationMinutes}
                        unitLabel="min"
                        unitWidth={34}
                        ariaLabel="Sleep snooze duration in minutes"
                      />
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </>
          ) : null}
        </div>
      </GlassSheet>

      <RepeatPickerSheet
        open={open && repeatOpen}
        selectedDays={repeatDays}
        onChange={setRepeatDays}
        onClose={() => setRepeatOpen(false)}
      />

      <SoundPickerSheet
        open={open && soundOpen}
        mode="alarm"
        presentation="push"
        selectedSoundId={soundId}
        onSelect={setSoundId}
        onClose={() => setSoundOpen(false)}
      />
    </>
  );
}
