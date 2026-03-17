use std::fs;
use std::path::{Path, PathBuf};

use tauri::State;

use crate::watcher::WatcherState;

#[tauri::command]
pub fn read_readme(vault_path: String, project_name: String) -> Result<String, String> {
    let readme_path = Path::new(&vault_path)
        .join(&project_name)
        .join("README.md");

    fs::read_to_string(&readme_path)
        .map_err(|e| format!("Failed to read README.md: {}", e))
}

#[tauri::command]
pub fn write_readme(
    vault_path: String,
    project_name: String,
    content: String,
    state: State<'_, WatcherState>,
) -> Result<(), String> {
    let readme_path = Path::new(&vault_path)
        .join(&project_name)
        .join("README.md");

    // Set self-write flag so watcher ignores this change
    {
        let mut flags = state.self_write_flags.lock().unwrap();
        flags.insert(PathBuf::from(&readme_path));
    }

    fs::write(&readme_path, content)
        .map_err(|e| format!("Failed to write README.md: {}", e))
}
