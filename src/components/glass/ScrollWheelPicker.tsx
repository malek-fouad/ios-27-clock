import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { getElementRenderScale } from './scaleUtils';
import styles from './ScrollWheelPicker.module.css';

export interface WheelOption<T extends string | number> {
  value: T;
  label: string;
}

interface ScrollWheelPickerProps<T extends string | number> {
  items: readonly WheelOption<T>[];
  value: T;
  onChange: (next: T) => void;
  unitLabel?: string;
  unitWidth?: number;
  ariaLabel: string;
  showSelectionBand?: boolean;
}

const ROW_HEIGHT = 36;
const VISIBLE_RADIUS = 3;

export function ScrollWheelPicker<T extends string | number>({
  items,
  value,
  onChange,
  unitLabel,
  unitWidth = 46,
  ariaLabel,
  showSelectionBand = true,
}: ScrollWheelPickerProps<T>) {
  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.value === value),
  );
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const capturedRef = useRef(false);
  const startYRef = useRef(0);
  const scaleRef = useRef(1);
  const offsetRef = useRef(0);

  const commitIndex = useCallback(
    (nextIndex: number) => {
      const clamped = Math.min(items.length - 1, Math.max(0, nextIndex));
      const next = items[clamped];
      if (next && next.value !== value) {
        onChange(next.value);
      }
    },
    [items, onChange, value],
  );

  const wheelStateRef = useRef({
    index: activeIndex,
    count: items.length,
    commit: commitIndex,
  });

  useEffect(() => {
    wheelStateRef.current = {
      index: activeIndex,
      count: items.length,
      commit: commitIndex,
    };
  }, [activeIndex, items.length, commitIndex]);

  // Native non-passive wheel listener attached once per mount so preventDefault()
  // stops outer scroll cleanly and rapid intra-frame wheel ticks never drop steps.
  useEffect(() => {
    const el = wheelRef.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) < 4) return;
      event.preventDefault();
      const dir = event.deltaY > 0 ? 1 : -1;
      const cur = wheelStateRef.current;
      const nextIndex = Math.min(cur.count - 1, Math.max(0, cur.index + dir));
      cur.index = nextIndex;
      cur.commit(nextIndex);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
    };
  }, []);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    capturedRef.current = false;
    startYRef.current = event.clientY;
    scaleRef.current = getElementRenderScale(event.currentTarget);
    offsetRef.current = 0;
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const dy = (event.clientY - startYRef.current) / scaleRef.current;
    if (!capturedRef.current && Math.abs(dy) > 4) {
      capturedRef.current = true;
      setIsDragging(true);
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    if (capturedRef.current) {
      offsetRef.current = dy;
      setDragOffsetPx(dy);
    }
  };

  const handlePointerEnd = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    const wasDrag = capturedRef.current;
    capturedRef.current = false;
    setIsDragging(false);
    const stepDelta = Math.round(-offsetRef.current / ROW_HEIGHT);
    offsetRef.current = 0;
    setDragOffsetPx(0);
    if (wasDrag && stepDelta !== 0) {
      commitIndex(activeIndex + stepDelta);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      commitIndex(activeIndex - 1);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      commitIndex(activeIndex + 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      commitIndex(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      commitIndex(items.length - 1);
    }
  };

  const virtualIndex = activeIndex - dragOffsetPx / ROW_HEIGHT;

  const renderedItems = items.map((item, idx) => {
    const delta = idx - virtualIndex;
    if (Math.abs(delta) > VISIBLE_RADIUS + 0.6) return null;
    const rotateX = Math.max(-68, Math.min(68, delta * -22));
    const translateY = delta * ROW_HEIGHT;
    const opacity = Math.max(0, 1 - Math.abs(delta) / (VISIBLE_RADIUS + 0.4));
    const isCenter = Math.abs(delta) < 0.5;
    return (
      <div
        key={String(item.value)}
        role="option"
        aria-selected={idx === activeIndex}
        className={`${styles.item} ${unitLabel ? styles.itemRight : ''} ${isCenter ? styles.itemActive : ''}`}
        style={{
          transform: `translateY(${translateY}px) rotateX(${rotateX}deg)`,
          opacity,
          transition: isDragging
            ? 'none'
            : 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease',
        }}
        onClick={() => commitIndex(idx)}
      >
        <span>{item.label}</span>
      </div>
    );
  });

  return (
    <div
      ref={wheelRef}
      className={styles.wheel}
      role="listbox"
      data-smooth-scroll-ignore="true"
      tabIndex={0}
      aria-label={ariaLabel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onKeyDown={handleKeyDown}
    >
      <div className={styles.viewport}>
        {showSelectionBand ? (
          <div className={styles.selectionBand} aria-hidden="true" />
        ) : null}
        {unitLabel ? (
          <div className={styles.pairedLayout}>
            <div className={styles.drumColumn}>{renderedItems}</div>
            <span
              className={styles.staticUnit}
              style={{ width: `${unitWidth}px` }}
              aria-hidden="true"
            >
              {unitLabel}
            </span>
          </div>
        ) : (
          renderedItems
        )}
      </div>
    </div>
  );
}
