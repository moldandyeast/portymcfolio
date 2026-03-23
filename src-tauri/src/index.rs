use std::collections::HashMap;
use std::fs;
use std::path::Path;
use std::time::UNIX_EPOCH;

use crate::types::{CacheEntry, FileEntry, Project, VaultCache, VaultIndex};

const IMAGE_EXTENSIONS: &[&str] = &["png", "jpg", "jpeg", "gif", "svg", "webp"];

fn is_image_extension(ext: &str) -> bool {
    IMAGE_EXTENSIONS.contains(&ext.to_lowercase().as_str())
}

pub fn list_files(project_path: &Path) -> Vec<FileEntry> {
    let entries = match fs::read_dir(project_path) {
        Ok(e) => e,
        Err(_) => return Vec::new(),
    };

    let mut files = Vec::new();
    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        let name = entry.file_name().to_string_lossy().to_string();
        if name.to_lowercase() == "readme.md" {
            continue;
        }
        let extension = path
            .extension()
            .map(|e| e.to_string_lossy().to_string())
            .unwrap_or_default();
        let size = entry.metadata().map(|m| m.len()).unwrap_or(0);
        let is_image = is_image_extension(&extension);
        files.push(FileEntry {
            name,
            extension,
            size,
            is_image,
        });
    }
    files.sort_by(|a, b| a.name.cmp(&b.name));
    files
}

fn compute_file_list_hash(files: &[FileEntry]) -> String {
    let mut parts: Vec<String> = files
        .iter()
        .map(|f| format!("{}:{}", f.name, f.size))
        .collect();
    parts.sort();
    parts.join("|")
}

fn get_readme_mtime(readme_path: &Path) -> u64 {
    readme_path
        .metadata()
        .and_then(|m| m.modified())
        .map(|t| t.duration_since(UNIX_EPOCH).unwrap_or_default().as_secs())
        .unwrap_or(0)
}

pub fn parse_readme(path: &Path) -> (serde_yaml::Value, String) {
    let content = match fs::read_to_string(path) {
        Ok(c) => c,
        Err(_) => return (serde_yaml::Value::Null, String::new()),
    };

    // Check for YAML frontmatter between --- markers
    if content.starts_with("---") {
        if let Some(end_idx) = content[3..].find("\n---") {
            let yaml_str = &content[3..3 + end_idx];
            let body = content[3 + end_idx + 4..].trim_start_matches('\n').to_string();
            match serde_yaml::from_str(yaml_str) {
                Ok(val) => return (val, body),
                Err(_) => {
                    // Malformed YAML: treat entire file as body
                    return (serde_yaml::Value::Null, content);
                }
            }
        }
    }

    // No frontmatter
    (serde_yaml::Value::Null, content)
}

fn titlecase(s: &str) -> String {
    s.replace(['-', '_'], " ")
        .split_whitespace()
        .map(|word| {
            let mut chars = word.chars();
            match chars.next() {
                Some(c) => {
                    let upper: String = c.to_uppercase().collect();
                    format!("{}{}", upper, chars.collect::<String>())
                }
                None => String::new(),
            }
        })
        .collect::<Vec<_>>()
        .join(" ")
}

fn yaml_string(val: &serde_yaml::Value, key: &str) -> Option<String> {
    val.get(key).and_then(|v| match v {
        serde_yaml::Value::String(s) => Some(s.clone()),
        _ => Some(format!("{}", serde_yaml::to_string(v).unwrap_or_default()).trim().to_string()),
    })
}

fn yaml_string_vec(val: &serde_yaml::Value, key: &str) -> Vec<String> {
    match val.get(key) {
        Some(serde_yaml::Value::Sequence(seq)) => seq
            .iter()
            .filter_map(|v| match v {
                serde_yaml::Value::String(s) => Some(s.clone()),
                _ => None,
            })
            .collect(),
        _ => Vec::new(),
    }
}

fn build_project(
    folder_name: &str,
    frontmatter: &serde_yaml::Value,
    body: &str,
    files: Vec<FileEntry>,
) -> Project {
    let title = yaml_string(frontmatter, "title")
        .unwrap_or_else(|| titlecase(folder_name));
    let date = yaml_string(frontmatter, "date");
    let updated = yaml_string(frontmatter, "updated");
    let status = yaml_string(frontmatter, "status").unwrap_or_else(|| "draft".to_string());
    let tags = yaml_string_vec(frontmatter, "tags");
    let links = yaml_string_vec(frontmatter, "links");
    let featured = yaml_string_vec(frontmatter, "featured");

    let first_line = body
        .lines()
        .find(|l| !l.trim().is_empty())
        .unwrap_or("")
        .to_string();

    // Collect extra fields (fields not in the known set)
    let known_keys = ["title", "date", "updated", "status", "tags", "links", "featured"];
    let extra_fields = if let serde_yaml::Value::Mapping(map) = frontmatter {
        let mut extra = serde_json::Map::new();
        for (k, v) in map {
            if let serde_yaml::Value::String(key) = k {
                if !known_keys.contains(&key.as_str()) {
                    if let Ok(json_val) = serde_json::to_value(v) {
                        extra.insert(key.clone(), json_val);
                    }
                }
            }
        }
        serde_json::Value::Object(extra)
    } else {
        serde_json::Value::Object(serde_json::Map::new())
    };

    Project {
        folder_name: folder_name.to_string(),
        title,
        date,
        updated,
        status,
        tags,
        links,
        featured,
        body: body.to_string(),
        first_line,
        files,
        extra_fields,
    }
}

fn load_cache(vault_path: &Path) -> VaultCache {
    let cache_path = vault_path.join(".porty-cache.json");
    if let Ok(data) = fs::read_to_string(&cache_path) {
        serde_json::from_str(&data).unwrap_or(VaultCache {
            entries: Vec::new(),
        })
    } else {
        VaultCache {
            entries: Vec::new(),
        }
    }
}

fn save_cache(vault_path: &Path, cache: &VaultCache) {
    let cache_path = vault_path.join(".porty-cache.json");
    if let Ok(data) = serde_json::to_string_pretty(cache) {
        let _ = fs::write(cache_path, data);
    }
}

pub fn parse_vault(vault_path: &Path) -> Result<VaultIndex, String> {
    if !vault_path.is_dir() {
        return Err(format!("Vault path does not exist: {}", vault_path.display()));
    }

    let cache = load_cache(vault_path);
    let mut cache_map: HashMap<String, CacheEntry> = cache
        .entries
        .into_iter()
        .map(|e| (e.folder_name.clone(), e))
        .collect();

    let mut projects = Vec::new();
    let mut new_cache_entries = Vec::new();

    let entries = fs::read_dir(vault_path)
        .map_err(|e| format!("Failed to read vault directory: {}", e))?;

    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_dir() {
            continue;
        }
        let folder_name = entry.file_name().to_string_lossy().to_string();
        // Skip hidden directories
        if folder_name.starts_with('.') {
            continue;
        }

        // Find whichever README variant exists (case-insensitive)
        let readme_path = ["README.md", "readme.md"]
            .iter()
            .map(|name| path.join(name))
            .find(|p| p.exists());
        let readme_path = match readme_path {
            Some(p) => p,
            None => continue,
        };

        let files = list_files(&path);
        let readme_mtime = get_readme_mtime(&readme_path);
        let file_list_hash = compute_file_list_hash(&files);

        // Check cache
        if let Some(cached) = cache_map.remove(&folder_name) {
            if cached.readme_mtime == readme_mtime && cached.file_list_hash == file_list_hash {
                // Cache hit — use cached project but update files (they might have different metadata)
                let mut project = cached.project.clone();
                project.files = files;
                projects.push(project.clone());
                new_cache_entries.push(CacheEntry {
                    folder_name: folder_name.clone(),
                    readme_mtime,
                    file_list_hash,
                    project,
                });
                continue;
            }
        }

        // Parse fresh
        let (frontmatter, body) = parse_readme(&readme_path);
        let project = build_project(&folder_name, &frontmatter, &body, files);
        projects.push(project.clone());
        new_cache_entries.push(CacheEntry {
            folder_name: folder_name.clone(),
            readme_mtime,
            file_list_hash,
            project,
        });
    }

    // Sort projects by folder name
    projects.sort_by(|a, b| a.folder_name.cmp(&b.folder_name));

    let new_cache = VaultCache {
        entries: new_cache_entries,
    };
    save_cache(vault_path, &new_cache);

    Ok(VaultIndex {
        vault_path: vault_path.to_string_lossy().to_string(),
        projects,
    })
}

/// Parse a single project directory. Used by the watcher to re-parse one project.
pub fn parse_single_project(vault_path: &Path, folder_name: &str) -> Option<Project> {
    let project_path = vault_path.join(folder_name);
    if !project_path.is_dir() {
        return None;
    }
    // Find whichever README variant exists (case-insensitive)
    let readme_path = ["README.md", "readme.md"]
        .iter()
        .map(|name| project_path.join(name))
        .find(|p| p.exists())?;
    let files = list_files(&project_path);
    let (frontmatter, body) = parse_readme(&readme_path);
    Some(build_project(folder_name, &frontmatter, &body, files))
}
