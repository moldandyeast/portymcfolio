export interface Project {
  folder_name: string;
  title: string;
  date: string | null;
  updated: string | null;
  status: string;
  tags: string[];
  links: string[];
  featured: string[];
  body: string;
  first_line: string;
  files: FileEntry[];
  extra_fields: Record<string, unknown>;
}

export interface FileEntry {
  name: string;
  extension: string;
  size: number;
  is_image: boolean;
}

export interface VaultIndex {
  vault_path: string;
  projects: Project[];
}

export interface LinkMeta {
  url: string;
  title: string | null;
  description: string | null;
  image: string | null;
  favicon: string | null;
}

export type Screen = 'overview' | 'project' | 'settings';
export type ProjectTab = 'doc' | 'canvas' | 'carousel' | 'grid' | 'links' | 'edit';
export type OverviewMode = 'list' | 'graph';
export type SortField = 'updated' | 'date' | 'title' | 'status';
export type SortDir = 'asc' | 'desc';
export type GraphLayout = 'force' | 'cluster';
export type Theme = 'light' | 'dark' | 'system';
