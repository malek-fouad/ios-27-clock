import type { PointerEvent as ReactPointerEvent } from 'react';

export function getElementRenderScale(el: HTMLElement | null): number {
  if (!el || el.offsetWidth <= 0) return 1;
  const scale = el.getBoundingClientRect().width / el.offsetWidth;
  return Number.isFinite(scale) && scale > 0.05 ? scale : 1;
}

export function handleGlassPointerMove(
  event: ReactPointerEvent<HTMLElement>,
): void {
  const el = event.currentTarget;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const gx = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100));
  const gy = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100));
  el.style.setProperty('--gx', `${gx.toFixed(1)}%`);
  el.style.setProperty('--gy', `${gy.toFixed(1)}%`);
}

export function handleGlassPointerLeave(
  event: ReactPointerEvent<HTMLElement>,
): void {
  event.currentTarget.style.removeProperty('--gx');
  event.currentTarget.style.removeProperty('--gy');
}

export const glassSheenHandlers = {
  onPointerMove: handleGlassPointerMove,
  onPointerLeave: handleGlassPointerLeave,
} as const;
