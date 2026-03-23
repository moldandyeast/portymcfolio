use std::fs;
use std::path::Path;

use tauri::AppHandle;
use tauri_plugin_dialog::DialogExt;

use crate::index;
use crate::types::{Project, VaultIndex};

#[tauri::command]
pub async fn select_vault(app: AppHandle) -> Result<String, String> {
    let folder = app
        .dialog()
        .file()
        .blocking_pick_folder();

    match folder {
        Some(file_path) => {
            let path_buf: std::path::PathBuf = file_path
                .try_into()
                .map_err(|e: tauri_plugin_fs::Error| format!("Invalid path: {}", e))?;
            Ok(path_buf.to_string_lossy().to_string())
        }
        None => Err("No folder selected".to_string()),
    }
}

#[tauri::command]
pub fn list_projects(vault_path: String) -> Result<VaultIndex, String> {
    let path = Path::new(&vault_path);
    index::parse_vault(path)
}

#[tauri::command]
pub fn create_project(vault_path: String, name: String) -> Result<Project, String> {
    let project_path = super::safe_project_path(&vault_path, &name)?;

    if project_path.exists() {
        return Err(format!("Project '{}' already exists", name));
    }

    fs::create_dir_all(&project_path)
        .map_err(|e| format!("Failed to create project directory: {}", e))?;

    let today = chrono_today();
    let readme_content = format!(
        "---\ntitle: \"{}\"\ndate: \"{}\"\nstatus: draft\ntags: []\nlinks: []\nfeatured: []\n---\n",
        name, today
    );

    fs::write(project_path.join("README.md"), &readme_content)
        .map_err(|e| format!("Failed to write README.md: {}", e))?;

    // Parse the newly created project
    index::parse_single_project(Path::new(&vault_path), &name)
        .ok_or_else(|| "Failed to parse created project".to_string())
}

#[tauri::command]
pub fn rename_project(
    vault_path: String,
    old_name: String,
    new_name: String,
) -> Result<Project, String> {
    let vault = Path::new(&vault_path);
    let old_path = super::safe_project_path(&vault_path, &old_name)?;
    let new_path = super::safe_project_path(&vault_path, &new_name)?;

    if !old_path.exists() {
        return Err(format!("Project '{}' does not exist", old_name));
    }
    if new_path.exists() {
        return Err(format!("Project '{}' already exists", new_name));
    }

    fs::rename(&old_path, &new_path)
        .map_err(|e| format!("Failed to rename project: {}", e))?;

    index::parse_single_project(vault, &new_name)
        .ok_or_else(|| "Failed to parse renamed project".to_string())
}

#[tauri::command]
pub fn delete_project(vault_path: String, name: String) -> Result<(), String> {
    let project_path = super::safe_project_path(&vault_path, &name)?;

    if !project_path.exists() {
        return Err(format!("Project '{}' does not exist", name));
    }

    fs::remove_dir_all(&project_path)
        .map_err(|e| format!("Failed to delete project: {}", e))
}

fn chrono_today() -> String {
    // Simple ISO date without pulling in chrono crate
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    // Convert epoch seconds to date
    let days = now / 86400;
    let mut y = 1970i64;
    let mut remaining_days = days as i64;

    loop {
        let days_in_year = if is_leap_year(y) { 366 } else { 365 };
        if remaining_days < days_in_year {
            break;
        }
        remaining_days -= days_in_year;
        y += 1;
    }

    let month_days = if is_leap_year(y) {
        [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    } else {
        [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    };

    let mut m = 0;
    for (i, &md) in month_days.iter().enumerate() {
        if remaining_days < md {
            m = i + 1;
            break;
        }
        remaining_days -= md;
    }

    let d = remaining_days + 1;
    format!("{:04}-{:02}-{:02}", y, m, d)
}

fn is_leap_year(y: i64) -> bool {
    (y % 4 == 0 && y % 100 != 0) || y % 400 == 0
}
