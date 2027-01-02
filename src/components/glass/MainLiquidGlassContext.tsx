import { createContext, useContext, useEffect, useMemo } from 'react';
import type { RefObject } from 'react';
import type { GlassConfig } from '@ybouane/liquidglass';
import { computeDarkGlassConfig } from './useLiquidGlass';

export type GlassButtonPreset = 'pill' | 'circle' | 'control';
export type GlassButtonTint = 'neutral' | 'emerald' | 'crimson' | 'amber';
export type GlassLayer = 'content' | 'overlay';

export interface MainLiquidGlassContextValue {
  isActive: boolean;
  glassOpacity: number;
  registerGlass: (el: HTMLElement) => () => void;
  markChanged: (el?: HTMLElement | null) => void;
  isInsideMain: (el: HTMLElement) => boolean;
}

export const MainLiquidGlassContext =
  createContext<MainLiquidGlassContextValue | null>(null);

const PRESET_OVERRIDES: Record<GlassButtonPreset, Partial<GlassConfig>> = {
  pill: {
    bevelMode: 0,
    cornerRadius: 19,
    zRadius: 12,
    refraction: 0.76,
    chromAberration: 0.05,
    edgeHighlight: 0.04,
    specular: 0,
    fresnel: 0.72,
    shadowOpacity: 0.34,
    shadowSpread: 10,
    button: true,
  },
  circle: {
    bevelMode: 0,
    cornerRadius: 22,
    zRadius: 12,
    refraction: 0.78,
    chromAberration: 0.05,
    edgeHighlight: 0.04,
    specular: 0,
    fresnel: 0.72,
    shadowOpacity: 0.36,
    shadowSpread: 10,
    button: true,
  },
  control: {
    bevelMode: 0,
    cornerRadius: 41,
    zRadius: 18,
    refraction: 0.8,
    chromAberration: 0.06,
    edgeHighlight: 0.04,
    specular: 0,
    fresnel: 0.72,
    shadowOpacity: 0.38,
    shadowSpread: 12,
    button: true,
  },
};

export function buildWebGLButtonConfig(
  preset: GlassButtonPreset,
  glassOpacity: number,
  overrides?: Partial<GlassConfig>,
): string {
  return JSON.stringify(
    computeDarkGlassConfig(glassOpacity, {
      ...PRESET_OVERRIDES[preset],
      ...overrides,
    }),
  );
}

export function useMainLiquidGlass(): MainLiquidGlassContextValue | null {
  return useContext(MainLiquidGlassContext);
}

export function useRegisterWebGLGlass(
  ref: RefObject<HTMLElement | null>,
  options: {
    preset: GlassButtonPreset;
    enabled?: boolean;
    layer?: GlassLayer;
    stateKey?: string | boolean;
  },
): { webglActive: boolean; configJson: string } {
  const { preset, enabled = true, layer, stateKey } = options;
  const ctx = useContext(MainLiquidGlassContext);
  const glassOpacity = ctx?.glassOpacity ?? 0.42;

  const configJson = useMemo(
    () => buildWebGLButtonConfig(preset, glassOpacity),
    [preset, glassOpacity],
  );

  const webglActive = Boolean(enabled && ctx?.isActive);

  useEffect(() => {
    if (!enabled || !ctx?.isActive) return;
    const el = ref.current;
    if (!el || !ctx.isInsideMain(el)) return;
    return ctx.registerGlass(el);
  }, [enabled, ctx, ref]);

  useEffect(() => {
    if (!enabled || !ctx?.isActive) return;
    const el = ref.current;
    if (!el) return;
    ctx.markChanged(el);
  }, [enabled, ctx, configJson, layer, stateKey, ref]);

  return { webglActive, configJson };
}
