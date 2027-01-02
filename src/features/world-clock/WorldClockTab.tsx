import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { GlassPill } from '../../components/glass/GlassPill';
import { SwipeToDeleteRow } from '../../components/glass/SwipeToDeleteRow';
import { useClock } from '../../state/clockStore';
import {
  IOS_SPRING_LIST,
  IOS_SPRING_SNAPPY,
  notifyMainSceneChanged,
} from '../../styles/appleMotion';
import { ChooseCitySheet } from './ChooseCitySheet';
import { MiniAnalogClock } from './MiniAnalogClock';
import {
  formatRelativeDayAndOffset,
  formatWorldClockTime,
} from './worldClockMath';
import styles from './WorldClockTab.module.css';

interface WorldClockTabProps {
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

function AnalogIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M12 7.5V12l3 2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DigitalIcon() {
  return (
    <svg width="19" height="18" viewBox="0 0 24 20" fill="none">
      <text
        x="12"
        y="10.5"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="10.5"
        fontWeight="700"
        fill="currentColor"
      >
        12
      </text>
      <rect
        x="1.5"
        y="3"
        width="21"
        height="14"
        rx="4"
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
}

export function WorldClockTab({ onOpenSettings }: WorldClockTabProps) {
  const { state, dispatch } = useClock();
  const { worldClocks, settings } = state.persisted;
  const isAnalog = settings.worldClockViewMode === 'analog';

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [editMode, setEditMode] = useState(false);
  const [swipedRowId, setSwipedRowId] = useState<string | null>(null);
  const [citySheetOpen, setCitySheetOpen] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragDeltaY, setDragDeltaY] = useState(0);

  const dragStartYRef = useRef(0);
  const dragIndexRef = useRef<number | null>(null);
  const rowHeightRef = useRef(82);

  // Wall-clock aligned second ticker (zero drift accumulation)
  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    const tick = () => {
      const current = Date.now();
      setNowMs(current);
      const delay = 1000 - (current % 1000) + 15;
      timeoutId = globalThis.setTimeout(tick, delay);
    };

    tick();
    return () => {
      if (timeoutId !== undefined) globalThis.clearTimeout(timeoutId);
    };
  }, []);

  const handleDragPointerDown = (
    index: number,
    event: PointerEvent<HTMLButtonElement>,
  ) => {
    const rowEl = event.currentTarget.closest(`.${styles.row}`);
    rowHeightRef.current = rowEl?.getBoundingClientRect().height || 82;
    dragStartYRef.current = event.clientY;
    dragIndexRef.current = index;
    setDragIndex(index);
    setDragDeltaY(0);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleDragPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const currentIndex = dragIndexRef.current;
    if (currentIndex === null) return;

    const dy = event.clientY - dragStartYRef.current;
    const step = rowHeightRef.current;
    const moveSteps = Math.round(dy / step);

    if (moveSteps !== 0) {
      const targetIndex = Math.min(
        worldClocks.length - 1,
        Math.max(0, currentIndex + moveSteps),
      );
      if (targetIndex !== currentIndex) {
        dispatch({
          type: 'REORDER_WORLD_CLOCKS',
          fromIndex: currentIndex,
          toIndex: targetIndex,
        });
        dragIndexRef.current = targetIndex;
        setDragIndex(targetIndex);
        dragStartYRef.current += (targetIndex - currentIndex) * step;
        setDragDeltaY(event.clientY - dragStartYRef.current);
        return;
      }
    }

    setDragDeltaY(dy);
  };

  const handleDragPointerEnd = () => {
    dragIndexRef.current = null;
    setDragIndex(null);
    setDragDeltaY(0);
  };

  const handleHandleKeyDown = (
    index: number,
    event: KeyboardEvent<HTMLButtonElement>,
  ) => {
    if (event.key === 'ArrowUp' && index > 0) {
      event.preventDefault();
      dispatch({
        type: 'REORDER_WORLD_CLOCKS',
        fromIndex: index,
        toIndex: index - 1,
      });
    } else if (event.key === 'ArrowDown' && index < worldClocks.length - 1) {
      event.preventDefault();
      dispatch({
        type: 'REORDER_WORLD_CLOCKS',
        fromIndex: index,
        toIndex: index + 1,
      });
    }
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
            variant="circle"
            ariaLabel={
              isAnalog
                ? 'Switch to digital world clocks'
                : 'Switch to analog world clocks'
            }
            onClick={() =>
              dispatch({
                type: 'UPDATE_SETTINGS',
                patch: {
                  worldClockViewMode: isAnalog ? 'digital' : 'analog',
                },
              })
            }
          >
            {isAnalog ? <DigitalIcon /> : <AnalogIcon />}
          </GlassPill>
        </div>

        <div className={styles.rightCluster}>
          <GlassPill
            tint={editMode ? 'orange' : 'default'}
            ariaLabel={editMode ? 'Done editing world clocks' : 'Edit world clocks'}
            onClick={() => {
              setSwipedRowId(null);
              setEditMode((prev) => !prev);
              notifyMainSceneChanged();
            }}
          >
            {editMode ? 'Done' : 'Edit'}
          </GlassPill>
          <GlassPill
            variant="circle"
            ariaLabel="Add city"
            onClick={() => {
              setEditMode(false);
              setSwipedRowId(null);
              setCitySheetOpen(true);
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
        </div>
      </header>

      <main className={styles.scrollArea} data-glass-scroll="true">
        <div data-glass-scroll-content="true">
          <h1 className={styles.title}>World Clock</h1>

          {worldClocks.length === 0 ? (
            <div className={styles.emptyState}>
              <p className={styles.emptyTitle}>No World Clocks</p>
              <p>Tap + to add a city and track its local time.</p>
            </div>
          ) : (
            <div className={styles.list}>
              <AnimatePresence
                initial={false}
                onExitComplete={notifyMainSceneChanged}
              >
                {worldClocks.map((entry, index) => {
                  const offsetLabel = formatRelativeDayAndOffset(
                    nowMs,
                    entry.timeZone,
                  );
                  const { digits, period } = formatWorldClockTime(
                    nowMs,
                    entry.timeZone,
                    settings.use24Hour,
                  );
                  const isDragging = dragIndex === index;

                  return (
                    <motion.div
                      key={entry.id}
                      layout={!isDragging}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={IOS_SPRING_LIST}
                      style={{ overflow: isDragging ? 'visible' : 'hidden' }}
                      onLayoutAnimationComplete={notifyMainSceneChanged}
                    >
                      <SwipeToDeleteRow
                        id={entry.id}
                        isOpen={swipedRowId === entry.id}
                        onOpenChange={setSwipedRowId}
                        disabled={editMode}
                        deleteLabel={`Delete ${entry.city}`}
                        onDelete={() =>
                          dispatch({
                            type: 'DELETE_WORLD_CLOCK',
                            id: entry.id,
                          })
                        }
                      >
                        <div
                          className={`${styles.row} ${isDragging ? styles.rowDragging : ''}`}
                          style={
                            isDragging
                              ? {
                                  transform: `translateY(${dragDeltaY}px)`,
                                  transition: 'none',
                                }
                              : undefined
                          }
                        >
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
                                  aria-label={`Delete ${entry.city}`}
                                  onClick={() =>
                                    dispatch({
                                      type: 'DELETE_WORLD_CLOCK',
                                      id: entry.id,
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

                          <div className={styles.cityMeta}>
                            <span className={styles.offset}>{offsetLabel}</span>
                            <span className={styles.cityName}>{entry.city}</span>
                          </div>

                          <AnimatePresence mode="popLayout" initial={false}>
                            {editMode ? (
                              <motion.button
                                key="handle"
                                type="button"
                                className={styles.dragHandle}
                                aria-label={`Reorder ${entry.city}`}
                                initial={{ opacity: 0, x: 8 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: 8 }}
                                transition={IOS_SPRING_SNAPPY}
                                onPointerDown={(e) =>
                                  handleDragPointerDown(index, e)
                                }
                                onPointerMove={handleDragPointerMove}
                                onPointerUp={handleDragPointerEnd}
                                onPointerCancel={handleDragPointerEnd}
                                onKeyDown={(e) => handleHandleKeyDown(index, e)}
                              >
                                <svg
                                  width="18"
                                  height="14"
                                  viewBox="0 0 18 14"
                                  fill="none"
                                >
                                  <path
                                    d="M1 2.5h16M1 7h16M1 11.5h16"
                                    stroke="currentColor"
                                    strokeWidth="1.8"
                                    strokeLinecap="round"
                                  />
                                </svg>
                              </motion.button>
                            ) : isAnalog ? (
                              <motion.div
                                key="analog"
                                initial={{ opacity: 0, scale: 0.92 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.92 }}
                                transition={IOS_SPRING_SNAPPY}
                                style={{ flexShrink: 0 }}
                              >
                                <MiniAnalogClock
                                  nowMs={nowMs}
                                  timeZone={entry.timeZone}
                                  city={entry.city}
                                />
                              </motion.div>
                            ) : (
                              <motion.div
                                key="digital"
                                className={styles.timeReadout}
                                initial={{ opacity: 0, x: -6 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -6 }}
                                transition={IOS_SPRING_SNAPPY}
                              >
                                <span className={styles.digits}>{digits}</span>
                                {period ? (
                                  <span className={styles.period}>{period}</span>
                                ) : null}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </SwipeToDeleteRow>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </div>
      </main>

      <ChooseCitySheet
        open={citySheetOpen}
        existingClocks={worldClocks}
        onSelectCity={(entry) => dispatch({ type: 'ADD_WORLD_CLOCK', entry })}
        onClose={() => setCitySheetOpen(false)}
      />
    </div>
  );
}
