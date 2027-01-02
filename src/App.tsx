import { useMemo, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { LiquidGlassFilters } from './components/glass/LiquidGlassFilters';
import { RingingOverlay } from './components/ringing/RingingOverlay';
import { DeviceFrame } from './components/shell/DeviceFrame';
import { SettingsSheet } from './components/shell/SettingsSheet';
import { AlarmsTab } from './features/alarms/AlarmsTab';
import { StopwatchTab } from './features/stopwatch/StopwatchTab';
import { TimersTab } from './features/timers/TimersTab';
import { WorldClockTab } from './features/world-clock/WorldClockTab';
import { ClockProvider } from './state/ClockContext';
import { useClock } from './state/clockStore';
import { useSmoothScroll } from './utils/useSmoothScroll';

function ClockShell() {
  const { state, dispatch } = useClock();
  const {
    activeTab,
    settings,
    worldClocks,
    alarms,
    sleepSchedule,
    timers,
    recentTimers,
    stopwatch,
  } = state.persisted;
  const [settingsOpen, setSettingsOpen] = useState(false);
  useSmoothScroll(settings.smoothScrolling);

  const sceneKey = useMemo(
    () =>
      [
        activeTab,
        settings.use24Hour ? '24h' : '12h',
        settings.worldClockViewMode,
        worldClocks.map((w) => w.id).join(','),
        alarms.map((a) => `${a.id}:${a.hour}:${a.minute}:${a.enabled}`).join(','),
        `${sleepSchedule.enabled}:${sleepSchedule.wakeHour}:${sleepSchedule.wakeMinute}`,
        timers.map((t) => `${t.id}:${t.status}`).join(','),
        recentTimers.map((r) => r.id).join(','),
        stopwatch.status,
        stopwatch.laps.length,
        stopwatch.activeFace,
      ].join('|'),
    [
      activeTab,
      settings.use24Hour,
      settings.worldClockViewMode,
      worldClocks,
      alarms,
      sleepSchedule,
      timers,
      recentTimers,
      stopwatch.status,
      stopwatch.laps.length,
      stopwatch.activeFace,
    ],
  );

  return (
    <DeviceFrame
      fullscreenDesktop={settings.fullscreenDesktop}
      desktopViewportFit={settings.desktopViewportFit}
      use24Hour={settings.use24Hour}
      showBatteryPercentage={settings.showBatteryPercentage}
      glassOpacity={settings.glassOpacity}
      sceneKey={sceneKey}
      activeTab={activeTab}
      onSelectTab={(tab) => dispatch({ type: 'SET_ACTIVE_TAB', tab })}
      onToggleFullscreen={() =>
        dispatch({
          type: 'UPDATE_SETTINGS',
          patch: { fullscreenDesktop: !settings.fullscreenDesktop },
        })
      }
      onOpenSettings={() => setSettingsOpen(true)}
      overlays={
        <>
          <SettingsSheet
            open={settingsOpen}
            onClose={() => setSettingsOpen(false)}
          />
          <RingingOverlay />
        </>
      }
    >
      {activeTab === 'world-clock' ? (
        <WorldClockTab onOpenSettings={() => setSettingsOpen(true)} />
      ) : activeTab === 'alarms' ? (
        <AlarmsTab onOpenSettings={() => setSettingsOpen(true)} />
      ) : activeTab === 'stopwatch' ? (
        <StopwatchTab onOpenSettings={() => setSettingsOpen(true)} />
      ) : (
        <TimersTab onOpenSettings={() => setSettingsOpen(true)} />
      )}
    </DeviceFrame>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ClockProvider>
        <LiquidGlassFilters />
        <ClockShell />
      </ClockProvider>
    </MotionConfig>
  );
}
