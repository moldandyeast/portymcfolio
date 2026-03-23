use std::fs;
use std::path::Path;

use crate::index;
use crate::types::FileEntry;

#[tauri::command]
pub fn get_file_list(vault_path: String, project_name: String) -> Result<Vec<FileEntry>, String> {
    let project_path = super::safe_project_path(&vault_path, &project_name)?;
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
    let project_path = super::safe_project_path(&vault_path, &project_name)?;
    let file_path = super::safe_file_path(&project_path, &filename)?;

    fs::remove_file(&file_path)
        .map_err(|e| format!("Failed to delete file: {}", e))
}

#[tauri::command]
pub fn copy_files_to_project(
    vault_path: String,
    project_name: String,
    source_paths: Vec<String>,
) -> Result<Vec<String>, String> {
    let project_dir = super::safe_project_path(&vault_path, &project_name)?;
    if !project_dir.is_dir() {
        return Err(format!("Project '{}' does not exist", project_name));
    }

    let mut copied = Vec::new();
    for src in &source_paths {
        let src_path = Path::new(src);
        if !src_path.exists() {
            continue;
        }

        if src_path.is_dir() {
            if let Ok(entries) = fs::read_dir(src_path) {
                for entry in entries.flatten() {
                    let entry_path = entry.path();
                    if entry_path.is_file() {
                        if let Some(name) = entry_path.file_name() {
                            let src_size = entry_path.metadata().map(|m| m.len()).unwrap_or(0);
                            if let Some(dest) = unique_filename(&project_dir, name.to_string_lossy().as_ref(), src_size) {
                                if fs::copy(&entry_path, &dest).is_ok() {
                                    if let Some(n) = dest.file_name() {
                                        copied.push(n.to_string_lossy().to_string());
                                    }
                                }
                            }
                        }
                    }
                }
            }
        } else if let Some(name) = src_path.file_name() {
            let src_size = src_path.metadata().map(|m| m.len()).unwrap_or(0);
            if let Some(dest) = unique_filename(&project_dir, name.to_string_lossy().as_ref(), src_size) {
                if fs::copy(src_path, &dest).is_ok() {
                    if let Some(n) = dest.file_name() {
                        copied.push(n.to_string_lossy().to_string());
                    }
                }
            }
        }
    }

    Ok(copied)
}

/// Returns None if the exact same file already exists (same name + same size), otherwise a unique path
fn unique_filename(dir: &Path, name: &str, src_size: u64) -> Option<std::path::PathBuf> {
    let dest = dir.join(name);
    if !dest.exists() {
        return Some(dest);
    }
    // Same name exists — check if it's the same file (same size)
    if let Ok(meta) = dest.metadata() {
        if meta.len() == src_size {
            return None; // Skip duplicate
        }
    }
    // Different file with same name — add suffix
    let stem = Path::new(name)
        .file_stem()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_default();
    let ext = Path::new(name)
        .extension()
        .map(|s| format!(".{}", s.to_string_lossy()))
        .unwrap_or_default();
    let mut i = 2;
    loop {
        let candidate = dir.join(format!("{}-{}{}", stem, i, ext));
        if !candidate.exists() {
            return Some(candidate);
        }
        i += 1;
    }
}

#[tauri::command]
pub fn open_in_finder(path: String) -> Result<(), String> {
    // Allow http/https URLs through directly; for filesystem paths require the path to exist
    if path.starts_with("http://") || path.starts_with("https://") {
        // Valid URL scheme — pass through to `open`
    } else if std::path::Path::new(&path).exists() {
        // Existing filesystem path — safe to open in Finder
    } else {
        return Err(format!("Invalid path: must be an http/https URL or an existing filesystem path"));
    }
    std::process::Command::new("open")
        .arg(&path)
        .spawn()
        .map_err(|e| format!("Failed to open in Finder: {}", e))?;
    Ok(())
}

#[tauri::command]
pub fn copy_file_to_clipboard(
    vault_path: String,
    project_name: String,
    filename: String,
) -> Result<(), String> {
    let project_path = super::safe_project_path(&vault_path, &project_name)?;
    let file_path = super::safe_file_path(&project_path, &filename)?;

    // Escape double quotes so a filename like foo"bar cannot break out of the
    // AppleScript string literal (osascript command injection).
    let path_str = file_path.to_string_lossy().replace('"', "\\\"");
    let script = format!(
        r#"
        use framework "AppKit"
        set thePath to "{}"
        set theURL to current application's NSURL's fileURLWithPath:thePath
        set thePasteboard to current application's NSPasteboard's generalPasteboard()
        thePasteboard's clearContents()
        thePasteboard's writeObjects:{{theURL}}
        "#,
        path_str
    );
    let output = std::process::Command::new("osascript")
        .arg("-e")
        .arg(&script)
        .output()
        .map_err(|e| format!("Failed to copy file: {}", e))?;

    if !output.status.success() {
        return Err(format!("osascript failed: {}", String::from_utf8_lossy(&output.stderr)));
    }
    Ok(())
}

