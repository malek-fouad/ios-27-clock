import type { ReactNode, RefObject } from 'react';
import glass from '../../styles/glass.module.css';
import type { ClockTab } from '../../types/clock';
import styles from './TabBar.module.css';

interface TabBarProps {
  activeTab: ClockTab;
  onSelect: (tab: ClockTab) => void;
  navRef?: RefObject<HTMLElement | null>;
  webglActive?: boolean;
  webglConfig?: string;
}

interface TabDef {
  id: ClockTab;
  label: string;
  renderIcon: (active: boolean) => ReactNode;
}

const TABS: readonly TabDef[] = [
  {
    id: 'world-clock',
    label: 'World Clock',
    renderIcon: () => (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" shapeRendering="geometricPrecision">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" />
        <ellipse cx="12" cy="12" rx="4.2" ry="9" stroke="currentColor" strokeWidth="1.5" />
        <path d="M3.5 9h17M3.5 15h17" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    ),
  },
  {
    id: 'alarms',
    label: 'Alarms',
    renderIcon: (active) => (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" shapeRendering="geometricPrecision">
        <path
          d="M5.2 4.6L2.8 7M18.8 4.6L21.2 7"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <circle
          cx="12"
          cy="13"
          r="7.4"
          fill={active ? 'currentColor' : 'currentColor'}
        />
        <path
          d="M12 8.8v4.3l2.9 1.7"
          stroke="#111113"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M7.2 19.2L5.8 21M16.8 19.2L18.2 21"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    id: 'stopwatch',
    label: 'Stopwatch',
    renderIcon: () => (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" shapeRendering="geometricPrecision">
        <path
          d="M9.5 2.8h5M12 2.8v2.6"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M17.2 6.8l1.6-1.6"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <circle cx="12" cy="13.2" r="7.4" fill="currentColor" />
        <path
          d="M12 13.2V8.8"
          stroke="#111113"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    id: 'timers',
    label: 'Timers',
    renderIcon: () => (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" shapeRendering="geometricPrecision">
        <path
          d="M12 3.8A8.2 8.2 0 1 1 6.2 6.2"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <path
          d="M12 3.8v3.1"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <path
          d="M12 12.2L8.4 8.6"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <circle cx="12" cy="12.2" r="1.4" fill="currentColor" />
      </svg>
    ),
  },
];

export function TabBar({
  activeTab,
  onSelect,
  navRef,
  webglActive = false,
  webglConfig,
}: TabBarProps) {
  const activeIndex = Math.max(
    0,
    TABS.findIndex((t) => t.id === activeTab),
  );

  return (
    <nav
      ref={navRef}
      data-webgl-glass={webglActive ? 'true' : undefined}
      data-glass-tint={webglActive ? 'neutral' : undefined}
      data-glass-layer={webglActive ? 'overlay' : undefined}
      data-config={webglConfig}
      className={`${styles.wrapper} ${glass.glassPill}`}
      role="tablist"
      aria-label="Clock navigation"
    >
      <div
        className={`${styles.lens} ${webglActive ? styles.lensWebGL : ''}`}
        aria-hidden="true"
        style={{ transform: `translateX(${activeIndex * 100}%)` }}
      />
      {TABS.map((tab) => {
        const isActive = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-current={isActive ? 'page' : undefined}
            className={`${styles.tab} ${isActive ? styles.active : ''}`}
            onClick={() => onSelect(tab.id)}
          >
            {tab.renderIcon(isActive)}
            <span className={styles.label}>{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
