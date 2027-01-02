import { useRef } from 'react';
import type { ReactNode } from 'react';
import glass from '../../styles/glass.module.css';
import {
  useRegisterWebGLGlass,
  type GlassLayer,
} from './MainLiquidGlassContext';
import { glassSheenHandlers } from './scaleUtils';
import styles from './GlassPill.module.css';

interface GlassPillProps {
  variant?: 'pill' | 'circle' | 'orange-circle';
  tint?: 'default' | 'orange';
  layer?: GlassLayer;
  ariaLabel?: string;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}

export function GlassPill({
  variant = 'pill',
  tint = 'default',
  layer = 'overlay',
  ariaLabel,
  onClick,
  disabled = false,
  className = '',
  children,
}: GlassPillProps) {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const { webglActive, configJson } = useRegisterWebGLGlass(btnRef, {
    preset: variant === 'pill' ? 'pill' : 'circle',
    enabled: variant !== 'orange-circle',
    layer,
    stateKey: `${variant}-${tint}-${layer}-${disabled}`,
  });

  const classes = [
    styles.button,
    glass.interactive,
    variant === 'pill' && `${glass.glassPillSm} ${glass.glassNeutral} ${styles.pill}`,
    variant === 'circle' && `${glass.glassCircle} ${glass.glassNeutral} ${styles.circle}`,
    variant === 'orange-circle' && `${styles.circle} ${styles.orangeSolid}`,
    tint === 'orange' && variant !== 'orange-circle' && styles.orangeText,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      ref={btnRef}
      type="button"
      className={classes}
      aria-label={ariaLabel}
      data-webgl-glass={webglActive ? 'true' : undefined}
      data-config={webglActive ? configJson : undefined}
      data-glass-tint={webglActive ? 'neutral' : undefined}
      data-glass-layer={webglActive ? layer : undefined}
      onClick={onClick}
      disabled={disabled}
      onPointerMove={glassSheenHandlers.onPointerMove}
      onPointerLeave={glassSheenHandlers.onPointerLeave}
    >
      {webglActive && layer === 'content' ? (
        <span
          className={glass.webglBase}
          data-glass-base="neutral"
          aria-hidden="true"
        />
      ) : null}
      <span className={styles.content}>{children}</span>
    </button>
  );
}
