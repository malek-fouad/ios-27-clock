import { useEffect, useRef, useState } from 'react';
import {
  getDesktopAlwaysOnTop,
  getDesktopAutostart,
  isTauri,
  setDesktopAlwaysOnTop,
  setDesktopAutostart,
} from '../../platform/desktopBridge';
import { useClock } from '../../state/clockStore';
import { GlassPill } from '../glass/GlassPill';
import { GlassSheet } from '../glass/GlassSheet';
import { LiquidSlider } from '../glass/LiquidSlider';
import { LiquidSwitch } from '../glass/LiquidSwitch';
import { SlideToStop } from '../glass/SlideToStop';
import styles from './SettingsSheet.module.css';

interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsSheet({ open, onClose }: SettingsSheetProps) {
  const { state, dispatch } = useClock();
  const { settings } = state.persisted;
  const desktopApp = isTauri();
  const [sheetSettled, setSheetSettled] = useState(false);
  const [autostartEnabled, setAutostartEnabled] = useState(false);
  const [alwaysOnTop, setAlwaysOnTop] = useState(false);
  const [previewHint, setPreviewHint] = useState<string | null>(null);
  const hintTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  useEffect(() => {
    if (!open) return;
    const timerId = globalThis.setTimeout(() => {
      setSheetSettled(true);
    }, 420);
    return () => {
      globalThis.clearTimeout(timerId);
    };
  }, [open]);

  const handleSheetClose = () => {
    setSheetSettled(false);
    onClose();
  };

  useEffect(() => {
    if (!desktopApp || !open) return;
    let cancelled = false;
    void Promise.all([getDesktopAutostart(), getDesktopAlwaysOnTop()]).then(
      ([auto, top]) => {
        if (cancelled) return;
        setAutostartEnabled(auto);
        setAlwaysOnTop(top);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [desktopApp, open]);

  useEffect(() => {
    return () => {
      if (hintTimeoutRef.current !== undefined) {
        globalThis.clearTimeout(hintTimeoutRef.current);
      }
    };
  }, []);

  const handleStopPreview = () => {
    setPreviewHint('Stop gesture confirmed');
    if (hintTimeoutRef.current !== undefined) {
      globalThis.clearTimeout(hintTimeoutRef.current);
    }
    hintTimeoutRef.current = globalThis.setTimeout(
      () => setPreviewHint(null),
      1600,
    );
  };

  return (
    <GlassSheet
      open={open}
      onClose={handleSheetClose}
      title="Settings"
      onEntered={() => setSheetSettled(true)}
      leftAction={
        <GlassPill
          variant="circle"
          ariaLabel="Close settings"
          onClick={handleSheetClose}
        >
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
            <path
              d="M3.5 3.5l9 9M12.5 3.5l-9 9"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </GlassPill>
      }
      rightAction={
        <GlassPill
          variant="orange-circle"
          ariaLabel="Done"
          onClick={handleSheetClose}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path
              d="M3.2 8.4l3.2 3.2 6.4-6.8"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </GlassPill>
      }
    >
      <div className={styles.section}>
        <h3 className={styles.sectionLabel}>Time Format</h3>
        <div className={styles.card}>
          <div className={styles.row}>
            <div className={styles.rowText}>
              <span className={styles.rowTitle}>24-Hour Time</span>
              <span className={styles.rowSub}>
                Applies to World Clock, Alarms, and status bar
              </span>
            </div>
            <LiquidSwitch
              checked={settings.use24Hour}
              ariaLabel="24-Hour Time"
              onChange={(use24Hour) =>
                dispatch({ type: 'UPDATE_SETTINGS', patch: { use24Hour } })
              }
            />
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <h3 className={styles.sectionLabel}>Liquid Glass (iOS 27)</h3>
        <div className={styles.card}>
          <div className={styles.sliderBlock}>
            <div className={styles.sliderHeader}>
              <span className={styles.rowTitle}>Glass Opacity</span>
              <span className={styles.sliderValue}>
                {Math.round(settings.glassOpacity * 100)}%
              </span>
            </div>
            <LiquidSlider
              value={settings.glassOpacity}
              min={0.15}
              max={0.85}
              step={0.01}
              ariaLabel="Liquid Glass opacity"
              onChange={(glassOpacity) =>
                dispatch({
                  type: 'UPDATE_SETTINGS',
                  patch: { glassOpacity },
                })
              }
            />
            <span className={styles.rowSub}>
              Adjusts translucency from Clear (15%) to Tinted (85%)
            </span>
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <h3 className={styles.sectionLabel}>Ringing Controls</h3>
        <div className={styles.card}>
          <div className={styles.row}>
            <div className={styles.rowText}>
              <span className={styles.rowTitle}>Prefer Single-Tap Stop</span>
              <span className={styles.rowSub}>
                Replace Slide to Stop with a single-tap button
              </span>
            </div>
            <LiquidSwitch
              checked={settings.preferSingleTapStop}
              ariaLabel="Prefer Single-Tap Stop"
              onChange={(preferSingleTapStop) =>
                dispatch({
                  type: 'UPDATE_SETTINGS',
                  patch: { preferSingleTapStop },
                })
              }
            />
          </div>
          <div className={styles.previewWrap}>
            <span className={styles.previewCaption}>
              {previewHint ?? 'Live Stop Control Preview'}
            </span>
            <SlideToStop
              preferSingleTap={settings.preferSingleTapStop}
              enableWebGL={open && sheetSettled}
              glassOpacity={settings.glassOpacity}
              onStop={handleStopPreview}
            />
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <h3 className={styles.sectionLabel}>Audio</h3>
        <div className={styles.card}>
          <div className={styles.sliderBlock}>
            <div className={styles.sliderHeader}>
              <span className={styles.rowTitle}>Alarm &amp; Timer Volume</span>
              <span className={styles.sliderValue}>
                {Math.round(settings.alarmTimerVolume * 100)}%
              </span>
            </div>
            <LiquidSlider
              value={settings.alarmTimerVolume}
              min={0}
              max={1}
              step={0.01}
              ariaLabel="Alarm and Timer volume"
              onChange={(alarmTimerVolume) =>
                dispatch({
                  type: 'UPDATE_SETTINGS',
                  patch: { alarmTimerVolume },
                })
              }
            />
            <span className={styles.rowSub}>
              Dedicated level for ringing alarms, timers, and previews
            </span>
          </div>
        </div>
      </div>

      {desktopApp ? (
        <div className={styles.section}>
          <h3 className={styles.sectionLabel}>Desktop</h3>
          <div className={styles.card}>
            <div className={styles.row}>
              <div className={styles.rowText}>
                <span className={styles.rowTitle}>Launch at Windows Startup</span>
                <span className={styles.rowSub}>
                  Start silently in the system tray on sign-in
                </span>
              </div>
              <LiquidSwitch
                checked={autostartEnabled}
                ariaLabel="Launch at Windows Startup"
                onChange={(next) => {
                  setAutostartEnabled(next);
                  void setDesktopAutostart(next);
                }}
              />
            </div>
            <div className={styles.row}>
              <div className={styles.rowText}>
                <span className={styles.rowTitle}>Always on Top</span>
                <span className={styles.rowSub}>
                  Keep the Clock window above other desktop apps
                </span>
              </div>
              <LiquidSwitch
                checked={alwaysOnTop}
                ariaLabel="Always on Top"
                onChange={(next) => {
                  setAlwaysOnTop(next);
                  void setDesktopAlwaysOnTop(next);
                }}
              />
            </div>
          </div>
        </div>
      ) : null}

      <div className={styles.section}>
        <h3 className={styles.sectionLabel}>Display</h3>
        <div className={styles.card}>
          <div className={styles.row}>
            <div className={styles.rowText}>
              <span className={styles.rowTitle}>Battery Percentage</span>
              <span className={styles.rowSub}>
                Show charge level inside the status bar battery
              </span>
            </div>
            <LiquidSwitch
              checked={settings.showBatteryPercentage}
              ariaLabel="Battery Percentage"
              onChange={(showBatteryPercentage) =>
                dispatch({
                  type: 'UPDATE_SETTINGS',
                  patch: { showBatteryPercentage },
                })
              }
            />
          </div>
          <div className={styles.row}>
            <div className={styles.rowText}>
              <span className={styles.rowTitle}>Smooth Scrolling</span>
              <span className={styles.rowSub}>
                Fluid momentum scrolling across lists and sheets
              </span>
            </div>
            <LiquidSwitch
              checked={settings.smoothScrolling}
              ariaLabel="Smooth Scrolling"
              onChange={(smoothScrolling) =>
                dispatch({
                  type: 'UPDATE_SETTINGS',
                  patch: { smoothScrolling },
                })
              }
            />
          </div>
          <div className={`${styles.row} ${styles.desktopOnly}`}>
            <div className={styles.rowText}>
              <span className={styles.rowTitle}>Scale to Fit Window</span>
              <span className={styles.rowSub}>
                Fit the iPhone frame inside shorter windows
              </span>
            </div>
            <LiquidSwitch
              checked={settings.desktopViewportFit === 'scale'}
              ariaLabel="Scale to Fit Window"
              onChange={(scaled) =>
                dispatch({
                  type: 'UPDATE_SETTINGS',
                  patch: { desktopViewportFit: scaled ? 'scale' : 'scroll' },
                })
              }
            />
          </div>
          <div className={`${styles.row} ${styles.desktopOnly}`}>
            <div className={styles.rowText}>
              <span className={styles.rowTitle}>Fullscreen Viewport</span>
              <span className={styles.rowSub}>
                Fill the window without the iPhone frame
              </span>
            </div>
            <LiquidSwitch
              checked={settings.fullscreenDesktop}
              ariaLabel="Fullscreen Viewport"
              onChange={(fullscreenDesktop) =>
                dispatch({
                  type: 'UPDATE_SETTINGS',
                  patch: { fullscreenDesktop },
                })
              }
            />
          </div>
        </div>
      </div>
    </GlassSheet>
  );
}
