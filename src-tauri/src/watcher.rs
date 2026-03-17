use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use notify::RecursiveMode;
use notify_debouncer_mini::new_debouncer;
use tauri::{AppHandle, Emitter, State};

use crate::index;

#[derive(Debug, Clone)]
pub struct WatcherState {
    pub self_write_flags: Arc<Mutex<HashSet<PathBuf>>>,
    watcher_stop: Arc<Mutex<Option<std::sync::mpsc::Sender<()>>>>,
}

impl WatcherState {
    pub fn new() -> Self {
        Self {
            self_write_flags: Arc::new(Mutex::new(HashSet::new())),
            watcher_stop: Arc::new(Mutex::new(None)),
        }
    }
}

#[tauri::command]
pub fn subscribe_watcher(
    app: AppHandle,
    vault_path: String,
    state: State<'_, WatcherState>,
) -> Result<(), String> {
    // Stop existing watcher if any
    {
        let mut stop = state.watcher_stop.lock().unwrap();
        if let Some(sender) = stop.take() {
            let _ = sender.send(());
        }
    }

    let watcher_state = WatcherState {
        self_write_flags: Arc::clone(&state.self_write_flags),
        watcher_stop: Arc::clone(&state.watcher_stop),
    };

    start_watcher(app, vault_path, watcher_state)
}

fn start_watcher(
    app_handle: AppHandle,
    vault_path: String,
    state: WatcherState,
) -> Result<(), String> {
    let vault = PathBuf::from(&vault_path);
    let (stop_tx, stop_rx) = std::sync::mpsc::channel::<()>();

    // Store the stop sender
    {
        let mut stop = state.watcher_stop.lock().unwrap();
        *stop = Some(stop_tx);
    }

    let self_write_flags = Arc::clone(&state.self_write_flags);
    let app = app_handle.clone();

    std::thread::spawn(move || {
        let (tx, rx) = std::sync::mpsc::channel();

        let mut debouncer = match new_debouncer(Duration::from_millis(100), tx) {
            Ok(d) => d,
            Err(e) => {
                eprintln!("Failed to create debouncer: {}", e);
                return;
            }
        };

        if let Err(e) = debouncer
            .watcher()
            .watch(Path::new(&vault_path), RecursiveMode::Recursive)
        {
            eprintln!("Failed to watch vault: {}", e);
            return;
        }

        loop {
            // Check for stop signal
            if stop_rx.try_recv().is_ok() {
                break;
            }

            match rx.recv_timeout(Duration::from_millis(500)) {
                Ok(Ok(events)) => {
                    let mut affected_folders: HashSet<String> = HashSet::new();

                    for event in &events {
                        let path = &event.path;

                        // Check self-write flag
                        {
                            let mut flags = self_write_flags.lock().unwrap();
                            if flags.remove(path) {
                                continue;
                            }
                        }

                        // Determine which project folder was affected
                        if let Some(folder_name) =
                            get_project_folder_name(&vault, path)
                        {
                            affected_folders.insert(folder_name);
                        }
                    }

                    for folder_name in affected_folders {
                        if let Some(project) =
                            index::parse_single_project(&vault, &folder_name)
                        {
                            let _ = app.emit("vault:project-updated", &project);
                        }
                    }
                }
                Ok(Err(errors)) => {
                    eprintln!("Watcher errors: {:?}", errors);
                }
                Err(std::sync::mpsc::RecvTimeoutError::Timeout) => {
                    // Continue loop, check stop signal
                }
                Err(std::sync::mpsc::RecvTimeoutError::Disconnected) => {
                    break;
                }
            }
        }
    });

    Ok(())
}

/// Given a vault path and a file path, extract the project folder name
/// (the immediate subdirectory of the vault).
fn get_project_folder_name(vault: &Path, path: &Path) -> Option<String> {
    let relative = path.strip_prefix(vault).ok()?;
    let first_component = relative.components().next()?;
    let folder_name = first_component.as_os_str().to_string_lossy().to_string();

    // Skip hidden directories
    if folder_name.starts_with('.') {
        return None;
    }

    // Must be a directory in the vault
    if vault.join(&folder_name).is_dir() {
        Some(folder_name)
    } else {
        None
    }
}
