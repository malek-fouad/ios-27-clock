import { useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { getElementRenderScale } from './scaleUtils';
import styles from './LiquidSwitch.module.css';

interface LiquidSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
  disabled?: boolean;
}

const MAX_TRAVEL = 21; // 64 - 2*2 - 39
const DRAG_THRESHOLD_PX = 3;
const MORPH_DURATION_MS = 220;

export function LiquidSwitch({
  checked,
  onChange,
  ariaLabel,
  disabled = false,
}: LiquidSwitchProps) {
  const [isPressed, setIsPressed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isMorphing, setIsMorphing] = useState(false);
  const [dragOffset, setDragOffset] = useState<number | null>(null);

  const startXRef = useRef(0);
  const scaleRef = useRef(1);
  const baseOffsetRef = useRef(0);
  const didDragRef = useRef(false);
  const suppressNextClickRef = useRef(false);
  const pressedRef = useRef(false);
  const morphTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  useEffect(() => {
    return () => {
      if (morphTimerRef.current !== undefined) {
        globalThis.clearTimeout(morphTimerRef.current);
      }
    };
  }, []);

  const triggerMorph = () => {
    setIsMorphing(true);
    if (morphTimerRef.current !== undefined) {
      globalThis.clearTimeout(morphTimerRef.current);
    }
    morphTimerRef.current = globalThis.setTimeout(() => {
      setIsMorphing(false);
      morphTimerRef.current = undefined;
    }, MORPH_DURATION_MS);
  };

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (disabled || event.button !== 0) return;
    pressedRef.current = true;
    didDragRef.current = false;
    startXRef.current = event.clientX;
    scaleRef.current = getElementRenderScale(event.currentTarget);
    baseOffsetRef.current = checked ? MAX_TRAVEL : 0;
    setIsPressed(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (!pressedRef.current) return;
    event.stopPropagation();
    const dx = (event.clientX - startXRef.current) / scaleRef.current;
    if (!didDragRef.current && Math.abs(dx) <= DRAG_THRESHOLD_PX) return;
    didDragRef.current = true;
    setIsDragging(true);
    const clamped = Math.min(
      MAX_TRAVEL,
      Math.max(0, baseOffsetRef.current + dx),
    );
    setDragOffset(clamped);
  };

  const handlePointerUp = (event: PointerEvent<HTMLButtonElement>) => {
    if (!pressedRef.current) return;
    event.stopPropagation();
    pressedRef.current = false;
    const wasDrag = didDragRef.current;
    const finalOffset = dragOffset ?? baseOffsetRef.current;
    didDragRef.current = false;
    setIsPressed(false);
    setIsDragging(false);
    setDragOffset(null);

    if (wasDrag) {
      suppressNextClickRef.current = true;
      const nextChecked = finalOffset >= MAX_TRAVEL / 2;
      if (nextChecked !== checked) {
        triggerMorph();
        onChange(nextChecked);
      }
    }
  };

  const handlePointerCancel = (event: PointerEvent<HTMLButtonElement>) => {
    if (!pressedRef.current) return;
    event.stopPropagation();
    pressedRef.current = false;
    didDragRef.current = false;
    setIsPressed(false);
    setIsDragging(false);
    setDragOffset(null);
  };

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    if (disabled) return;
    triggerMorph();
    onChange(!checked);
  };

  const currentOffset = dragOffset ?? (checked ? MAX_TRAVEL : 0);
  const visuallyChecked = isDragging ? currentOffset >= MAX_TRAVEL / 2 : checked;
  const isGlass = isPressed || isDragging || isMorphing;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      data-liquid-glass={isGlass ? 'true' : undefined}
      className={`${styles.track} ${visuallyChecked ? styles.checked : ''}`}
      onMouseDown={(event) => event.preventDefault()}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onClick={handleClick}
    >
      <span
        className={`${styles.thumbPos} ${isDragging ? styles.thumbPosDragging : ''}`}
        style={{ transform: `translateX(${currentOffset}px)` }}
        aria-hidden="true"
      >
        <span
          className={`${styles.thumb} ${isGlass ? styles.thumbGlass : ''}`}
        />
      </span>
    </button>
  );
}
