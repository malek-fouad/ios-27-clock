import { useEffect } from 'react';

interface ScrollAnimState {
  current: number;
  target: number;
  lastTime: number;
  rafId: number;
}

const DEFAULT_LAMBDA = 15;
const IGNORE_SELECTOR =
  '[data-smooth-scroll-ignore="true"], [role="listbox"], [role="slider"], input, select, textarea';
const SCROLL_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'PageUp',
  'PageDown',
  'Home',
  'End',
  ' ',
]);

export function stepSmoothScroll(
  current: number,
  target: number,
  dtSec: number,
  lambda = DEFAULT_LAMBDA,
): { next: number; done: boolean } {
  if (Math.abs(target - current) < 0.5) {
    return { next: target, done: true };
  }
  const clampedDt = Math.min(0.05, Math.max(0.001, dtSec));
  const alpha = 1 - Math.exp(-lambda * clampedDt);
  const next = current + (target - current) * alpha;
  if (Math.abs(target - next) < 0.5) {
    return { next: target, done: true };
  }
  return { next, done: false };
}

function isVerticallyScrollable(el: HTMLElement): boolean {
  const maxScroll = el.scrollHeight - el.clientHeight;
  if (maxScroll <= 1) return false;
  if (el === document.documentElement || el === document.body) {
    return true;
  }
  const overflowY = window.getComputedStyle(el).overflowY;
  return (
    overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay'
  );
}

function findScrollableAncestor(
  start: EventTarget | null,
  deltaY: number,
): HTMLElement | null {
  let node: HTMLElement | null =
    start instanceof HTMLElement
      ? start
      : start instanceof Node
        ? start.parentElement
        : null;

  while (node) {
    if (isVerticallyScrollable(node)) {
      const maxScroll = Math.max(0, node.scrollHeight - node.clientHeight);
      const canScrollUp = deltaY < 0 && node.scrollTop > 0.5;
      const canScrollDown = deltaY > 0 && node.scrollTop < maxScroll - 0.5;
      if (canScrollUp || canScrollDown) {
        return node;
      }
    }
    if (node === document.documentElement) break;
    node = node.parentElement;
  }

  return null;
}

function normalizeDeltaY(event: WheelEvent, container: HTMLElement): number {
  if (event.deltaMode === 1) {
    return event.deltaY * 16;
  }
  if (event.deltaMode === 2) {
    return event.deltaY * Math.max(200, container.clientHeight * 0.85);
  }
  return event.deltaY;
}

export function useSmoothScroll(enabled: boolean): void {
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.smoothScroll = enabled ? 'true' : 'false';
  }, [enabled]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }
    if (!enabled) return;

    const mq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    const animations = new Map<HTMLElement, ScrollAnimState>();

    const cancelAll = () => {
      for (const anim of animations.values()) {
        window.cancelAnimationFrame(anim.rafId);
      }
      animations.clear();
    };

    const startOrUpdate = (el: HTMLElement, deltaPx: number) => {
      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
      const now = performance.now();
      const existing = animations.get(el);

      if (existing) {
        if (Math.abs(el.scrollTop - existing.current) > 2) {
          existing.current = el.scrollTop;
        }
        existing.target = Math.max(
          0,
          Math.min(maxScroll, existing.target + deltaPx),
        );
        return;
      }

      const current = el.scrollTop;
      const target = Math.max(0, Math.min(maxScroll, current + deltaPx));
      if (Math.abs(target - current) < 0.5) return;

      const anim: ScrollAnimState = {
        current,
        target,
        lastTime: now,
        rafId: 0,
      };
      animations.set(el, anim);

      const tick = (frameTime: number) => {
        const active = animations.get(el);
        if (!active) return;

        if (!el.isConnected) {
          animations.delete(el);
          return;
        }

        const dtSec = (frameTime - active.lastTime) / 1000;
        active.lastTime = frameTime;

        const { next, done } = stepSmoothScroll(
          active.current,
          active.target,
          dtSec,
        );
        active.current = next;
        el.scrollTop = next;

        if (done) {
          animations.delete(el);
        } else {
          active.rafId = window.requestAnimationFrame(tick);
        }
      };

      anim.rafId = window.requestAnimationFrame(tick);
    };

    const onWheel = (event: WheelEvent) => {
      if (mq?.matches) return;
      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.deltaY === 0 ||
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
      ) {
        return;
      }

      if (
        event.target instanceof Element &&
        event.target.closest(IGNORE_SELECTOR)
      ) {
        return;
      }

      const container = findScrollableAncestor(event.target, event.deltaY);
      if (!container) return;

      const deltaPx = normalizeDeltaY(event, container);
      if (!Number.isFinite(deltaPx) || deltaPx === 0) return;

      event.preventDefault();
      startOrUpdate(container, deltaPx);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (SCROLL_KEYS.has(event.key)) {
        cancelAll();
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointerdown', cancelAll, { capture: true });
    window.addEventListener('touchstart', cancelAll, {
      capture: true,
      passive: true,
    });
    window.addEventListener('keydown', onKeyDown, { capture: true });

    const onMotionChange = (event: MediaQueryListEvent) => {
      if (event.matches) cancelAll();
    };
    mq?.addEventListener?.('change', onMotionChange);

    return () => {
      cancelAll();
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointerdown', cancelAll, { capture: true });
      window.removeEventListener('touchstart', cancelAll, { capture: true });
      window.removeEventListener('keydown', onKeyDown, { capture: true });
      mq?.removeEventListener?.('change', onMotionChange);
    };
  }, [enabled]);
}
