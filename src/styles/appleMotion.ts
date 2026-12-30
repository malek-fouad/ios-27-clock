import type { Transition } from 'motion/react';

/**
 * Apple iOS Core Animation / SwiftUI perceptual spring presets.
 * Paired with <MotionConfig reducedMotion="user"> at the app root.
 */
export const IOS_SPRING_SNAPPY: Transition = {
  type: 'spring',
  visualDuration: 0.28,
  bounce: 0,
};

export const IOS_SPRING_SHEET: Transition = {
  type: 'spring',
  visualDuration: 0.36,
  bounce: 0,
};

export const IOS_SPRING_NAV: Transition = {
  type: 'spring',
  visualDuration: 0.34,
  bounce: 0,
};

export const IOS_SPRING_LIST: Transition = {
  type: 'spring',
  visualDuration: 0.32,
  bounce: 0,
};

export const IOS_SPRING_OVERLAY: Transition = {
  type: 'spring',
  visualDuration: 0.4,
  bounce: 0.08,
};

// Lightweight pub/sub so list layout/exit completions notify Root 1 WebGL LiquidGlass
// to refresh its cached refraction slice without enabling expensive data-dynamic.
const mainSceneListeners = new Set<() => void>();

export function notifyMainSceneChanged(): void {
  for (const listener of mainSceneListeners) {
    listener();
  }
}

export function subscribeMainSceneChanged(listener: () => void): () => void {
  mainSceneListeners.add(listener);
  return () => {
    mainSceneListeners.delete(listener);
  };
}

// Module-level sheet stack so Escape only closes the topmost open GlassSheet,
// DeviceFrame pushes back <main> for full sheets, and parent sheets parallax for push sub-sheets.
export interface SheetStackEntry {
  id: string;
  presentation: 'sheet' | 'push';
  height: 'full' | 'auto';
}

let activeSheetStack: SheetStackEntry[] = [];
const sheetStackListeners = new Set<() => void>();

function notifySheetStackListeners(): void {
  for (const listener of sheetStackListeners) {
    listener();
  }
}

export function pushSheetEntry(entry: SheetStackEntry): void {
  activeSheetStack = [
    ...activeSheetStack.filter((e) => e.id !== entry.id),
    entry,
  ];
  notifySheetStackListeners();
}

export function removeSheetEntry(id: string): void {
  activeSheetStack = activeSheetStack.filter((e) => e.id !== id);
  notifySheetStackListeners();
}

export function isTopSheet(id: string): boolean {
  const top = activeSheetStack[activeSheetStack.length - 1];
  return Boolean(top && top.id === id);
}

export function hasOpenFullSheet(): boolean {
  return activeSheetStack.some(
    (entry) => entry.presentation === 'sheet' && entry.height === 'full',
  );
}

export function hasPushSheetAbove(id: string): boolean {
  const idx = activeSheetStack.findIndex((entry) => entry.id === id);
  if (idx < 0) return false;
  for (let i = idx + 1; i < activeSheetStack.length; i++) {
    if (activeSheetStack[i]?.presentation === 'push') return true;
  }
  return false;
}

export function subscribeSheetStack(listener: () => void): () => void {
  sheetStackListeners.add(listener);
  return () => {
    sheetStackListeners.delete(listener);
  };
}
