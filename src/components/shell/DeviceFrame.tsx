import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import type { ClockTab } from '../../types/clock';
import {
  IOS_SPRING_SHEET,
  hasOpenFullSheet,
  subscribeMainSceneChanged,
  subscribeSheetStack,
} from '../../styles/appleMotion';
import {
  computeDarkGlassConfig,
  useLiquidGlass,
} from '../glass/useLiquidGlass';
import { TabBar } from './TabBar';
import styles from './DeviceFrame.module.css';

interface DeviceFrameProps {
  fullscreenDesktop: boolean;
  use24Hour: boolean;
  glassOpacity: number;
  sceneKey: string;
  activeTab: ClockTab;
  onSelectTab: (tab: ClockTab) => void;
  onToggleFullscreen: () => void;
  onOpenSettings: () => void;
  overlays?: ReactNode;
  children: ReactNode;
}

function formatStatusTime(now: Date, use24Hour: boolean): string {
  const formatter = new Intl.DateTimeFormat(undefined, {
    hour: use24Hour ? '2-digit' : 'numeric',
    minute: '2-digit',
    hour12: !use24Hour,
  });
  const parts = formatter.formatToParts(now);
  const hour = parts.find((p) => p.type === 'hour')?.value ?? '';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '';
  return `${hour}:${minute}`;
}

export function DeviceFrame({
  fullscreenDesktop,
  use24Hour,
  glassOpacity,
  sceneKey,
  activeTab,
  onSelectTab,
  onToggleFullscreen,
  onOpenSettings,
  overlays,
  children,
}: DeviceFrameProps) {
  const [statusTime, setStatusTime] = useState(() =>
    formatStatusTime(new Date(), use24Hour),
  );
  const [sheetOpen, setSheetOpen] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);
  const tabBarRef = useRef<HTMLElement | null>(null);
  const glassRefs = useMemo(() => [tabBarRef], []);

  const tabBarConfig = useMemo(
    () =>
      JSON.stringify(
        computeDarkGlassConfig(glassOpacity, {
          bevelMode: 0,
          cornerRadius: 34,
          zRadius: 28,
          refraction: 0.74,
          chromAberration: 0.06,
          edgeHighlight: 0.09,
          specular: 0.14,
          fresnel: 1.0,
          shadowOpacity: 0.35,
          shadowSpread: 12,
          saturation: 0.15,
          tintStrength: 0.04,
        }),
      ),
    [glassOpacity],
  );

  const { isActive, refreshContent, syncScroll } = useLiquidGlass({
    rootRef: viewportRef,
    glassRefs,
    resetKey: fullscreenDesktop ? 'fs' : 'frame',
  });

  useEffect(() => {
    return subscribeSheetStack(() => {
      setSheetOpen(hasOpenFullSheet());
    });
  }, []);

  useEffect(() => {
    let timeoutId: number | undefined;

    const tick = () => {
      const now = new Date();
      setStatusTime(formatStatusTime(now, use24Hour));
      const msUntilNextMinute =
        (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 50;
      timeoutId = window.setTimeout(tick, Math.max(500, msUntilNextMinute));
    };

    tick();
    return () => {
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, [use24Hour]);

  // Capture-phase scroll listener on <main>, throttled via RAF
  useEffect(() => {
    if (!isActive) return;
    const mainEl = mainRef.current;
    if (!mainEl) return;

    let rafId = 0;
    const onScroll = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        syncScroll(mainEl, '#000000');
      });
    };

    mainEl.addEventListener('scroll', onScroll, {
      capture: true,
      passive: true,
    });
    return () => {
      mainEl.removeEventListener('scroll', onScroll, { capture: true });
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
    };
  }, [isActive, syncScroll]);

  // Recapture main content when tab, list data, or minute changes
  useEffect(() => {
    if (!isActive) return;
    const rafId = window.requestAnimationFrame(() => {
      refreshContent(mainRef.current, '#000000');
    });
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [isActive, sceneKey, statusTime, refreshContent]);

  // Refresh WebGL refraction slice after list layout/exit animations finish
  useEffect(() => {
    if (!isActive) return;
    let rafId = 0;
    const unsubscribe = subscribeMainSceneChanged(() => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        refreshContent(mainRef.current, '#000000');
      });
    });
    return () => {
      unsubscribe();
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
    };
  }, [isActive, refreshContent]);

  const tabBarNode = (
    <TabBar
      navRef={tabBarRef}
      webglActive={isActive}
      webglConfig={tabBarConfig}
      activeTab={activeTab}
      onSelect={onSelectTab}
    />
  );

  const mainContentNode = (
    <motion.main
      ref={mainRef}
      className={styles.contentMain}
      animate={
        sheetOpen
          ? { scale: 0.94, y: 6, borderRadius: 18, opacity: 0.86 }
          : { scale: 1, y: 0, borderRadius: 0, opacity: 1 }
      }
      transition={IOS_SPRING_SHEET}
      style={{ transformOrigin: '50% 0%' }}
    >
      {children}
    </motion.main>
  );

  if (fullscreenDesktop) {
    return (
      <div className={styles.fullscreenRoot}>
        <button
          type="button"
          className={styles.exitFullscreenBtn}
          onClick={onToggleFullscreen}
          aria-label="Exit fullscreen preview"
        >
          Frame 393×852
        </button>
        <div ref={viewportRef} className={styles.viewport}>
          <div className={styles.glassBackdrop} aria-hidden="true" />
          {mainContentNode}
          {tabBarNode}
          {overlays}
          <div id="clock-overlay-root" className={styles.overlayRoot} />
        </div>
      </div>
    );
  }

  return (
    <div className={styles.ambient} data-bezel="true">
      <div className={styles.toolbar} role="toolbar" aria-label="Preview controls">
        <span className={styles.badge}>iPhone 393×852</span>
        <button
          type="button"
          className={styles.toolBtn}
          onClick={onToggleFullscreen}
        >
          Fullscreen
        </button>
        <button
          type="button"
          className={styles.toolBtn}
          onClick={onOpenSettings}
        >
          Settings
        </button>
      </div>

      <div className={styles.phoneBezel}>
        <div ref={viewportRef} className={styles.viewport}>
          <div className={styles.glassBackdrop} aria-hidden="true" />
          {mainContentNode}
          {tabBarNode}
          {overlays}
          <div id="clock-overlay-root" className={styles.overlayRoot} />

          <div className={styles.statusBar} aria-hidden="true">
            <span className={styles.statusTime}>{statusTime}</span>
            <div className={styles.dynamicIsland} />
            <div className={styles.statusIcons}>
              <svg width="17" height="12" viewBox="0 0 17 12" fill="currentColor">
                <rect x="0" y="7.5" width="3" height="4.5" rx="0.8" />
                <rect x="4.5" y="5" width="3" height="7" rx="0.8" />
                <rect x="9" y="2.5" width="3" height="9.5" rx="0.8" />
                <rect x="13.5" y="0" width="3" height="12" rx="0.8" />
              </svg>
              <svg width="15" height="12" viewBox="0 0 16 12" fill="none">
                <path
                  d="M1.5 4.2C5.2 0.8 10.8 0.8 14.5 4.2"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
                <path
                  d="M4.2 7C6.4 5 9.6 5 11.8 7"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
                <circle cx="8" cy="10" r="1.4" fill="currentColor" />
              </svg>
              <svg width="24" height="12" viewBox="0 0 25 12" fill="none">
                <rect
                  x="0.8"
                  y="0.8"
                  width="20.4"
                  height="10.4"
                  rx="3"
                  stroke="currentColor"
                  strokeOpacity="0.45"
                  strokeWidth="1.2"
                />
                <rect x="2.6" y="2.6" width="16.8" height="6.8" rx="1.6" fill="currentColor" />
                <path
                  d="M22.8 4.2C23.5 4.5 23.9 5.2 23.9 6C23.9 6.8 23.5 7.5 22.8 7.8V4.2Z"
                  fill="currentColor"
                  fillOpacity="0.45"
                />
              </svg>
            </div>
          </div>

          <div className={styles.homeIndicator} aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
