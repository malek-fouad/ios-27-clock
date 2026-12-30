import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { audioEngine } from '../../audio/audioEngine';
import { useClock } from '../../state/clockStore';
import { IOS_SPRING_OVERLAY } from '../../styles/appleMotion';
import { SlideToStop } from '../glass/SlideToStop';
import styles from './RingingOverlay.module.css';

function createRepeatTimerId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `timer-${Date.now()}-${Math.round(Math.random() * 1e6)}`;
}

export function RingingOverlay() {
  const { state, dispatch } = useClock();
  const { settings } = state.persisted;
  const { ringingQueue } = state.runtime;
  const activeAlert = ringingQueue[0] ?? null;

  const [autoplayBlocked, setAutoplayBlocked] = useState(() =>
    audioEngine.isAutoplayBlocked(),
  );

  useEffect(() => {
    return audioEngine.subscribeAutoplayBlocked(setAutoplayBlocked);
  }, []);

  const handleStop = () => {
    audioEngine.stopRinging();
    dispatch({ type: 'STOP_ACTIVE_ALARM' });
  };

  const handleSnoozeAlarm = () => {
    audioEngine.stopRinging();
    dispatch({ type: 'SNOOZE_ACTIVE_ALARM', nowWallMs: Date.now() });
  };

  const handleRepeatTimer = () => {
    if (!activeAlert) return;
    audioEngine.stopRinging();
    const durationMs = activeAlert.repeatDurationMs ?? 60_000;
    const exactLabel =
      activeAlert.repeatLabel !== undefined
        ? activeAlert.repeatLabel
        : activeAlert.label === 'Timer'
          ? ''
          : activeAlert.label;
    dispatch({ type: 'CANCEL_TIMER', id: activeAlert.sourceId });
    dispatch({
      type: 'START_TIMER',
      id: createRepeatTimerId(),
      label: exactLabel,
      durationMs,
      soundId: activeAlert.soundId,
      nowPerf: performance.now(),
      nowWall: Date.now(),
    });
  };

  return (
    <AnimatePresence>
      {activeAlert ? (
        <motion.div
          key={activeAlert.id}
          className={styles.overlay}
          role="dialog"
          aria-modal="true"
          aria-label={`${activeAlert.label} ringing`}
          initial={{ opacity: 0, scale: 1.04 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={IOS_SPRING_OVERLAY}
        >
          <div className={styles.topBlock}>
            <div className={styles.labelRow}>
              {activeAlert.kind === 'timer' ? (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M12 3.8A8.2 8.2 0 1 1 6.2 6.2"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M12 3.8v3.1M12 12.2L8.4 8.6"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M5.2 4.6L2.8 7M18.8 4.6L21.2 7"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <circle cx="12" cy="13" r="7.4" fill="currentColor" />
                  <path
                    d="M12 8.8v4.3l2.9 1.7"
                    stroke="#111113"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              )}
              <span>{activeAlert.label}</span>
            </div>

            <h2 className={styles.bigTime}>
              {activeAlert.kind === 'timer'
                ? '00:00'
                : (activeAlert.scheduledTimeText ?? '00:00')}
            </h2>

            {activeAlert.silentCompletion ? (
              <p className={styles.silentNote}>Playback Stopped</p>
            ) : null}

            {ringingQueue.length > 1 ? (
              <span className={styles.queueBadge}>
                1 of {ringingQueue.length} alerts
              </span>
            ) : null}
          </div>

          <div className={styles.bottomBlock}>
            {autoplayBlocked && !activeAlert.silentCompletion ? (
              <button
                type="button"
                className={styles.unmutePill}
                onClick={() => void audioEngine.unlockAndResume()}
              >
                Tap to Unmute / Sound Alarm
              </button>
            ) : null}

            {activeAlert.kind === 'timer' ? (
              <button
                type="button"
                className={styles.primaryOrangePill}
                onClick={handleRepeatTimer}
              >
                Repeat
              </button>
            ) : activeAlert.snoozeEnabled ? (
              <button
                type="button"
                className={styles.primaryOrangePill}
                onClick={handleSnoozeAlarm}
              >
                Snooze
              </button>
            ) : null}

            <SlideToStop
              preferSingleTap={settings.preferSingleTapStop}
              onStop={handleStop}
              enableWebGL
              glassOpacity={settings.glassOpacity}
            />
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
