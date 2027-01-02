import { useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { getElementRenderScale } from './scaleUtils';
import styles from './LiquidSlider.module.css';

interface LiquidSliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (next: number) => void;
  ariaLabel: string;
  disabled?: boolean;
  accent?: 'orange' | 'white';
}

const THUMB_WIDTH = 38;
const THUMB_HALF = THUMB_WIDTH / 2;

function snapAndClamp(
  raw: number,
  min: number,
  max: number,
  step: number,
): number {
  const clamped = Math.min(max, Math.max(min, raw));
  const steps = Math.round((clamped - min) / step);
  const precision = step < 1 ? String(step).split('.')[1]?.length ?? 2 : 0;
  const snapped = Number((min + steps * step).toFixed(precision));
  return Math.min(max, Math.max(min, snapped));
}

export function LiquidSlider({
  value,
  min,
  max,
  step = 0.01,
  onChange,
  ariaLabel,
  disabled = false,
  accent = 'orange',
}: LiquidSliderProps) {
  const [isPressed, setIsPressed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const pressedRef = useRef(false);

  const range = Math.max(0.0001, max - min);
  const ratio = Math.min(1, Math.max(0, (value - min) / range));

  const updateFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const scale = getElementRenderScale(el);
    const localX = (clientX - rect.left) / scale;
    const usable = Math.max(1, el.offsetWidth - THUMB_WIDTH);
    const localRatio = Math.min(
      1,
      Math.max(0, (localX - THUMB_HALF) / usable),
    );
    const next = snapAndClamp(min + localRatio * range, min, max, step);
    if (next !== value) {
      onChange(next);
    }
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || event.button !== 0) return;
    event.stopPropagation();
    pressedRef.current = true;
    setIsPressed(true);
    setIsDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
    updateFromClientX(event.clientX);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!pressedRef.current || disabled) return;
    event.stopPropagation();
    updateFromClientX(event.clientX);
  };

  const handlePointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    if (!pressedRef.current) return;
    event.stopPropagation();
    pressedRef.current = false;
    setIsPressed(false);
    setIsDragging(false);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const bigStep = step * 10;
    let next: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      next = snapAndClamp(value + step, min, max, step);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      next = snapAndClamp(value - step, min, max, step);
    } else if (event.key === 'PageUp') {
      next = snapAndClamp(value + bigStep, min, max, step);
    } else if (event.key === 'PageDown') {
      next = snapAndClamp(value - bigStep, min, max, step);
    } else if (event.key === 'Home') {
      next = min;
    } else if (event.key === 'End') {
      next = max;
    }
    if (next !== null) {
      event.preventDefault();
      if (next !== value) onChange(next);
    }
  };

  const isGlass = isPressed || isDragging;

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={ariaLabel}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-disabled={disabled || undefined}
      data-liquid-glass={isGlass ? 'true' : undefined}
      className={`${styles.slider} ${disabled ? styles.disabled : ''}`}
      onMouseDown={(event) => event.preventDefault()}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onKeyDown={handleKeyDown}
    >
      <div className={styles.track} aria-hidden="true">
        <div
          className={`${styles.fill} ${accent === 'white' ? styles.fillWhite : ''}`}
          style={{ width: `calc(${THUMB_HALF}px + ${ratio} * (100% - ${THUMB_WIDTH}px))` }}
        />
      </div>
      <span
        className={`${styles.thumbPos} ${isDragging ? styles.thumbPosDragging : ''}`}
        style={{ left: `calc(${ratio} * (100% - ${THUMB_WIDTH}px))` }}
        aria-hidden="true"
      >
        <span
          className={`${styles.thumb} ${isGlass ? styles.thumbGlass : ''}`}
        />
      </span>
    </div>
  );
}
