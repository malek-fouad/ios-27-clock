import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import glass from '../../styles/glass.module.css';
import { getElementRenderScale } from './scaleUtils';
import { computeDarkGlassConfig, useLiquidGlass } from './useLiquidGlass';
import styles from './SlideToStop.module.css';

interface SlideToStopProps {
  onStop: () => void;
  preferSingleTap?: boolean;
  label?: string;
  enableWebGL?: boolean;
  glassOpacity?: number;
}

const KNOB_SIZE = 64;
const KNOB_INSET = 6;
const COMPLETE_THRESHOLD = 0.82;

export function SlideToStop({
  onStop,
  preferSingleTap = false,
  label = 'slide to stop',
  enableWebGL = false,
  glassOpacity = 0.42,
}: SlideToStopProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const trackGlassRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLButtonElement | null>(null);
  const singleTapRootRef = useRef<HTMLDivElement | null>(null);
  const singleTapBtnRef = useRef<HTMLButtonElement | null>(null);

  const draggingRef = useRef(false);
  const startClientXRef = useRef(0);
  const startOffsetRef = useRef(0);
  const scaleRef = useRef(1);
  const offsetXRef = useRef(0);
  const maxOffsetRef = useRef(1);
  const windowListenersRef = useRef<{
    move: (e: PointerEvent) => void;
    up: () => void;
  } | null>(null);
  const [offsetX, setOffsetX] = useState(0);
  const [maxOffset, setMaxOffset] = useState(200);
  const [isDragging, setIsDragging] = useState(false);

  const slideGlassRefs = useMemo(() => [trackGlassRef, knobRef], []);
  const singleGlassRefs = useMemo(() => [singleTapBtnRef], []);

  const trackConfig = useMemo(
    () =>
      JSON.stringify(
        computeDarkGlassConfig(glassOpacity, {
          bevelMode: 0,
          cornerRadius: 38,
          zRadius: 18,
          refraction: 0.42,
          chromAberration: 0.03,
          edgeHighlight: 0.04,
          specular: 0,
          fresnel: 0.72,
          shadowOpacity: 0.35,
          shadowSpread: 10,
          tintStrength: 0.03,
        }),
      ),
    [glassOpacity],
  );

  const knobConfig = useMemo(
    () =>
      JSON.stringify(
        computeDarkGlassConfig(glassOpacity, {
          bevelMode: 0,
          cornerRadius: 32,
          zRadius: 24,
          refraction: 0.85,
          chromAberration: 0.07,
          edgeHighlight: 0.05,
          specular: 0,
          fresnel: 0.85,
          shadowOpacity: 0.4,
          shadowSpread: 12,
          button: true,
        }),
      ),
    [glassOpacity],
  );

  const singleConfig = useMemo(
    () =>
      JSON.stringify(
        computeDarkGlassConfig(glassOpacity, {
          bevelMode: 0,
          cornerRadius: 32,
          zRadius: 22,
          refraction: 0.72,
          chromAberration: 0.05,
          edgeHighlight: 0.04,
          specular: 0,
          fresnel: 0.72,
          shadowOpacity: 0.35,
          shadowSpread: 12,
          button: true,
        }),
      ),
    [glassOpacity],
  );

  const slideGlass = useLiquidGlass({
    enabled: enableWebGL && !preferSingleTap,
    rootRef: trackRef,
    glassRefs: slideGlassRefs,
    resetKey: preferSingleTap ? 'single' : 'slide',
  });

  const singleGlass = useLiquidGlass({
    enabled: enableWebGL && preferSingleTap,
    rootRef: singleTapRootRef,
    glassRefs: singleGlassRefs,
    resetKey: preferSingleTap ? 'single' : 'slide',
  });

  useEffect(() => {
    if (slideGlass.isActive) {
      slideGlass.markChanged();
    }
    if (singleGlass.isActive) {
      singleGlass.markChanged();
    }
  }, [glassOpacity, slideGlass, singleGlass]);

  useEffect(() => {
    return () => {
      if (windowListenersRef.current) {
        window.removeEventListener('pointermove', windowListenersRef.current.move);
        window.removeEventListener('pointerup', windowListenersRef.current.up);
        window.removeEventListener('pointercancel', windowListenersRef.current.up);
        windowListenersRef.current = null;
      }
    };
  }, []);

  if (preferSingleTap) {
    if (!enableWebGL) {
      return (
        <button
          type="button"
          className={`${styles.singleTap} ${glass.interactive}`}
          onClick={onStop}
        >
          Stop
        </button>
      );
    }

    return (
      <div ref={singleTapRootRef} className={styles.singleTapRoot}>
        <div className={styles.singleTapBackdrop} aria-hidden="true" />
        <button
          ref={singleTapBtnRef}
          type="button"
          data-webgl-glass={singleGlass.isActive ? 'true' : undefined}
          data-config={singleConfig}
          className={`${styles.singleTap} ${glass.interactive}`}
          onClick={onStop}
        >
          <span className={styles.singleTapLabel}>Stop</span>
        </button>
      </div>
    );
  }

  const measureMaxOffset = () => {
    const width = trackRef.current?.clientWidth ?? 300;
    return Math.max(1, width - KNOB_SIZE - KNOB_INSET * 2);
  };

  const detachWindowListeners = () => {
    if (windowListenersRef.current) {
      window.removeEventListener('pointermove', windowListenersRef.current.move);
      window.removeEventListener('pointerup', windowListenersRef.current.up);
      window.removeEventListener('pointercancel', windowListenersRef.current.up);
      windowListenersRef.current = null;
    }
  };

  const applyDragClientX = (clientX: number) => {
    const raw =
      startOffsetRef.current + (clientX - startClientXRef.current) / scaleRef.current;
    const clamped = Math.min(maxOffsetRef.current, Math.max(0, raw));
    offsetXRef.current = clamped;
    setOffsetX(clamped);
    if (slideGlass.isActive) {
      slideGlass.markChanged();
    }
  };

  const finishDrag = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    detachWindowListeners();
    setIsDragging(false);
    const ratio = offsetXRef.current / maxOffsetRef.current;
    offsetXRef.current = 0;
    setOffsetX(0);
    if (slideGlass.isActive) {
      slideGlass.markChanged();
    }
    if (ratio >= COMPLETE_THRESHOLD) {
      onStop();
    }
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    draggingRef.current = true;
    setIsDragging(true);
    startClientXRef.current = event.clientX;
    startOffsetRef.current = offsetXRef.current;
    scaleRef.current = getElementRenderScale(trackRef.current);
    const measured = measureMaxOffset();
    maxOffsetRef.current = measured;
    setMaxOffset(measured);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Fallback window listeners handle synthetic or non-capturable pointers
    }
    detachWindowListeners();
    const move = (e: PointerEvent) => {
      if (!draggingRef.current) return;
      applyDragClientX(e.clientX);
    };
    const up = () => {
      finishDrag();
    };
    windowListenersRef.current = { move, up };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current) return;
    applyDragClientX(event.clientX);
  };

  const handlePointerEnd = () => {
    finishDrag();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onStop();
    }
  };

  const progress = Math.min(1, Math.max(0, offsetX / maxOffset));
  const labelOpacity =
    progress < 0.72 ? 1 - progress * 0.28 : Math.max(0, (1 - progress) * 2.8);

  return (
    <div
      ref={trackRef}
      className={`${styles.track} ${enableWebGL && slideGlass.isActive ? styles.trackWebGL : ''}`}
      style={{ '--glass-opacity': String(glassOpacity) } as React.CSSProperties}
      aria-label={label}
    >
      {enableWebGL ? (
        <>
          <div className={styles.trackBackdrop} aria-hidden="true" />
          <div
            ref={trackGlassRef}
            data-webgl-glass={slideGlass.isActive ? 'true' : undefined}
            data-config={trackConfig}
            className={styles.trackGlass}
            aria-hidden="true"
          />
        </>
      ) : null}

      <span className={styles.label} style={{ opacity: labelOpacity }}>
        {label}
      </span>

      <button
        ref={knobRef}
        type="button"
        aria-label="Slide to stop"
        data-webgl-glass={slideGlass.isActive ? 'true' : undefined}
        data-config={enableWebGL ? knobConfig : undefined}
        className={`${styles.knob} ${glass.glassKnob} ${isDragging ? styles.knobDragging : ''}`}
        style={{
          transform: `translateX(${offsetX}px)`,
          transition: isDragging
            ? 'none'
            : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        onMouseDown={(event) => event.preventDefault()}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onKeyDown={handleKeyDown}
      >
        {slideGlass.isActive ? (
          <span className={styles.knobAmberOverlay} aria-hidden="true" />
        ) : null}
        <span className={styles.stopSquare} aria-hidden="true" />
      </button>
    </div>
  );
}
