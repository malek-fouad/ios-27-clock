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
import type { AlarmItem, CustomRingtoneMeta, Weekday } from '../../types/clock';
import {
  SNOOZE_MAX_MINUTES,
  SNOOZE_MIN_MINUTES,
  formatRepeatSummary,
} from './alarmMath';
import { RepeatPickerSheet } from './RepeatPickerSheet';
import styles from './AlarmEditSheet.module.css';

interface AlarmEditSheetProps {
  open: boolean;
  editingAlarm: AlarmItem | null;
  use24Hour: boolean;
  customRingtones: readonly CustomRingtoneMeta[];
  onSave: (alarm: AlarmItem) => void;
  onDelete: (id: string) => void;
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

function createAlarmId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `alarm-${Date.now()}-${Math.round(Math.random() * 1e6)}`;
}

function to24Hour(hour12: number, period: 'AM' | 'PM'): number {
  if (period === 'AM') return hour12 === 12 ? 0 : hour12;
  return hour12 === 12 ? 12 : hour12 + 12;
}

function from24Hour(hour24: number): { hour12: number; period: 'AM' | 'PM' } {
  const period: 'AM' | 'PM' = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 || 12;
  return { hour12, period };
}

function ChevronRight() {
  return (
    <svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <path
        d="M5 2.5L9.5 7 5 11.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AlarmEditSheet({
  open,
  editingAlarm,
  use24Hour,
  customRingtones,
  onSave,
  onDelete,
  onClose,
}: AlarmEditSheetProps) {
  const [initialTime] = useState(() => {
    if (editingAlarm) {
      return { hour: editingAlarm.hour, minute: editingAlarm.minute };
    }
    const next = new Date(Date.now() + 60_000);
    return { hour: next.getHours(), minute: next.getMinutes() };
  });
  const [hour24, setHour24] = useState(initialTime.hour);
  const [minute, setMinute] = useState(initialTime.minute);
  const [repeatDays, setRepeatDays] = useState<Weekday[]>(
    () => editingAlarm?.repeatDays ?? [],
  );
  const [label, setLabel] = useState(() =>
    editingAlarm && editingAlarm.label !== 'Alarm' ? editingAlarm.label : '',
  );
  const [soundId, setSoundId] = useState(
    () => editingAlarm?.soundId ?? 'radial',
  );
  const [snoozeEnabled, setSnoozeEnabled] = useState(
    () => editingAlarm?.snoozeEnabled ?? true,
  );
  const [snoozeDurationMinutes, setSnoozeDurationMinutes] = useState(
    () => editingAlarm?.snoozeDurationMinutes ?? 9,
  );
  const [snoozeWheelOpen, setSnoozeWheelOpen] = useState(false);
  const [repeatOpen, setRepeatOpen] = useState(false);
  const [soundOpen, setSoundOpen] = useState(false);

  const { hour12, period } = from24Hour(hour24);

  const handleSave = () => {
    onSave({
      id: editingAlarm?.id ?? createAlarmId(),
      hour: hour24,
      minute,
      label: label.trim() || 'Alarm',
      repeatDays,
      soundId,
      enabled: true,
      snoozeEnabled,
      snoozeDurationMinutes,
      lastFiredMinuteKey: editingAlarm?.lastFiredMinuteKey ?? null,
    });
    onClose();
  };

  return (
    <>
      <GlassSheet
        open={open}
        onClose={onClose}
        title={editingAlarm ? 'Edit Alarm' : 'Add Alarm'}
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
            ariaLabel="Save alarm"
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
              value={hour24}
              onChange={setHour24}
              ariaLabel="Alarm hour"
              showSelectionBand={false}
            />
          ) : (
            <ScrollWheelPicker
              items={HOUR_12_OPTIONS}
              value={hour12}
              onChange={(h) => setHour24(to24Hour(h, period))}
              ariaLabel="Alarm hour"
              showSelectionBand={false}
            />
          )}
          <ScrollWheelPicker
            items={MINUTE_OPTIONS}
            value={minute}
            onChange={setMinute}
            ariaLabel="Alarm minute"
            showSelectionBand={false}
          />
          {!use24Hour ? (
            <ScrollWheelPicker
              items={PERIOD_OPTIONS}
              value={period}
              onChange={(p) => setHour24(to24Hour(hour12, p))}
              ariaLabel="AM or PM"
              showSelectionBand={false}
            />
          ) : null}
        </div>

        <div className={styles.card}>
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
              <ChevronRight />
            </span>
          </button>

          <div className={styles.row}>
            <label htmlFor="alarm-label-input" className={styles.rowLabel}>
              Label
            </label>
            <input
              id="alarm-label-input"
              type="text"
              className={styles.labelInput}
              placeholder="Alarm"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </div>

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
              <ChevronRight />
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
                    key="snooze-wheel"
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
                        ariaLabel="Snooze duration in minutes"
                      />
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </>
          ) : null}
        </div>

        {editingAlarm ? (
          <button
            type="button"
            className={styles.deleteCard}
            onClick={() => {
              onDelete(editingAlarm.id);
              onClose();
            }}
          >
            Delete Alarm
          </button>
        ) : null}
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
