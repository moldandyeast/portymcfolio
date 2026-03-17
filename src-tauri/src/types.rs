use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Project {
    pub folder_name: String,
    pub title: String,
    pub date: Option<String>,
    pub updated: Option<String>,
    pub status: String,
    pub tags: Vec<String>,
    pub links: Vec<String>,
    pub featured: Vec<String>,
    pub body: String,
    pub first_line: String,
    pub files: Vec<FileEntry>,
    pub extra_fields: serde_json::Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FileEntry {
    pub name: String,
    pub extension: String,
    pub size: u64,
    pub is_image: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VaultIndex {
    pub vault_path: String,
    pub projects: Vec<Project>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CacheEntry {
    pub folder_name: String,
    pub readme_mtime: u64,
    pub file_list_hash: String,
    pub project: Project,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VaultCache {
    pub entries: Vec<CacheEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LinkMeta {
    pub url: String,
    pub title: Option<String>,
    pub description: Option<String>,
    pub image: Option<String>,
    pub favicon: Option<String>,
}
