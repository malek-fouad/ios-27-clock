import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import type { ClockTab } from '../../types/clock';
import {
  hideDesktopWindow,
  isTauri,
  startWindowDragging,
} from '../../platform/desktopBridge';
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
import {
  MainLiquidGlassContext,
  type MainLiquidGlassContextValue,
} from '../glass/MainLiquidGlassContext';
import {
  StatusBarBattery,
  StatusBarCellular,
  StatusBarWifi,
} from './StatusBarIcons';
import { TabBar } from './TabBar';
import styles from './DeviceFrame.module.css';

interface DeviceFrameProps {
  fullscreenDesktop: boolean;
  desktopViewportFit: 'scale' | 'scroll';
  use24Hour: boolean;
  showBatteryPercentage: boolean;
  glassOpacity: number;
  sceneKey: string;
  activeTab: ClockTab;
  onSelectTab: (tab: ClockTab) => void;
  onToggleFullscreen: () => void;
  onOpenSettings: () => void;
  overlays?: ReactNode;
  children: ReactNode;
}

interface BatteryManagerLike {
  level: number;
  charging: boolean;
  addEventListener: (type: 'levelchange' | 'chargingchange', listener: () => void) => void;
  removeEventListener: (type: 'levelchange' | 'chargingchange', listener: () => void) => void;
}

interface NavigatorWithBattery extends Navigator {
  getBattery?: () => Promise<BatteryManagerLike>;
}

function useBatteryStatus(): { level: number; charging: boolean } {
  const [status, setStatus] = useState({ level: 100, charging: false });

  useEffect(() => {
    const nav = navigator as NavigatorWithBattery;
    if (typeof nav.getBattery !== 'function') return;

    let disposed = false;
    let manager: BatteryManagerLike | null = null;
    const sync = () => {
      if (!manager || disposed) return;
      const pct = Math.max(1, Math.min(100, Math.round(manager.level * 100)));
      setStatus({ level: pct, charging: Boolean(manager.charging) });
    };

    void nav
      .getBattery()
      .then((bat) => {
        if (disposed) return;
        manager = bat;
        sync();
        bat.addEventListener('levelchange', sync);
        bat.addEventListener('chargingchange', sync);
      })
      .catch(() => undefined);

    return () => {
      disposed = true;
      if (manager) {
        manager.removeEventListener('levelchange', sync);
        manager.removeEventListener('chargingchange', sync);
      }
    };
  }, []);

  return status;
}

function computeDesktopFrameScale(
  desktopApp: boolean,
  fullscreenDesktop: boolean,
  desktopViewportFit: 'scale' | 'scroll',
): number {
  if (
    typeof window === 'undefined' ||
    desktopApp ||
    fullscreenDesktop ||
    desktopViewportFit === 'scroll' ||
    window.innerWidth <= 520 ||
    window.innerHeight >= 940
  ) {
    return 1;
  }
  const byHeight = (window.innerHeight - 32) / 864;
  const byWidth = (window.innerWidth - 32) / 405;
  return Number(Math.max(0.45, Math.min(1, byHeight, byWidth)).toFixed(4));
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
  desktopViewportFit,
  use24Hour,
  showBatteryPercentage,
  glassOpacity,
  sceneKey,
  activeTab,
  onSelectTab,
  onToggleFullscreen,
  onOpenSettings,
  overlays,
  children,
}: DeviceFrameProps) {
  const desktopApp = isTauri();
  const battery = useBatteryStatus();
  const [frameScale, setFrameScale] = useState(() =>
    computeDesktopFrameScale(desktopApp, fullscreenDesktop, desktopViewportFit),
  );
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
          zRadius: 20,
          refraction: 0.72,
          chromAberration: 0.05,
          edgeHighlight: 0.04,
          specular: 0,
          fresnel: 0.72,
          shadowOpacity: 0.35,
          shadowSpread: 12,
          saturation: 0.15,
          tintStrength: 0.04,
        }),
      ),
    [glassOpacity],
  );

  const { isActive, registerGlass, markChanged, refreshContent, syncScroll } =
    useLiquidGlass({
      rootRef: viewportRef,
      glassRefs,
      resetKey: desktopApp ? 'tauri' : fullscreenDesktop ? 'fs' : 'frame',
    });

  const mainGlassCtx = useMemo<MainLiquidGlassContextValue>(
    () => ({
      isActive,
      glassOpacity,
      registerGlass,
      markChanged,
      isInsideMain: (el: HTMLElement) => Boolean(mainRef.current?.contains(el)),
    }),
    [isActive, glassOpacity, registerGlass, markChanged],
  );

  useEffect(() => {
    let rafId = 0;
    const syncScale = () => {
      rafId = 0;
      setFrameScale(
        computeDesktopFrameScale(
          desktopApp,
          fullscreenDesktop,
          desktopViewportFit,
        ),
      );
    };
    syncScale();
    const onResize = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(syncScale);
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      window.removeEventListener('resize', onResize);
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
    };
  }, [desktopApp, fullscreenDesktop, desktopViewportFit]);

  useEffect(() => {
    document.documentElement.style.setProperty(
      '--frame-scale',
      String(frameScale),
    );
    return () => {
      document.documentElement.style.removeProperty('--frame-scale');
    };
  }, [frameScale]);

  useEffect(() => {
    if (!isActive) return;
    const rafId = window.requestAnimationFrame(() => {
      refreshContent(mainRef.current, '#000000');
      markChanged();
    });
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [isActive, frameScale, refreshContent, markChanged]);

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

  // Recapture main content when tab, list data, minute, or glass opacity changes
  useEffect(() => {
    if (!isActive) return;
    const rafId = window.requestAnimationFrame(() => {
      refreshContent(mainRef.current, '#000000');
    });
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [isActive, sceneKey, statusTime, glassOpacity, refreshContent]);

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
      onAnimationComplete={() => {
        if (!sheetOpen && isActive) {
          refreshContent(mainRef.current, '#000000');
          markChanged();
        }
      }}
    >
      <MainLiquidGlassContext.Provider value={mainGlassCtx}>
        {children}
      </MainLiquidGlassContext.Provider>
    </motion.main>
  );

  if (fullscreenDesktop && !desktopApp) {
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

  const handleDragMouseDown = (
    e: React.MouseEvent<HTMLDivElement>,
  ) => {
    if (!desktopApp || e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    void startWindowDragging();
  };

  return (
    <div
      className={styles.ambient}
      data-bezel="true"
      data-viewport-fit={desktopViewportFit}
      data-tauri={desktopApp ? 'true' : undefined}
    >
      {!desktopApp ? (
        <div
          className={styles.toolbar}
          role="toolbar"
          aria-label="Preview controls"
        >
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
      ) : null}

      <div
        className={styles.bezelStage}
        style={
          !desktopApp && frameScale < 1
            ? {
                width: `${Math.round(393 * frameScale)}px`,
                height: `${Math.round(852 * frameScale)}px`,
              }
            : undefined
        }
      >
        <div
          className={styles.phoneBezel}
          style={
            !desktopApp && frameScale < 1
              ? {
                  transform: `scale(${frameScale})`,
                  transformOrigin: 'top left',
                }
              : undefined
          }
        >
        <div ref={viewportRef} className={styles.viewport}>
          <div className={styles.glassBackdrop} aria-hidden="true" />
          {mainContentNode}
          {tabBarNode}
          {overlays}
          <div id="clock-overlay-root" className={styles.overlayRoot} />

          <div
            className={`${styles.statusBar} ${desktopApp ? styles.statusBarDraggable : ''}`}
            data-tauri-drag-region={desktopApp ? '' : undefined}
            onMouseDown={handleDragMouseDown}
            aria-hidden={desktopApp ? undefined : true}
          >
            <div className={styles.statusLeft}>
              <span className={styles.statusTime}>{statusTime}</span>
            </div>
            <div
              className={styles.dynamicIsland}
              data-tauri-drag-region={desktopApp ? '' : undefined}
              onMouseDown={handleDragMouseDown}
            >
              {desktopApp ? (
                <div
                  className={styles.islandControls}
                  data-tauri-drag-region=""
                  onMouseDown={handleDragMouseDown}
                >
                  <button
                    type="button"
                    className={styles.islandBtn}
                    aria-label="Settings"
                    title="Settings"
                    onMouseDown={(e) => e.stopPropagation()}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={onOpenSettings}
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                      <path
                        d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z"
                        stroke="currentColor"
                        strokeWidth="2"
                      />
                      <path
                        d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
                        stroke="currentColor"
                        strokeWidth="1.7"
                      />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className={styles.islandBtn}
                    aria-label="Hide to system tray"
                    title="Hide to tray"
                    onMouseDown={(e) => e.stopPropagation()}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => void hideDesktopWindow()}
                  >
                    <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
                      <path
                        d="M3.5 8h9"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                </div>
              ) : null}
            </div>
            <div className={styles.statusIcons}>
              <StatusBarCellular />
              <StatusBarWifi />
              <StatusBarBattery
                level={battery.level}
                charging={battery.charging}
                showPercentage={showBatteryPercentage}
              />
            </div>
          </div>

          <div className={styles.homeIndicator} aria-hidden="true" />
        </div>
      </div>
      </div>
    </div>
  );
}
