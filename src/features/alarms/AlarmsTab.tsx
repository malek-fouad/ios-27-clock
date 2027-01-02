import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GlassPill } from '../../components/glass/GlassPill';
import { LiquidSwitch } from '../../components/glass/LiquidSwitch';
import { SwipeToDeleteRow } from '../../components/glass/SwipeToDeleteRow';
import { useClock } from '../../state/clockStore';
import {
  IOS_SPRING_LIST,
  IOS_SPRING_SNAPPY,
  notifyMainSceneChanged,
} from '../../styles/appleMotion';
import type { AlarmItem } from '../../types/clock';
import { AlarmEditSheet } from './AlarmEditSheet';
import {
  SLEEP_WAKE_ALARM_ID,
  formatAlarmTime,
  formatRepeatSummary,
  formatSnoozeCountdown,
} from './alarmMath';
import { SleepScheduleSheet } from './SleepScheduleSheet';
import styles from './AlarmsTab.module.css';

interface AlarmsTabProps {
  onOpenSettings: () => void;
}

function SettingsGearIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="1.9" />
      <path
        d="M12 2.8v2.1M12 19.1v2.1M4.9 4.9l1.5 1.5M17.6 17.6l1.5 1.5M2.8 12h2.1M19.1 12h2.1M4.9 19.1l1.5-1.5M17.6 6.4l1.5-1.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

function BedIcon() {
  return (
    <svg width="20" height="16" viewBox="0 0 24 18" fill="currentColor" aria-hidden="true">
      <path d="M2 2.5a1 1 0 0 1 2 0v6.5h16.5A2.5 2.5 0 0 1 23 11.5v4a1 1 0 1 1-2 0V14H4v1.5a1 1 0 1 1-2 0v-13Zm3.5 5a2 2 0 1 1 4 0 2 2 0 0 1-4 0Zm5-1.5h7.5a3 3 0 0 1 3 3H10.5v-3Z" />
    </svg>
  );
}

export function AlarmsTab({ onOpenSettings }: AlarmsTabProps) {
  const { state, dispatch } = useClock();
  const { alarms, sleepSchedule, activeSnoozes, customRingtones, settings } =
    state.persisted;

  const [editMode, setEditMode] = useState(false);
  const [swipedRowId, setSwipedRowId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editSessionKey, setEditSessionKey] = useState(0);
  const [editingAlarm, setEditingAlarm] = useState<AlarmItem | null>(null);
  const [sleepSheetOpen, setSleepSheetOpen] = useState(false);
  const [sleepSessionKey, setSleepSessionKey] = useState(0);
  const [nowWallMs, setNowWallMs] = useState(() => Date.now());

  // 1Hz tick strictly while an active snooze countdown pill is displayed
  useEffect(() => {
    if (activeSnoozes.length === 0) return;
    const immediateId = globalThis.setTimeout(() => {
      setNowWallMs(Date.now());
    }, 0);
    const intervalId = globalThis.setInterval(() => {
      setNowWallMs(Date.now());
    }, 1000);
    return () => {
      globalThis.clearTimeout(immediateId);
      globalThis.clearInterval(intervalId);
    };
  }, [activeSnoozes]);

  const sleepSnooze = activeSnoozes.find(
    (s) => s.alarmId === SLEEP_WAKE_ALARM_ID,
  );
  const sleepTime = formatAlarmTime(
    sleepSchedule.wakeHour,
    sleepSchedule.wakeMinute,
    settings.use24Hour,
  );

  const openAddSheet = () => {
    setEditMode(false);
    setSwipedRowId(null);
    setEditingAlarm(null);
    setEditSessionKey((k) => k + 1);
    setSheetOpen(true);
  };

  const openEditSheet = (alarm: AlarmItem) => {
    setSwipedRowId(null);
    setEditingAlarm(alarm);
    setEditSessionKey((k) => k + 1);
    setSheetOpen(true);
  };

  const openSleepSheet = () => {
    setSwipedRowId(null);
    setSleepSessionKey((k) => k + 1);
    setSleepSheetOpen(true);
  };

  return (
    <div className={styles.wrapper}>
      <header className={styles.floatingHeader}>
        <div className={styles.leftCluster}>
          <GlassPill
            variant="circle"
            className={styles.settingsGear}
            ariaLabel="Open settings"
            onClick={onOpenSettings}
          >
            <SettingsGearIcon />
          </GlassPill>
          <GlassPill
            tint="orange"
            ariaLabel={editMode ? 'Done editing alarms' : 'Edit alarms'}
            onClick={() => {
              setSwipedRowId(null);
              setEditMode((prev) => !prev);
              notifyMainSceneChanged();
            }}
          >
            {editMode ? 'Done' : 'Edit'}
          </GlassPill>
        </div>

        <div className={styles.rightCluster}>
          <GlassPill
            variant="circle"
            tint="orange"
            ariaLabel="Add alarm"
            onClick={openAddSheet}
          >
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
              <path
                d="M10 4v12M4 10h12"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
            </svg>
          </GlassPill>
        </div>
      </header>

      <main className={styles.scrollArea} data-glass-scroll="true">
        <div data-glass-scroll-content="true">
          <h1 className={styles.title}>Alarms</h1>

          <section aria-label="Sleep Wake Up">
            <div className={styles.sectionHeader}>
              <BedIcon />
              <span>Sleep | Wake Up</span>
            </div>
            <div className={styles.sleepRow}>
              <div className={styles.alarmMain}>
                {sleepSchedule.enabled ? (
                  <>
                    <div className={styles.timeRow}>
                      <span className={styles.digits}>{sleepTime.digits}</span>
                      {sleepTime.period ? (
                        <span className={styles.period}>{sleepTime.period}</span>
                      ) : null}
                    </div>
                    <div className={styles.metaRow}>
                      <span className={`${styles.metaText} ${styles.metaMuted}`}>
                        {formatRepeatSummary(sleepSchedule.repeatDays)}
                      </span>
                      {sleepSnooze ? (
                        <span className={styles.snoozePill}>
                          Snoozed{' '}
                          {formatSnoozeCountdown(
                            Math.min(
                              sleepSnooze.durationMinutes * 60_000,
                              sleepSnooze.targetWallMs - nowWallMs,
                            ),
                          )}
                        </span>
                      ) : null}
                    </div>
                  </>
                ) : (
                  <span className={styles.noAlarm}>No Alarm</span>
                )}
              </div>
              <GlassPill
                variant="pill"
                tint="orange"
                layer="content"
                className={styles.changePill}
                onClick={openSleepSheet}
              >
                {sleepSchedule.enabled ? 'CHANGE' : 'SET UP'}
              </GlassPill>
            </div>
          </section>

          <section aria-label="Other alarms">
            <h2 className={styles.otherHeader}>Other</h2>

            {alarms.length === 0 ? (
              <div className={styles.emptyState}>
                No alarms yet. Tap + to create one.
              </div>
            ) : (
              <AnimatePresence
                initial={false}
                onExitComplete={notifyMainSceneChanged}
              >
                {alarms.map((alarm) => {
                  const formatted = formatAlarmTime(
                    alarm.hour,
                    alarm.minute,
                    settings.use24Hour,
                  );
                  const repeatLabel = formatRepeatSummary(alarm.repeatDays);
                  const subtitle =
                    alarm.repeatDays.length > 0
                      ? `${alarm.label} · ${repeatLabel}`
                      : alarm.label;
                  const snooze = activeSnoozes.find(
                    (s) => s.alarmId === alarm.id,
                  );

                  return (
                    <motion.div
                      key={alarm.id}
                      layout
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={IOS_SPRING_LIST}
                      style={{ overflow: 'hidden' }}
                      onLayoutAnimationComplete={notifyMainSceneChanged}
                    >
                      <SwipeToDeleteRow
                        id={alarm.id}
                        isOpen={swipedRowId === alarm.id}
                        onOpenChange={setSwipedRowId}
                        disabled={editMode}
                        deleteLabel={`Delete ${alarm.label} ${formatted.full}`}
                        onDelete={() =>
                          dispatch({ type: 'DELETE_ALARM', id: alarm.id })
                        }
                      >
                        <div className={styles.alarmRow}>
                          <AnimatePresence
                            initial={false}
                            onExitComplete={notifyMainSceneChanged}
                          >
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
                                  aria-label={`Delete ${alarm.label} ${formatted.full}`}
                                  onClick={() =>
                                    dispatch({
                                      type: 'DELETE_ALARM',
                                      id: alarm.id,
                                    })
                                  }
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

                          <button
                            type="button"
                            className={styles.alarmMain}
                            onClick={() => openEditSheet(alarm)}
                          >
                            <div className={styles.timeRow}>
                              <span
                                className={`${styles.digits} ${
                                  !alarm.enabled ? styles.dimmedStrong : ''
                                }`}
                              >
                                {formatted.digits}
                              </span>
                              {formatted.period ? (
                                <span
                                  className={`${styles.period} ${
                                    !alarm.enabled ? styles.dimmedStrong : ''
                                  }`}
                                >
                                  {formatted.period}
                                </span>
                              ) : null}
                            </div>
                            <div className={styles.metaRow}>
                              <span
                                className={`${styles.metaText} ${
                                  !alarm.enabled ? styles.dimmed : ''
                                }`}
                              >
                                {subtitle}
                              </span>
                              {snooze ? (
                                <span className={styles.snoozePill}>
                                  Snoozed{' '}
                                  {formatSnoozeCountdown(
                                    Math.min(
                                      snooze.durationMinutes * 60_000,
                                      snooze.targetWallMs - nowWallMs,
                                    ),
                                  )}
                                </span>
                              ) : null}
                            </div>
                          </button>

                          <AnimatePresence mode="popLayout" initial={false}>
                            {editMode ? (
                              <motion.span
                                key="chev"
                                className={styles.chevron}
                                aria-hidden="true"
                                initial={{ opacity: 0, x: 6 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: 6 }}
                                transition={IOS_SPRING_SNAPPY}
                              >
                                <svg
                                  width="12"
                                  height="12"
                                  viewBox="0 0 14 14"
                                  fill="none"
                                >
                                  <path
                                    d="M5 2.5L9.5 7 5 11.5"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                              </motion.span>
                            ) : (
                              <motion.div
                                key="switch"
                                initial={{ opacity: 0, scale: 0.92 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.92 }}
                                transition={IOS_SPRING_SNAPPY}
                                style={{ flexShrink: 0 }}
                              >
                                <LiquidSwitch
                                  checked={alarm.enabled}
                                  ariaLabel={`${alarm.label} at ${formatted.full}`}
                                  onChange={(enabled) =>
                                    dispatch({
                                      type: 'TOGGLE_ALARM',
                                      id: alarm.id,
                                      enabled,
                                    })
                                  }
                                />
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </SwipeToDeleteRow>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            )}
          </section>
        </div>
      </main>

      <AlarmEditSheet
        key={`alarm-edit-${editSessionKey}`}
        open={sheetOpen}
        editingAlarm={editingAlarm}
        use24Hour={settings.use24Hour}
        customRingtones={customRingtones}
        onSave={(alarm) => {
          if (editingAlarm) {
            dispatch({ type: 'UPDATE_ALARM', alarm });
          } else {
            dispatch({ type: 'ADD_ALARM', alarm });
          }
        }}
        onDelete={(id) => dispatch({ type: 'DELETE_ALARM', id })}
        onClose={() => setSheetOpen(false)}
      />

      <SleepScheduleSheet
        key={`sleep-edit-${sleepSessionKey}`}
        open={sleepSheetOpen}
        schedule={sleepSchedule}
        use24Hour={settings.use24Hour}
        customRingtones={customRingtones}
        onSave={(patch) => dispatch({ type: 'UPDATE_SLEEP_SCHEDULE', patch })}
        onClose={() => setSleepSheetOpen(false)}
      />
    </div>
  );
}
