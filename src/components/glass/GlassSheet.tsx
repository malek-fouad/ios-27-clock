import { useEffect, useId, useRef, useState } from 'react';
import type { PointerEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  AnimatePresence,
  motion,
  useDragControls,
  type PanInfo,
} from 'motion/react';
import {
  IOS_SPRING_NAV,
  IOS_SPRING_SHEET,
  hasPushSheetAbove,
  isTopSheet,
  pushSheetEntry,
  removeSheetEntry,
  subscribeSheetStack,
} from '../../styles/appleMotion';
import { MainLiquidGlassContext } from './MainLiquidGlassContext';
import styles from './GlassSheet.module.css';

interface GlassSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  leftAction?: ReactNode;
  rightAction?: ReactNode;
  height?: 'full' | 'auto';
  flushBody?: boolean;
  presentation?: 'sheet' | 'push';
  onEntered?: () => void;
  children: ReactNode;
}

export function GlassSheet({
  open,
  onClose,
  title,
  leftAction,
  rightAction,
  height = 'full',
  flushBody = false,
  presentation = 'sheet',
  onEntered,
  children,
}: GlassSheetProps) {
  const sheetId = useId();
  const onCloseRef = useRef(onClose);
  const dragControls = useDragControls();
  const [pushedBack, setPushedBack] = useState(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const sync = () => {
      setPushedBack(hasPushSheetAbove(sheetId));
    };
    const unsubscribe = subscribeSheetStack(sync);
    return () => {
      unsubscribe();
    };
  }, [sheetId]);

  useEffect(() => {
    if (!open) return;
    pushSheetEntry({ id: sheetId, presentation, height });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (!isTopSheet(sheetId)) return;
        event.preventDefault();
        onCloseRef.current();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      removeSheetEntry(sheetId);
    };
  }, [open, sheetId, presentation, height]);

  const isPush = presentation === 'push';

  const handleHeaderPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (isPush) return;
    const target = event.target;
    if (target instanceof Element && target.closest('button, input, a')) {
      return;
    }
    dragControls.start(event);
  };

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) => {
    if (isPush) return;
    if (info.offset.y > 110 || info.velocity.y > 500) {
      onClose();
    }
  };

  const sheetMarkup = (
    <AnimatePresence>
      {open ? (
        <motion.div
          key={sheetId}
          className={`${styles.backdrop} ${isPush ? styles.backdropPush : ''}`}
          role="presentation"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={isPush ? IOS_SPRING_NAV : IOS_SPRING_SHEET}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            className={`${styles.sheet} ${height === 'full' ? styles.full : styles.auto}`}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={isPush ? { x: '100%' } : { y: '100%' }}
            animate={
              pushedBack
                ? { y: 0, x: -24, filter: 'brightness(0.76)' }
                : isPush
                  ? { x: 0, filter: 'brightness(1)' }
                  : { y: 0, x: 0, filter: 'brightness(1)' }
            }
            exit={isPush ? { x: '100%' } : { y: '100%' }}
            transition={isPush || pushedBack ? IOS_SPRING_NAV : IOS_SPRING_SHEET}
            drag={isPush ? false : 'y'}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.72 }}
            dragMomentum={false}
            onDragEnd={handleDragEnd}
            onAnimationComplete={(def) => {
              if (
                onEntered &&
                typeof def === 'object' &&
                def !== null &&
                (('y' in def && def.y === 0) || ('x' in def && def.x === 0))
              ) {
                onEntered();
              }
            }}
          >
            <div
              className={styles.grabberWrap}
              aria-hidden="true"
              onPointerDown={handleHeaderPointerDown}
            >
              <span className={styles.grabber} />
            </div>
            <div
              className={styles.header}
              onPointerDown={handleHeaderPointerDown}
            >
              <div className={styles.left}>{leftAction}</div>
              <h2 className={styles.title}>{title}</h2>
              <div className={styles.right}>{rightAction}</div>
            </div>
            <div
              className={`${styles.body} ${flushBody ? styles.bodyFlush : ''}`}
            >
              {children}
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );

  const portalTarget =
    typeof document !== 'undefined'
      ? document.getElementById('clock-overlay-root')
      : null;

  const wrappedMarkup = (
    <MainLiquidGlassContext.Provider value={null}>
      {sheetMarkup}
    </MainLiquidGlassContext.Provider>
  );

  return portalTarget ? createPortal(wrappedMarkup, portalTarget) : wrappedMarkup;
}
