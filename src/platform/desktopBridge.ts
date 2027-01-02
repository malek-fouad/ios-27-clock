export interface DesktopScheduledTrigger {
  id: string;
  kind: 'alarm' | 'sleep-wake' | 'timer';
  label: string;
  fireAtMs: number;
}

export function isTauri(): boolean {
  return (
    typeof window !== 'undefined' &&
    '__TAURI_INTERNALS__' in window
  );
}

export function initDesktopDocumentAttribute(): void {
  if (typeof document === 'undefined') return;
  if (isTauri()) {
    document.documentElement.dataset.tauri = 'true';
  }
}

export async function syncDesktopSchedule(
  triggers: DesktopScheduledTrigger[],
): Promise<void> {
  if (!isTauri()) return;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('sync_schedule', { triggers });
  } catch {
    // Non-fatal in non-desktop or uninitialized runtime
  }
}

export async function wakeDesktopForRinging(
  title: string,
  body: string,
): Promise<void> {
  if (!isTauri()) return;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('wake_for_ringing', { title, body });
  } catch {
    // ignore
  }
}

export async function clearDesktopRingingTopmost(): Promise<void> {
  if (!isTauri()) return;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('clear_ringing_topmost');
  } catch {
    // ignore
  }
}

export async function setDesktopAlwaysOnTop(enabled: boolean): Promise<void> {
  if (!isTauri()) return;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('set_always_on_top', { enabled });
  } catch {
    // ignore
  }
}

export async function getDesktopAlwaysOnTop(): Promise<boolean> {
  if (!isTauri()) return false;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    return Boolean(await invoke<boolean>('get_always_on_top'));
  } catch {
    return false;
  }
}

export async function getDesktopAutostart(): Promise<boolean> {
  if (!isTauri()) return false;
  try {
    const { isEnabled } = await import('@tauri-apps/plugin-autostart');
    return Boolean(await isEnabled());
  } catch {
    return false;
  }
}

export async function setDesktopAutostart(enabled: boolean): Promise<void> {
  if (!isTauri()) return;
  try {
    const { enable, disable } = await import('@tauri-apps/plugin-autostart');
    if (enabled) {
      await enable();
    } else {
      await disable();
    }
  } catch {
    // ignore
  }
}

export async function hideDesktopWindow(): Promise<void> {
  if (!isTauri()) return;
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    await getCurrentWindow().hide();
  } catch {
    // ignore
  }
}

export async function startWindowDragging(): Promise<void> {
  if (!isTauri()) return;
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    await getCurrentWindow().startDragging();
  } catch {
    // ignore
  }
}

export async function startDesktopWindowDrag(): Promise<void> {
  await startWindowDragging();
}

export async function listenDesktopTriggerDue(
  onDue: (triggers: DesktopScheduledTrigger[]) => void,
): Promise<() => void> {
  if (!isTauri()) return () => undefined;
  try {
    const { listen } = await import('@tauri-apps/api/event');
    const unlisten = await listen<DesktopScheduledTrigger[]>(
      'clock:trigger-due',
      (event) => {
        if (Array.isArray(event.payload)) {
          onDue(event.payload);
        }
      },
    );
    return unlisten;
  } catch {
    return () => undefined;
  }
}
