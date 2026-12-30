import { useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import glass from '../../styles/glass.module.css';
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
  const startXRef = useRef(0);
  const maxOffsetRef = useRef(1);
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
          edgeHighlight: 0.08,
          specular: 0.12,
          fresnel: 0.85,
          shadowOpacity: 0.35,
          shadowSpread: 10,
          tintStrength: 0.03,
        }),
      ),
    [glassOpacity],
  );

  const knobConfig = useMemo(
    () =>
      JSON.stringify({
        bevelMode: 0,
        cornerRadius: 32,
        zRadius: 24,
        refraction: 0.85,
        blurAmount: 0.04,
        chromAberration: 0.07,
        edgeHighlight: 0.12,
        specular: 0.2,
        fresnel: 1.0,
        shadowOpacity: 0.4,
        shadowSpread: 12,
        brightness: -0.06,
        button: true,
      }),
    [],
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
          edgeHighlight: 0.1,
          specular: 0.16,
          fresnel: 1.0,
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
  });

  const singleGlass = useLiquidGlass({
    enabled: enableWebGL && preferSingleTap,
    rootRef: singleTapRootRef,
    glassRefs: singleGlassRefs,
  });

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

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    draggingRef.current = true;
    setIsDragging(true);
    startXRef.current = event.clientX - offsetX;
    const measured = measureMaxOffset();
    maxOffsetRef.current = measured;
    setMaxOffset(measured);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current) return;
    const raw = event.clientX - startXRef.current;
    const clamped = Math.min(maxOffsetRef.current, Math.max(0, raw));
    setOffsetX(clamped);
    if (slideGlass.isActive) {
      slideGlass.markChanged(knobRef.current);
    }
  };

  const handlePointerEnd = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setIsDragging(false);
    const ratio = offsetX / maxOffsetRef.current;
    setOffsetX(0);
    if (slideGlass.isActive) {
      slideGlass.markChanged(knobRef.current);
    }
    if (ratio >= COMPLETE_THRESHOLD) {
      onStop();
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onStop();
    }
  };

  const labelOpacity = Math.max(0, 1 - (offsetX / maxOffset) * 1.4);

  return (
    <div
      ref={trackRef}
      className={`${styles.track} ${enableWebGL && slideGlass.isActive ? styles.trackWebGL : ''}`}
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
        className={`${styles.knob} ${glass.glassKnob}`}
        style={{
          transform: `translateX(${offsetX}px)`,
          transition: isDragging
            ? 'none'
            : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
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
