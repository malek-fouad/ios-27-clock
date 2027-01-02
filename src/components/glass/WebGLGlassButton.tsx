import { useRef } from 'react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import glass from '../../styles/glass.module.css';
import {
  useRegisterWebGLGlass,
  type GlassButtonTint,
  type GlassLayer,
} from './MainLiquidGlassContext';
import { glassSheenHandlers } from './scaleUtils';

interface WebGLGlassButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  preset: 'circle' | 'control';
  tint: GlassButtonTint;
  layer?: GlassLayer;
  stateKey?: string | boolean;
  children: ReactNode;
}

const TINT_CLASS: Record<GlassButtonTint, string> = {
  neutral: glass.glassNeutral,
  emerald: glass.glassEmerald,
  crimson: glass.glassCrimson,
  amber: glass.glassAmber,
};

export function WebGLGlassButton({
  preset,
  tint,
  layer = 'content',
  stateKey,
  className = '',
  type = 'button',
  onPointerMove,
  onPointerLeave,
  children,
  ...rest
}: WebGLGlassButtonProps) {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const { webglActive, configJson } = useRegisterWebGLGlass(btnRef, {
    preset,
    layer,
    stateKey: stateKey ?? tint,
  });

  const classes = [
    preset === 'control' ? glass.glassControl : glass.glassCircle,
    TINT_CLASS[tint],
    glass.interactive,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      ref={btnRef}
      type={type}
      className={classes}
      data-webgl-glass={webglActive ? 'true' : undefined}
      data-config={webglActive ? configJson : undefined}
      data-glass-tint={webglActive ? tint : undefined}
      data-glass-layer={webglActive ? layer : undefined}
      onPointerMove={(e) => {
        glassSheenHandlers.onPointerMove(e);
        onPointerMove?.(e);
      }}
      onPointerLeave={(e) => {
        glassSheenHandlers.onPointerLeave(e);
        onPointerLeave?.(e);
      }}
      {...rest}
    >
      {webglActive && layer === 'content' ? (
        <span
          className={glass.webglBase}
          data-glass-base={tint}
          aria-hidden="true"
        />
      ) : null}
      <span className={glass.webglContent}>{children}</span>
    </button>
  );
}
