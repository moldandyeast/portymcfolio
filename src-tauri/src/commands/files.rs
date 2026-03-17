use std::fs;
use std::path::Path;

use crate::index;
use crate::types::FileEntry;

#[tauri::command]
pub fn get_file_list(vault_path: String, project_name: String) -> Result<Vec<FileEntry>, String> {
    let project_path = Path::new(&vault_path).join(&project_name);
    if !project_path.is_dir() {
        return Err(format!("Project '{}' does not exist", project_name));
    }
    Ok(index::list_files(&project_path))
}

#[tauri::command]
pub fn delete_file(
    vault_path: String,
    project_name: String,
    filename: String,
) -> Result<(), String> {
    let file_path = Path::new(&vault_path)
        .join(&project_name)
        .join(&filename);

    if !file_path.exists() {
        return Err(format!("File '{}' does not exist", filename));
    }

    fs::remove_file(&file_path)
        .map_err(|e| format!("Failed to delete file: {}", e))
}

#[tauri::command]
pub fn open_in_finder(path: String) -> Result<(), String> {
    std::process::Command::new("open")
        .arg(&path)
        .spawn()
        .map_err(|e| format!("Failed to open in Finder: {}", e))?;
    Ok(())
}
