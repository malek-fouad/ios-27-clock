use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_notification::NotificationExt;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScheduledTrigger {
    pub id: String,
    pub kind: String,
    pub label: String,
    pub fire_at_ms: i64,
}

#[derive(Clone)]
pub struct SchedulerState {
    triggers: Arc<Mutex<Vec<ScheduledTrigger>>>,
    fired_instances: Arc<Mutex<HashMap<String, i64>>>,
    last_notification: Arc<Mutex<Option<(String, String, Instant)>>>,
    user_always_on_top: Arc<AtomicBool>,
}

impl SchedulerState {
    pub fn new() -> Self {
        Self {
            triggers: Arc::new(Mutex::new(Vec::new())),
            fired_instances: Arc::new(Mutex::new(HashMap::new())),
            last_notification: Arc::new(Mutex::new(None)),
            user_always_on_top: Arc::new(AtomicBool::new(false)),
        }
    }
}

fn now_unix_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

pub fn show_and_focus_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

pub fn wake_main_window(app: &AppHandle, state: &SchedulerState, title: &str, body: &str) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_always_on_top(true);
        let _ = window.set_focus();
    }

    let should_notify = {
        let mut last = state
            .last_notification
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        let now = Instant::now();
        let duplicate = last
            .as_ref()
            .map(|(t, b, at)| t == title && b == body && now.duration_since(*at) < Duration::from_secs(3))
            .unwrap_or(false);
        if duplicate {
            false
        } else {
            *last = Some((title.to_string(), body.to_string(), now));
            true
        }
    };

    if should_notify {
        let _ = app
            .notification()
            .builder()
            .title(title)
            .body(body)
            .show();
    }
}

pub fn spawn_scheduler(app: AppHandle, state: SchedulerState) {
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_millis(500));

        let now_ms = now_unix_ms();
        let snapshot = {
            state
                .triggers
                .lock()
                .unwrap_or_else(|e| e.into_inner())
                .clone()
        };

        if snapshot.is_empty() {
            continue;
        }

        let mut due: Vec<ScheduledTrigger> = Vec::new();
        {
            let mut fired = state
                .fired_instances
                .lock()
                .unwrap_or_else(|e| e.into_inner());
            for trigger in snapshot {
                if trigger.fire_at_ms <= now_ms {
                    let already_fired = fired.get(&trigger.id) == Some(&trigger.fire_at_ms);
                    if !already_fired {
                        fired.insert(trigger.id.clone(), trigger.fire_at_ms);
                        due.push(trigger);
                    }
                }
            }
        }

        if let Some(first) = due.first() {
            let title = if first.kind == "timer" {
                "Timer Done"
            } else {
                "Alarm"
            };
            let body = if first.label.trim().is_empty() {
                if first.kind == "timer" {
                    "Timer"
                } else {
                    "Alarm"
                }
            } else {
                first.label.as_str()
            };
            wake_main_window(&app, &state, title, body);
            let _ = app.emit("clock:trigger-due", &due);
        }
    });
}

#[tauri::command]
pub fn sync_schedule(triggers: Vec<ScheduledTrigger>, state: State<'_, SchedulerState>) {
    {
        let mut fired = state
            .fired_instances
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        fired.retain(|id, fired_ms| {
            triggers
                .iter()
                .any(|t| &t.id == id && t.fire_at_ms == *fired_ms)
        });
    }

    let mut store = state.triggers.lock().unwrap_or_else(|e| e.into_inner());
    *store = triggers;
}

#[tauri::command]
pub fn wake_for_ringing(
    title: String,
    body: String,
    app: AppHandle,
    state: State<'_, SchedulerState>,
) {
    wake_main_window(&app, &state, &title, &body);
}

#[tauri::command]
pub fn clear_ringing_topmost(app: AppHandle, state: State<'_, SchedulerState>) {
    let keep_on_top = state.user_always_on_top.load(Ordering::Relaxed);
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_always_on_top(keep_on_top);
    }
}

#[tauri::command]
pub fn set_always_on_top(enabled: bool, app: AppHandle, state: State<'_, SchedulerState>) {
    state.user_always_on_top.store(enabled, Ordering::Relaxed);
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_always_on_top(enabled);
    }
}

#[tauri::command]
pub fn get_always_on_top(state: State<'_, SchedulerState>) -> bool {
    state.user_always_on_top.load(Ordering::Relaxed)
}
