import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import {
  LiquidGlass,
  invalidateFontEmbedCache,
} from '@ybouane/liquidglass';
import type { GlassConfig } from '@ybouane/liquidglass';

const SCROLL_CACHE_MAX_HEIGHT = 3600;
const GLASS_OPACITY_MIN = 0.15;
const GLASS_OPACITY_MAX = 0.85;

let hasInvalidatedFontCacheOnce = false;

function canUseWebGL(): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    if (!gl) return false;
    const webgl = gl as WebGLRenderingContext;
    const ext = webgl.getExtension('WEBGL_lose_context');
    ext?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function getReducedTransparency(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-transparency: reduce)').matches;
}

export function computeDarkGlassConfig(
  glassOpacity: number,
  overrides: Partial<GlassConfig> = {},
): Partial<GlassConfig> {
  const clamped = Math.min(
    GLASS_OPACITY_MAX,
    Math.max(GLASS_OPACITY_MIN, Number.isFinite(glassOpacity) ? glassOpacity : 0.42),
  );
  const t = (clamped - GLASS_OPACITY_MIN) / (GLASS_OPACITY_MAX - GLASS_OPACITY_MIN);
  // Default opacity 0.42 -> t = 0.386 -> blurAmount ~= 0.083, brightness ~= -0.14
  const blurAmount = Number((0.04 + Math.pow(t, 1.8) * 0.24).toFixed(3));
  const brightness = Number((-0.08 - t * 0.16).toFixed(3));

  return {
    blurAmount,
    brightness,
    ...overrides,
  };
}

interface ScrollSliceCache {
  fullCanvas: HTMLCanvasElement;
  contentW: number;
  contentH: number;
  paddingTop: number;
  paddingLeft: number;
  viewCanvas: HTMLCanvasElement;
}

/**
 * Lightweight 2D visible-row rasterizer for very tall virtual/scrolling lists
 * (> 3600px, e.g. Choose a City with 400+ entries) where full html-to-image
 * capture would be too heavy. Runs in <0.3ms during scroll.
 */
export function paintVisibleRowsToCanvas(
  targetEl: HTMLElement,
  scrollEl: HTMLElement,
  bgColor: string,
  dpr: number,
  existing?: HTMLCanvasElement,
): HTMLCanvasElement {
  const targetRect = targetEl.getBoundingClientRect();
  const w = Math.max(1, Math.round(targetRect.width * dpr));
  const h = Math.max(1, Math.round(targetRect.height * dpr));
  const canvas = existing ?? document.createElement('canvas');
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, targetRect.width, targetRect.height);

  const rows = scrollEl.querySelectorAll<HTMLElement>(
    'button, [data-glass-row="true"], h1, h2, h3',
  );
  const viewTop = targetRect.top;
  const viewBottom = targetRect.bottom;
  const viewLeft = targetRect.left;

  for (const row of rows) {
    const r = row.getBoundingClientRect();
    if (r.height <= 0 || r.width <= 0) continue;
    if (r.bottom < viewTop || r.top > viewBottom) continue;

    const x = r.left - viewLeft;
    const y = r.top - viewTop;
    const cs = window.getComputedStyle(row);

    const borderBottomW = parseFloat(cs.borderBottomWidth) || 0;
    if (borderBottomW > 0) {
      ctx.fillStyle = cs.borderBottomColor || 'rgba(84,84,88,0.48)';
      ctx.fillRect(x, y + r.height - borderBottomW, r.width, borderBottomW);
    }

    const bg = cs.backgroundColor;
    if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') {
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, r.width, r.height);
    }

    const text = row.textContent?.trim();
    if (text) {
      const padL = parseFloat(cs.paddingLeft) || 0;
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      ctx.fillStyle = cs.color || '#ffffff';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x + padL, y + r.height / 2, Math.max(0, r.width - padL - 8));
    }
  }

  return canvas;
}

function blitScrollSlice(
  entry: ScrollSliceCache,
  targetEl: HTMLElement,
  scrollEl: HTMLElement,
  bgColor: string,
  dpr: number,
): void {
  const targetW = Math.max(1, targetEl.offsetWidth);
  const targetH = Math.max(1, targetEl.offsetHeight);
  const pxW = Math.round(targetW * dpr);
  const pxH = Math.round(targetH * dpr);

  if (entry.viewCanvas.width !== pxW) entry.viewCanvas.width = pxW;
  if (entry.viewCanvas.height !== pxH) entry.viewCanvas.height = pxH;

  const ctx = entry.viewCanvas.getContext('2d');
  if (!ctx) return;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, pxW, pxH);

  const sy = Math.max(0, Math.round((scrollEl.scrollTop - entry.paddingTop) * dpr));
  const destOffsetY = Math.max(0, Math.round((entry.paddingTop - scrollEl.scrollTop) * dpr));
  const availSrcH = entry.fullCanvas.height - sy;
  const drawH = Math.min(availSrcH, pxH - destOffsetY);
  const dx = Math.round(entry.paddingLeft * dpr);

  if (drawH > 0 && entry.fullCanvas.width > 0) {
    ctx.drawImage(
      entry.fullCanvas,
      0,
      sy,
      entry.fullCanvas.width,
      drawH,
      dx,
      destOffsetY,
      Math.min(entry.fullCanvas.width, pxW - dx),
      drawH,
    );
  }
}

export interface UseLiquidGlassOptions {
  enabled?: boolean;
  rootRef: RefObject<HTMLElement | null>;
  glassRefs: readonly RefObject<HTMLElement | null>[];
  defaults?: Partial<GlassConfig>;
  resetKey?: string | number | boolean;
}

export interface UseLiquidGlassResult {
  isActive: boolean;
  markChanged: (element?: HTMLElement | null) => void;
  refreshContent: (targetEl: HTMLElement | null, bgColor: string) => void;
  syncScroll: (targetEl: HTMLElement | null, bgColor: string) => void;
}

export function useLiquidGlass({
  enabled = true,
  rootRef,
  glassRefs,
  defaults,
  resetKey,
}: UseLiquidGlassOptions): UseLiquidGlassResult {
  const [reducedTransparency, setReducedTransparency] = useState(
    () => getReducedTransparency(),
  );
  const [webglActive, setWebglActive] = useState(false);

  const instanceRef = useRef<LiquidGlass | null>(null);
  const scrollCachesRef = useRef<Map<HTMLElement, ScrollSliceCache>>(new Map());
  const tallCanvasesRef = useRef<Map<HTMLElement, HTMLCanvasElement>>(new Map());
  const captureTokenRef = useRef<Map<HTMLElement, number>>(new Map());
  const defaultsRef = useRef(defaults);
  const glassRefsRef = useRef(glassRefs);

  useEffect(() => {
    defaultsRef.current = defaults;
  }, [defaults]);

  useEffect(() => {
    glassRefsRef.current = glassRefs;
  }, [glassRefs]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-transparency: reduce)');
    const onChange = (event: MediaQueryListEvent) => {
      setReducedTransparency(event.matches);
    };
    mq.addEventListener?.('change', onChange);
    return () => {
      mq.removeEventListener?.('change', onChange);
    };
  }, []);

  useEffect(() => {
    if (!enabled || reducedTransparency || !canUseWebGL()) {
      return;
    }

    const root = rootRef.current;
    if (!root) {
      return;
    }

    const glassElements = glassRefsRef.current
      .map((r) => r.current)
      .filter((el): el is HTMLElement => el !== null && el.parentElement === root);

    if (glassElements.length === 0) {
      return;
    }

    const scrollCaches = scrollCachesRef.current;
    const tallCanvases = tallCanvasesRef.current;
    const captureTokens = captureTokenRef.current;

    let cancelled = false;
    let activeInstance: LiquidGlass | null = null;

    const boot = async () => {
      try {
        if (typeof document !== 'undefined' && document.fonts?.ready) {
          await document.fonts.ready;
        }
        if (cancelled) return;

        if (!hasInvalidatedFontCacheOnce) {
          hasInvalidatedFontCacheOnce = true;
          invalidateFontEmbedCache();
        }

        const inst = await LiquidGlass.init({
          root,
          glassElements,
          defaults: defaultsRef.current,
        });

        if (cancelled) {
          inst.destroy();
          return;
        }

        activeInstance = inst;
        instanceRef.current = inst;
        setWebglActive(true);
      } catch {
        if (!cancelled) {
          setWebglActive(false);
        }
      }
    };

    void boot();

    return () => {
      cancelled = true;
      setWebglActive(false);
      scrollCaches.clear();
      tallCanvases.clear();
      captureTokens.clear();
      if (activeInstance) {
        activeInstance.destroy();
        activeInstance = null;
      }
      if (instanceRef.current) {
        instanceRef.current = null;
      }
    };
  }, [enabled, reducedTransparency, rootRef, resetKey]);

  const isActive = enabled && !reducedTransparency && webglActive;

  const markChanged = useCallback((element?: HTMLElement | null) => {
    const inst = instanceRef.current;
    if (!inst) return;
    if (element) {
      inst.markChanged(element);
    } else {
      inst.markChanged();
    }
  }, []);

  const syncScroll = useCallback((targetEl: HTMLElement | null, bgColor: string) => {
    const inst = instanceRef.current;
    if (!inst || !targetEl) return;

    const scrollEl = targetEl.matches('[data-glass-scroll="true"]')
      ? targetEl
      : targetEl.querySelector<HTMLElement>('[data-glass-scroll="true"]');
    if (!scrollEl) {
      inst.markChanged(targetEl);
      return;
    }

    const dpr = window.devicePixelRatio || 1;
    const cached = scrollCachesRef.current.get(targetEl);

    if (cached) {
      blitScrollSlice(cached, targetEl, scrollEl, bgColor, dpr);
      inst.capture.cache.set(targetEl, {
        canvas: cached.viewCanvas,
        w: cached.viewCanvas.width,
        h: cached.viewCanvas.height,
      });
      inst.markChanged(targetEl);
      return;
    }

    const contentEl = scrollEl.querySelector<HTMLElement>(
      '[data-glass-scroll-content="true"]',
    );
    if (contentEl && contentEl.scrollHeight > SCROLL_CACHE_MAX_HEIGHT) {
      const existing = tallCanvasesRef.current.get(targetEl);
      const viewCanvas = paintVisibleRowsToCanvas(
        targetEl,
        scrollEl,
        bgColor,
        dpr,
        existing,
      );
      tallCanvasesRef.current.set(targetEl, viewCanvas);
      inst.capture.cache.set(targetEl, {
        canvas: viewCanvas,
        w: viewCanvas.width,
        h: viewCanvas.height,
      });
      inst.markChanged(targetEl);
    } else {
      inst.markChanged(targetEl);
    }
  }, []);

  const refreshContent = useCallback(
    (targetEl: HTMLElement | null, bgColor: string) => {
      const inst = instanceRef.current;
      if (!inst || !targetEl) return;

      const scrollEl = targetEl.matches('[data-glass-scroll="true"]')
        ? targetEl
        : targetEl.querySelector<HTMLElement>('[data-glass-scroll="true"]');
      const contentEl = scrollEl?.querySelector<HTMLElement>(
        '[data-glass-scroll-content="true"]',
      );

      if (!scrollEl || !contentEl) {
        scrollCachesRef.current.delete(targetEl);
        tallCanvasesRef.current.delete(targetEl);
        void inst.capture.captureElement(targetEl, true).then(() => {
          inst.markChanged(targetEl);
        });
        inst.markChanged(targetEl);
        return;
      }

      const dpr = window.devicePixelRatio || 1;
      const contentH = Math.max(contentEl.scrollHeight, contentEl.offsetHeight);
      const contentW = Math.max(contentEl.offsetWidth, 1);

      if (contentH > SCROLL_CACHE_MAX_HEIGHT) {
        scrollCachesRef.current.delete(targetEl);
        const existing = tallCanvasesRef.current.get(targetEl);
        const viewCanvas = paintVisibleRowsToCanvas(
          targetEl,
          scrollEl,
          bgColor,
          dpr,
          existing,
        );
        tallCanvasesRef.current.set(targetEl, viewCanvas);
        inst.capture.cache.set(targetEl, {
          canvas: viewCanvas,
          w: viewCanvas.width,
          h: viewCanvas.height,
        });
        inst.markChanged(targetEl);
        return;
      }

      const token = (captureTokenRef.current.get(targetEl) ?? 0) + 1;
      captureTokenRef.current.set(targetEl, token);

      const cs = window.getComputedStyle(scrollEl);
      const paddingTop = parseFloat(cs.paddingTop) || 0;
      const paddingLeft = parseFloat(cs.paddingLeft) || 0;

      void inst.capture
        .captureToCanvas(contentEl, contentW, contentH)
        .then((fullCanvas) => {
          if (
            !fullCanvas ||
            captureTokenRef.current.get(targetEl) !== token ||
            instanceRef.current !== inst
          ) {
            return;
          }
          const prev = scrollCachesRef.current.get(targetEl);
          const entry: ScrollSliceCache = {
            fullCanvas,
            contentW,
            contentH,
            paddingTop,
            paddingLeft,
            viewCanvas: prev?.viewCanvas ?? document.createElement('canvas'),
          };
          scrollCachesRef.current.set(targetEl, entry);
          blitScrollSlice(entry, targetEl, scrollEl, bgColor, dpr);
          inst.capture.cache.set(targetEl, {
            canvas: entry.viewCanvas,
            w: entry.viewCanvas.width,
            h: entry.viewCanvas.height,
          });
          inst.markChanged(targetEl);
        });
    },
    [],
  );

  return { isActive, markChanged, refreshContent, syncScroll };
}
