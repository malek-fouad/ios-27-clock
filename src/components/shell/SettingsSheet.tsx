import { useEffect, useRef, useState } from 'react';
import { useClock } from '../../state/clockStore';
import { GlassPill } from '../glass/GlassPill';
import { GlassSheet } from '../glass/GlassSheet';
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
  const [previewHint, setPreviewHint] = useState<string | null>(null);
  const hintTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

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
      onClose={onClose}
      title="Settings"
      leftAction={
        <GlassPill
          variant="circle"
          ariaLabel="Close settings"
          onClick={onClose}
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
          onClick={onClose}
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
            <input
              type="range"
              min={0.15}
              max={0.85}
              step={0.01}
              value={settings.glassOpacity}
              aria-label="Liquid Glass opacity"
              className={styles.slider}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_SETTINGS',
                  patch: { glassOpacity: Number(e.target.value) },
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
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={settings.alarmTimerVolume}
              aria-label="Alarm and Timer volume"
              className={styles.slider}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_SETTINGS',
                  patch: { alarmTimerVolume: Number(e.target.value) },
                })
              }
            />
            <span className={styles.rowSub}>
              Dedicated level for ringing alarms, timers, and previews
            </span>
          </div>
        </div>
      </div>

      <div className={`${styles.section} ${styles.desktopOnly}`}>
        <h3 className={styles.sectionLabel}>Display</h3>
        <div className={styles.card}>
          <div className={styles.row}>
            <div className={styles.rowText}>
              <span className={styles.rowTitle}>Fullscreen Viewport</span>
              <span className={styles.rowSub}>
                Expand beyond the 393×852 iPhone preview frame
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
