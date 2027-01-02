import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GlassPill } from '../../components/glass/GlassPill';
import { SwipeToDeleteRow } from '../../components/glass/SwipeToDeleteRow';
import { useClock } from '../../state/clockStore';
import {
  IOS_SPRING_LIST,
  IOS_SPRING_SNAPPY,
  notifyMainSceneChanged,
} from '../../styles/appleMotion';
import { WebGLGlassButton } from '../../components/glass/WebGLGlassButton';
import { ActiveTimerExpanded, ActiveTimerRow } from './ActiveTimerView';
import { TimerSetupView } from './TimerSetupView';
import { formatRecentDuration, getTimerRemainingMs } from './timerMath';
import styles from './TimersTab.module.css';

interface TimersTabProps {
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

function createTimerId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `timer-${Date.now()}-${Math.round(Math.random() * 1e6)}`;
}

export function TimersTab({ onOpenSettings }: TimersTabProps) {
  const { state, dispatch } = useClock();
  const { timers, recentTimers, customRingtones, settings } = state.persisted;

  const activeTimers = timers.filter((t) => t.status !== 'completed');
  const hasRunning = activeTimers.some((t) => t.status === 'running');

  const [viewMode, setViewMode] = useState<'setup' | 'list' | 'expanded'>(() =>
    activeTimers.length > 0 ? 'list' : 'setup',
  );
  const [expandedTimerId, setExpandedTimerId] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [swipedRowId, setSwipedRowId] = useState<string | null>(null);

  const [clockSample, setClockSample] = useState<{ perf: number; wall: number }>(
    () => ({
      perf: typeof performance !== 'undefined' ? performance.now() : 0,
      wall: Date.now(),
    }),
  );

  // RAF loop runs only while at least one timer is actively counting down.
  useEffect(() => {
    if (!hasRunning) return;
    let rafId = 0;

    const loop = () => {
      setClockSample({
        perf: performance.now(),
        wall: Date.now(),
      });
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [hasRunning]);

  // Keep wall-clock reference fresh while paused timers exist so dimmed bell end-times stay current.
  useEffect(() => {
    if (hasRunning || activeTimers.length === 0) return;
    const intervalId = globalThis.setInterval(() => {
      setClockSample({
        perf: performance.now(),
        wall: Date.now(),
      });
    }, 15_000);
    return () => {
      globalThis.clearInterval(intervalId);
    };
  }, [hasRunning, activeTimers.length]);

  const handleStartTimer = (payload: {
    durationMs: number;
    label: string;
    soundId: string;
  }) => {
    const id = createTimerId();
    const nowPerf = performance.now();
    const nowWall = Date.now();
    setClockSample({ perf: nowPerf, wall: nowWall });
    dispatch({
      type: 'START_TIMER',
      id,
      label: payload.label,
      durationMs: payload.durationMs,
      soundId: payload.soundId,
      nowPerf,
      nowWall,
    });
    setExpandedTimerId(id);
    setViewMode('expanded');
    setEditMode(false);
    setSwipedRowId(null);
  };

  const expandedTimer =
    viewMode === 'expanded'
      ? activeTimers.find((t) => t.id === expandedTimerId) ?? null
      : null;

  const showSetup = viewMode === 'setup' || activeTimers.length === 0;
  const canEdit = showSetup
    ? recentTimers.length > 0
    : activeTimers.length > 0 || recentTimers.length > 0;

  return (
    <AnimatePresence
      mode="wait"
      initial={false}
      onExitComplete={notifyMainSceneChanged}
    >
      {expandedTimer ? (
        <motion.div
          key={`expanded-${expandedTimer.id}`}
          style={{ width: '100%', height: '100%' }}
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={IOS_SPRING_SNAPPY}
        >
          <ActiveTimerExpanded
            timer={expandedTimer}
            remainingMs={getTimerRemainingMs(
              expandedTimer,
              clockSample.perf,
              Math.max(
                clockSample.wall,
                expandedTimer.startedAtWallMs ?? 0,
                expandedTimer.createdAtWallMs,
              ),
            )}
            nowWallMs={Math.max(
              clockSample.wall,
              expandedTimer.startedAtWallMs ?? 0,
              expandedTimer.createdAtWallMs,
            )}
            use24Hour={settings.use24Hour}
            onBack={() => {
              setViewMode('list');
              setExpandedTimerId(null);
            }}
            onPause={() =>
              dispatch({
                type: 'PAUSE_TIMER',
                id: expandedTimer.id,
                nowPerf: performance.now(),
                nowWall: Date.now(),
              })
            }
            onResume={() => {
              const p = performance.now();
              const w = Date.now();
              setClockSample({ perf: p, wall: w });
              dispatch({
                type: 'RESUME_TIMER',
                id: expandedTimer.id,
                nowPerf: p,
                nowWall: w,
              });
            }}
            onCancel={() => {
              dispatch({ type: 'CANCEL_TIMER', id: expandedTimer.id });
              const remainingCount = activeTimers.length - 1;
              setExpandedTimerId(null);
              setViewMode(remainingCount > 0 ? 'list' : 'setup');
            }}
          />
        </motion.div>
      ) : (
        <motion.div
          key="timers-main"
          className={styles.wrapper}
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={IOS_SPRING_SNAPPY}
        >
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
            </div>

            <div className={styles.rightCluster}>
              {canEdit ? (
                <GlassPill
                  tint={editMode ? 'orange' : 'default'}
                  ariaLabel={editMode ? 'Done editing timers' : 'Edit timers'}
                  onClick={() => {
                    setSwipedRowId(null);
                    setEditMode((prev) => !prev);
                    notifyMainSceneChanged();
                  }}
                >
                  {editMode ? 'Done' : 'Edit'}
                </GlassPill>
              ) : null}
              {!showSetup ? (
                <GlassPill
                  variant="circle"
                  ariaLabel="Add timer"
                  onClick={() => {
                    setEditMode(false);
                    setSwipedRowId(null);
                    setViewMode('setup');
                  }}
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
              ) : null}
            </div>
          </header>

          <main className={styles.scrollArea} data-glass-scroll="true">
            <div data-glass-scroll-content="true">
              <h1 className={styles.title}>Timers</h1>

              {showSetup ? (
                <TimerSetupView
                  hasActiveTimers={activeTimers.length > 0}
                  editMode={editMode}
                  initialDurationSec={settings.lastTimerDurationSec}
                  initialSoundId={settings.lastTimerSoundId}
                  onChangeDurationSec={(lastTimerDurationSec) =>
                    dispatch({
                      type: 'UPDATE_SETTINGS',
                      patch: { lastTimerDurationSec },
                    })
                  }
                  onChangeSoundId={(lastTimerSoundId) =>
                    dispatch({
                      type: 'UPDATE_SETTINGS',
                      patch: { lastTimerSoundId },
                    })
                  }
                  recentTimers={recentTimers}
                  customRingtones={customRingtones}
                  onStartTimer={handleStartTimer}
                  onCancelSetup={() => {
                    setEditMode(false);
                    setSwipedRowId(null);
                    setViewMode('list');
                  }}
                  onDeleteRecent={(id) =>
                    dispatch({ type: 'DELETE_RECENT_TIMER', id })
                  }
                />
              ) : (
                <>
                  <div className={styles.activeList} aria-label="Active timers">
                    <AnimatePresence
                      initial={false}
                      onExitComplete={notifyMainSceneChanged}
                    >
                      {activeTimers.map((timer) => {
                        const remainingMs = getTimerRemainingMs(
                          timer,
                          clockSample.perf,
                          clockSample.wall,
                        );
                        return (
                          <motion.div
                            key={timer.id}
                            layout
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={IOS_SPRING_LIST}
                            style={{ overflow: 'hidden' }}
                            onLayoutAnimationComplete={notifyMainSceneChanged}
                          >
                            <ActiveTimerRow
                              timer={timer}
                              remainingMs={remainingMs}
                              editMode={editMode}
                              onExpand={() => {
                                setExpandedTimerId(timer.id);
                                setViewMode('expanded');
                                setEditMode(false);
                              }}
                              onPause={() =>
                                dispatch({
                                  type: 'PAUSE_TIMER',
                                  id: timer.id,
                                  nowPerf: performance.now(),
                                  nowWall: Date.now(),
                                })
                              }
                              onResume={() => {
                                const p = performance.now();
                                const w = Date.now();
                                setClockSample({ perf: p, wall: w });
                                dispatch({
                                  type: 'RESUME_TIMER',
                                  id: timer.id,
                                  nowPerf: p,
                                  nowWall: w,
                                });
                              }}
                              onCancel={() => {
                                dispatch({
                                  type: 'CANCEL_TIMER',
                                  id: timer.id,
                                });
                              }}
                            />
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </div>

                  {recentTimers.length > 0 ? (
                    <section
                      className={styles.recentsSection}
                      aria-label="Recents"
                    >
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
                                onDelete={() =>
                                  dispatch({
                                    type: 'DELETE_RECENT_TIMER',
                                    id: recent.id,
                                  })
                                }
                              >
                                <div className={styles.recentRow}>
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
                                          aria-label={`Delete recent timer ${formatRecentDuration(recent.durationMs)}`}
                                          onClick={() =>
                                            dispatch({
                                              type: 'DELETE_RECENT_TIMER',
                                              id: recent.id,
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

                                  <div className={styles.recentMeta}>
                                    <span className={styles.recentDuration}>
                                      {formatRecentDuration(recent.durationMs)}
                                    </span>
                                    <span className={styles.recentLabel}>
                                      {recent.label || 'Timer'}
                                    </span>
                                  </div>

                                  <AnimatePresence
                                    mode="popLayout"
                                    initial={false}
                                  >
                                    {!editMode ? (
                                      <motion.div
                                        key="play"
                                        initial={{ opacity: 0, scale: 0.9 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        exit={{ opacity: 0, scale: 0.9 }}
                                        transition={IOS_SPRING_SNAPPY}
                                        style={{ flexShrink: 0 }}
                                      >
                                        <WebGLGlassButton
                                          preset="circle"
                                          tint="emerald"
                                          className={styles.recentPlayBtn}
                                          aria-label={`Start ${formatRecentDuration(recent.durationMs)} timer`}
                                          onClick={() =>
                                            handleStartTimer({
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
                                        </WebGLGlassButton>
                                      </motion.div>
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
                </>
              )}
            </div>
          </main>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
