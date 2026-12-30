import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { getRingtoneDisplayName } from '../../audio/ringtoneCatalog';
import {
  ScrollWheelPicker,
  type WheelOption,
} from '../../components/glass/ScrollWheelPicker';
import { SwipeToDeleteRow } from '../../components/glass/SwipeToDeleteRow';
import { SoundPickerSheet } from '../../components/sound/SoundPickerSheet';
import {
  IOS_SPRING_LIST,
  IOS_SPRING_SNAPPY,
  notifyMainSceneChanged,
} from '../../styles/appleMotion';
import glass from '../../styles/glass.module.css';
import type { CustomRingtoneMeta, RecentTimer } from '../../types/clock';
import { formatRecentDuration } from './timerMath';
import styles from './TimerSetupView.module.css';

interface TimerSetupViewProps {
  hasActiveTimers: boolean;
  editMode: boolean;
  recentTimers: readonly RecentTimer[];
  customRingtones: readonly CustomRingtoneMeta[];
  onStartTimer: (payload: {
    durationMs: number;
    label: string;
    soundId: string;
  }) => void;
  onCancelSetup: () => void;
  onDeleteRecent: (id: string) => void;
}

const HOUR_OPTIONS: readonly WheelOption<number>[] = Array.from(
  { length: 24 },
  (_, i) => ({ value: i, label: String(i) }),
);
const MINUTE_OPTIONS: readonly WheelOption<number>[] = Array.from(
  { length: 60 },
  (_, i) => ({ value: i, label: String(i) }),
);
const SECOND_OPTIONS: readonly WheelOption<number>[] = Array.from(
  { length: 60 },
  (_, i) => ({ value: i, label: String(i) }),
);

export function TimerSetupView({
  hasActiveTimers,
  editMode,
  recentTimers,
  customRingtones,
  onStartTimer,
  onCancelSetup,
  onDeleteRecent,
}: TimerSetupViewProps) {
  const [hours, setHours] = useState(0);
  const [minutes, setMinutes] = useState(3);
  const [seconds, setSeconds] = useState(0);
  const [label, setLabel] = useState('');
  const [soundId, setSoundId] = useState('radial');
  const [soundPickerOpen, setSoundPickerOpen] = useState(false);
  const [swipedRowId, setSwipedRowId] = useState<string | null>(null);

  const totalDurationMs = useMemo(
    () => (hours * 3600 + minutes * 60 + seconds) * 1000,
    [hours, minutes, seconds],
  );

  const soundName = getRingtoneDisplayName(soundId, customRingtones);

  const handleStart = () => {
    if (totalDurationMs <= 0) return;
    onStartTimer({
      durationMs: totalDurationMs,
      label,
      soundId,
    });
  };

  return (
    <div className={styles.container}>
      <div className={styles.wheelWrap}>
        <div className={styles.unifiedBand} aria-hidden="true" />
        <ScrollWheelPicker
          items={HOUR_OPTIONS}
          value={hours}
          onChange={setHours}
          unitLabel={hours === 1 ? 'hour' : 'hours'}
          ariaLabel="Hours"
          showSelectionBand={false}
        />
        <ScrollWheelPicker
          items={MINUTE_OPTIONS}
          value={minutes}
          onChange={setMinutes}
          unitLabel="min"
          ariaLabel="Minutes"
          showSelectionBand={false}
        />
        <ScrollWheelPicker
          items={SECOND_OPTIONS}
          value={seconds}
          onChange={setSeconds}
          unitLabel="sec"
          ariaLabel="Seconds"
          showSelectionBand={false}
        />
      </div>

      <div className={styles.controls}>
        <button
          type="button"
          className={`${styles.circleBtn} ${glass.glassControl} ${glass.interactive} ${styles.btnCancel}`}
          disabled={!hasActiveTimers}
          aria-label="Cancel timer setup"
          onClick={onCancelSetup}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path
              d="M6 6l12 12M18 6L6 18"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
          </svg>
        </button>

        <button
          type="button"
          className={`${styles.circleBtn} ${glass.glassControl} ${glass.interactive} ${styles.btnStart}`}
          disabled={totalDurationMs <= 0}
          aria-label="Start timer"
          onClick={handleStart}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
            <path d="M7.5 4.8L19.2 12L7.5 19.2V4.8Z" />
          </svg>
        </button>
      </div>

      <div className={styles.card}>
        <div className={styles.row}>
          <label htmlFor="timer-label-input" className={styles.rowLabel}>
            Label
          </label>
          <input
            id="timer-label-input"
            type="text"
            className={styles.labelInput}
            placeholder="Timer"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
        </div>
        <button
          type="button"
          className={`${styles.row} ${styles.rowBtn}`}
          onClick={() => setSoundPickerOpen(true)}
        >
          <span className={styles.rowLabel}>When Timer Ends</span>
          <span className={styles.soundValue}>
            <span className={styles.soundText}>{soundName}</span>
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
      </div>

      {recentTimers.length > 0 ? (
        <section className={styles.recentsSection} aria-label="Recents">
          <h2 className={styles.recentsHeading}>Recents</h2>
          <div className={styles.recentsList}>
            <AnimatePresence
              initial={false}
              onExitComplete={notifyMainSceneChanged}
            >
              {recentTimers.map((recent) => (
                <motion.div
                  key={recent.id}
                  layout
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={IOS_SPRING_LIST}
                  style={{ overflow: 'hidden' }}
                  onLayoutAnimationComplete={notifyMainSceneChanged}
                >
                  <SwipeToDeleteRow
                    id={recent.id}
                    isOpen={swipedRowId === recent.id}
                    onOpenChange={setSwipedRowId}
                    disabled={editMode}
                    deleteLabel={`Delete recent timer ${formatRecentDuration(recent.durationMs)}`}
                    onDelete={() => onDeleteRecent(recent.id)}
                  >
                    <div className={styles.recentRow}>
                      <AnimatePresence initial={false}>
                        {editMode ? (
                          <motion.div
                            key="del"
                            initial={{
                              width: 0,
                              opacity: 0,
                              x: -12,
                              marginRight: -12,
                            }}
                            animate={{
                              width: 24,
                              opacity: 1,
                              x: 0,
                              marginRight: 0,
                            }}
                            exit={{
                              width: 0,
                              opacity: 0,
                              x: -12,
                              marginRight: -12,
                            }}
                            transition={IOS_SPRING_SNAPPY}
                            style={{
                              flexShrink: 0,
                              overflow: 'hidden',
                              display: 'flex',
                            }}
                          >
                            <button
                              type="button"
                              className={styles.deleteBtn}
                              aria-label={`Delete recent timer ${formatRecentDuration(recent.durationMs)}`}
                              onClick={() => onDeleteRecent(recent.id)}
                            >
                              <svg
                                width="12"
                                height="12"
                                viewBox="0 0 12 12"
                                fill="none"
                              >
                                <path
                                  d="M2.2 6h7.6"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                />
                              </svg>
                            </button>
                          </motion.div>
                        ) : null}
                      </AnimatePresence>

                      <div className={styles.recentMeta}>
                        <span className={styles.recentDuration}>
                          {formatRecentDuration(recent.durationMs)}
                        </span>
                        <span className={styles.recentLabel}>
                          {recent.label || 'Timer'}
                        </span>
                      </div>

                      <AnimatePresence mode="popLayout" initial={false}>
                        {!editMode ? (
                          <motion.button
                            key="play"
                            type="button"
                            className={`${styles.recentPlayBtn} ${glass.interactive}`}
                            aria-label={`Start ${formatRecentDuration(recent.durationMs)} timer`}
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.9 }}
                            transition={IOS_SPRING_SNAPPY}
                            onClick={() =>
                              onStartTimer({
                                durationMs: recent.durationMs,
                                label: recent.label,
                                soundId: recent.soundId,
                              })
                            }
                          >
                            <svg
                              width="16"
                              height="16"
                              viewBox="0 0 24 24"
                              fill="currentColor"
                            >
                              <path d="M7.5 4.8L19.2 12L7.5 19.2V4.8Z" />
                            </svg>
                          </motion.button>
                        ) : null}
                      </AnimatePresence>
                    </div>
                  </SwipeToDeleteRow>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </section>
      ) : null}

      <SoundPickerSheet
        open={soundPickerOpen}
        mode="timer"
        presentation="sheet"
        selectedSoundId={soundId}
        onSelect={setSoundId}
        onClose={() => setSoundPickerOpen(false)}
      />
    </div>
  );
}
