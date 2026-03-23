pub mod vault;
pub mod readme;
pub mod files;
pub mod meta;

pub use vault::*;
pub use readme::*;
pub use files::*;
pub use meta::*;

use std::path::{Path, PathBuf};

/// Joins `vault_path` and `project_name`, then canonicalizes both the vault
/// root and the result, returning an error if the result does not reside
/// inside the vault.  This prevents path-traversal attacks where a crafted
/// `project_name` (e.g. `"../../etc"`) escapes the vault directory.
pub(super) fn safe_project_path(vault_path: &str, project_name: &str) -> Result<PathBuf, String> {
    let vault = Path::new(vault_path)
        .canonicalize()
        .map_err(|e| format!("Invalid vault path: {}", e))?;

    let joined = Path::new(vault_path).join(project_name);

    // The project directory may not exist yet (e.g. create_project), so we
    // canonicalize the parent and re-attach the final component instead.
    let canonical = if joined.exists() {
        joined
            .canonicalize()
            .map_err(|e| format!("Invalid project path: {}", e))?
    } else {
        let parent = joined
            .parent()
            .ok_or_else(|| "Project path has no parent".to_string())?
            .canonicalize()
            .map_err(|e| format!("Invalid project path: {}", e))?;
        let file_name = joined
            .file_name()
            .ok_or_else(|| "Project path has no file name".to_string())?;
        parent.join(file_name)
    };

    if !canonical.starts_with(&vault) {
        return Err(format!(
            "Access denied: '{}' is outside the vault",
            project_name
        ));
    }

    Ok(canonical)
}

/// Joins a filename to a project path and validates it stays within the project.
/// Prevents path traversal via crafted filenames like `../../secret.txt`.
pub(super) fn safe_file_path(project_path: &Path, filename: &str) -> Result<PathBuf, String> {
    let file_path = project_path.join(filename);
    let canonical = file_path
        .canonicalize()
        .map_err(|e| format!("Invalid file path: {}", e))?;
    if !canonical.starts_with(project_path) {
        return Err(format!("Access denied: '{}' is outside the project", filename));
    }
    Ok(canonical)
}
