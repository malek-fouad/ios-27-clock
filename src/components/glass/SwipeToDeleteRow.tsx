import { useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { motion, useDragControls, type PanInfo } from 'motion/react';
import { IOS_SPRING_SNAPPY } from '../../styles/appleMotion';
import styles from './SwipeToDeleteRow.module.css';

interface SwipeToDeleteRowProps {
  id: string;
  isOpen: boolean;
  onOpenChange: (id: string | null) => void;
  onDelete: () => void;
  disabled?: boolean;
  deleteLabel?: string;
  children: ReactNode;
}

const ACTION_WIDTH = 84;
const OPEN_OFFSET_THRESHOLD = -44;
const OPEN_VELOCITY_THRESHOLD = -300;
const FULL_SWIPE_OFFSET = -170;
const FULL_SWIPE_FAST_OFFSET = -80;
const FULL_SWIPE_VELOCITY = -600;
const CLICK_SUPPRESS_PX = 6;

export function SwipeToDeleteRow({
  id,
  isOpen,
  onOpenChange,
  onDelete,
  disabled = false,
  deleteLabel = 'Delete',
  children,
}: SwipeToDeleteRowProps) {
  const dragControls = useDragControls();
  const [dragWide, setDragWide] = useState(false);
  const [isRevealed, setIsRevealed] = useState(false);
  const isDraggingRef = useRef(false);
  const didSwipeRef = useRef(false);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled || event.button !== 0) return;
    didSwipeRef.current = false;
    // Never start row swipe-to-delete when interacting with a nested LiquidSwitch
    const target = event.target;
    if (target instanceof Element && target.closest('[role="switch"]')) {
      return;
    }
    dragControls.start(event);
  };

  const handleDragStart = () => {
    isDraggingRef.current = true;
  };

  const handleDrag = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) => {
    if (Math.abs(info.offset.x) > CLICK_SUPPRESS_PX) {
      didSwipeRef.current = true;
    }
    if (info.offset.x < -1 || isOpen) {
      if (!isRevealed) setIsRevealed(true);
    }
    const base = isOpen ? -ACTION_WIDTH : 0;
    const totalX = base + info.offset.x;
    const shouldBeWide = totalX <= FULL_SWIPE_OFFSET;
    if (shouldBeWide !== dragWide) {
      setDragWide(shouldBeWide);
    }
  };

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) => {
    isDraggingRef.current = false;
    setDragWide(false);
    const base = isOpen ? -ACTION_WIDTH : 0;
    const totalX = base + info.offset.x;

    if (
      totalX <= FULL_SWIPE_OFFSET ||
      (info.velocity.x <= FULL_SWIPE_VELOCITY && totalX <= FULL_SWIPE_FAST_OFFSET)
    ) {
      setIsRevealed(false);
      onOpenChange(null);
      onDelete();
      return;
    }

    if (totalX <= OPEN_OFFSET_THRESHOLD || info.velocity.x <= OPEN_VELOCITY_THRESHOLD) {
      setIsRevealed(true);
      onOpenChange(id);
    } else if (isOpen) {
      onOpenChange(null);
    }
  };

  const handleClickCapture = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (didSwipeRef.current) {
      didSwipeRef.current = false;
      event.stopPropagation();
      event.preventDefault();
      return;
    }
    if (isOpen && !disabled) {
      event.stopPropagation();
      event.preventDefault();
      onOpenChange(null);
    }
  };

  const showDeleteLayer = !disabled && (isOpen || isRevealed);

  return (
    <div className={styles.rowOuter}>
      {showDeleteLayer ? (
        <button
          type="button"
          className={`${styles.deleteAction} ${dragWide ? styles.deleteActionWide : ''}`}
          aria-label={deleteLabel}
          tabIndex={isOpen ? 0 : -1}
          onClick={() => {
            setIsRevealed(false);
            onOpenChange(null);
            onDelete();
          }}
        >
          Delete
        </button>
      ) : null}

      <motion.div
        className={styles.foreground}
        drag={disabled ? false : 'x'}
        dragControls={dragControls}
        dragListener={false}
        dragDirectionLock
        dragConstraints={{ left: -240, right: 0 }}
        dragElastic={0.12}
        dragMomentum={false}
        animate={{ x: !disabled && isOpen ? -ACTION_WIDTH : 0 }}
        transition={IOS_SPRING_SNAPPY}
        onPointerDown={handlePointerDown}
        onDragStart={handleDragStart}
        onDrag={handleDrag}
        onDragEnd={handleDragEnd}
        onAnimationComplete={() => {
          if (!isOpen && !isDraggingRef.current) {
            setIsRevealed(false);
          }
        }}
        onClickCapture={handleClickCapture}
      >
        {children}
      </motion.div>
    </div>
  );
}
