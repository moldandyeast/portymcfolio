# DesignVault Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a local-first Tauri v2 desktop app for organizing design work into structured project folders with markdown context, graph view, and search.

**Architecture:** Tauri v2 Rust backend handles filesystem operations (read/write markdown, manage files, watch for changes, cache index). React frontend with Zustand store renders three screens: overview (list + graph + search), editor (CodeMirror 6 + file panel), view (rendered markdown + embeds). IPC bridge connects them.

**Tech Stack:** Tauri v2, React, TypeScript, Tailwind CSS, CodeMirror 6, D3.js, MiniSearch, Zustand, unified (remark + rehype), gray-matter

**Spec:** `docs/superpowers/specs/2026-03-16-designvault-design.md`

---

## File Structure

### Rust Backend (`src-tauri/`)

```
src-tauri/
  Cargo.toml
  tauri.conf.json
  capabilities/
    default.json                    # IPC permissions
  src/
    main.rs                         # Tauri app entry, register commands
    commands/
      mod.rs                        # Re-exports
      vault.rs                      # select_vault, list_projects, create_project, rename_project, delete_project
      readme.rs                     # read_readme, write_readme
      files.rs                      # get_file_list, delete_file, open_in_finder
      meta.rs                       # fetch_link_meta (OG metadata fetcher)
    watcher.rs                      # File watcher with debounce + self-write suppression
    index.rs                        # Vault index: parse READMEs, build file manifests, cache read/write
    types.rs                        # Shared types: Project, VaultIndex, FileEntry, LinkMeta
```

### React Frontend (`src/`)

```
src/
  main.tsx                          # React entry
  App.tsx                           # Router: overview | editor | view
  store.ts                          # Zustand store: vault index, current project, UI state
  types.ts                          # TypeScript types matching Rust types
  ipc.ts                            # Thin wrappers around Tauri invoke() calls
  search.ts                         # MiniSearch setup, index build, query

  components/
    TopBar.tsx                      # Shared top bar: back, title, edit/view toggle
    TagPills.tsx                    # Reusable tag pill component (filter bar + metadata)
    StatusBadge.tsx                 # Colored status badge
    FileIcon.tsx                    # Type-based file icon
    ImageLightbox.tsx               # Full-screen image overlay

  screens/
    overview/
      Overview.tsx                  # Main overview screen: top bar + tag filter + list/graph toggle
      ProjectList.tsx               # Project rows with thumbnail, title, tags, status, date
      ProjectRow.tsx                # Single project row
      GraphView.tsx                 # D3 force-directed graph
      SearchModal.tsx               # Cmd+K search overlay
      NewProjectDialog.tsx          # Name input dialog for new project

    editor/
      Editor.tsx                    # Split layout: markdown editor + file panel
      FrontmatterBar.tsx            # Inline frontmatter editing (status, tags, links)
      MarkdownEditor.tsx            # CodeMirror 6 setup with iA Writer styling
      LinkAutocomplete.tsx          # [[ project picker dropdown
      FilePanel.tsx                 # File grid with drop zone + featured toggles
      FileCard.tsx                  # Single file card with star toggle

    view/
      View.tsx                      # Rendered project view
      MetadataBar.tsx               # Status, tags, dates, linked projects
      MarkdownRenderer.tsx          # unified pipeline: remark → rehype → React
      FeaturedGallery.tsx           # Featured files gallery
      LinkCard.tsx                  # Rich URL card with OG metadata
      BacklinksSection.tsx          # "Linked from" list

  styles/
    editor.css                      # iA Writer-inspired CodeMirror theme
```

---

## Chunk 1: Tauri Scaffold + Rust Backend Core

### Task 1: Project scaffold

**Files:**
- Create: entire `src-tauri/` and `src/` directory structure

- [ ] **Step 1: Create Tauri v2 project**

```bash
cd /Users/rm/Documents/designvault
npm create tauri-app@latest . -- --template react-ts --manager npm
```

If the directory isn't empty, init in a temp dir and move files. The key output is:
- `src-tauri/` with `Cargo.toml`, `tauri.conf.json`, `src/main.rs`
- `src/` with React + TypeScript boilerplate
- `package.json` with tauri scripts

- [ ] **Step 2: Install frontend dependencies**

```bash
npm install zustand @codemirror/state @codemirror/view @codemirror/lang-markdown @codemirror/language gray-matter minisearch d3 unified remark-parse remark-rehype rehype-react rehype-raw
npm install -D @types/d3 tailwindcss @tailwindcss/typography postcss autoprefixer
```

- [ ] **Step 3: Configure Tailwind**

Set up `tailwind.config.js` with content paths and the typography plugin. Add Tailwind directives to the main CSS file.

- [ ] **Step 4: Verify it builds and runs**

```bash
npm run tauri dev
```

Expected: blank Tauri window opens with React default page.

- [ ] **Step 5: Commit**

```bash
git init && git add -A && git commit -m "chore: scaffold Tauri v2 + React + TypeScript project"
```

---

### Task 2: Rust types and vault index

**Files:**
- Create: `src-tauri/src/types.rs`
- Create: `src-tauri/src/index.rs`
- Modify: `src-tauri/src/main.rs`

- [ ] **Step 1: Define Rust types**

`src-tauri/src/types.rs`:
```rust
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
    pub body: String,              // full markdown body for search
    pub first_line: String,        // first line of body for overview description
    pub files: Vec<FileEntry>,
    pub extra_fields: serde_json::Value, // freeform YAML fields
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
```

- [ ] **Step 2: Implement vault index parser**

`src-tauri/src/index.rs` — the core function:
- `parse_vault(vault_path: &Path) -> Result<VaultIndex>`:
  - Read `.designvault-cache.json` if it exists
  - List subdirectories
  - For each subdir: check if README.md exists, compare mtime + file list against cache
  - If stale or uncached: parse README.md (split frontmatter YAML from body using `---` delimiter), list files
  - Build `Project` struct with defaults for missing fields (title from folder name titlecased, status "draft", etc.)
  - Handle malformed YAML: if parsing fails, treat entire file as body with empty frontmatter
  - Write updated cache back to `.designvault-cache.json`
  - Return `VaultIndex`

Use `serde_yaml` for YAML parsing. For mtime, use `std::fs::metadata().modified()`.

For `file_list_hash`: sort filenames, join with newlines, hash with a simple algorithm (e.g., concatenate names+sizes as a string — no need for cryptographic hash).

- [ ] **Step 3: Wire into main.rs**

Add `mod types; mod index;` to `main.rs`.

- [ ] **Step 4: Add serde_yaml and serde_json to Cargo.toml**

```toml
[dependencies]
serde = { version = "1", features = ["derive"] }
serde_json = "1"
serde_yaml = "0.9"
```

- [ ] **Step 5: Verify it compiles**

```bash
cd src-tauri && cargo check
```

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "feat: add Rust types and vault index parser with cache"
```

---

### Task 3: IPC commands — vault and project operations

**Files:**
- Create: `src-tauri/src/commands/mod.rs`
- Create: `src-tauri/src/commands/vault.rs`
- Create: `src-tauri/src/commands/readme.rs`
- Create: `src-tauri/src/commands/files.rs`
- Create: `src-tauri/capabilities/default.json`
- Modify: `src-tauri/src/main.rs`

- [ ] **Step 1: Implement vault commands**

`src-tauri/src/commands/vault.rs`:
- `select_vault()` — open native folder picker dialog via `tauri::api::dialog`, return path
- `list_projects(vault_path: String)` — call `index::parse_vault`, return `VaultIndex`
- `create_project(vault_path: String, name: String)` — create subfolder, write template README.md with frontmatter (title from name, date today, status draft), return `Project`
- `rename_project(vault_path: String, old_name: String, new_name: String)` — rename folder, re-parse, return updated `Project`
- `delete_project(vault_path: String, name: String)` — `std::fs::remove_dir_all`, return success

- [ ] **Step 2: Implement readme commands**

`src-tauri/src/commands/readme.rs`:
- `read_readme(vault_path: String, project_name: String)` — read file, return full string
- `write_readme(vault_path: String, project_name: String, content: String)` — write file, set self-write flag (for watcher, which comes in Task 5)

- [ ] **Step 3: Implement file commands**

`src-tauri/src/commands/files.rs`:
- `get_file_list(vault_path: String, project_name: String)` — list files in project dir (excluding README.md), return `Vec<FileEntry>`
- `delete_file(vault_path: String, project_name: String, filename: String)` — remove file, return success
- `open_in_finder(path: String)` — use `open::that()` or `std::process::Command::new("open")`

- [ ] **Step 4: Register all commands in main.rs**

```rust
fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            commands::vault::select_vault,
            commands::vault::list_projects,
            commands::vault::create_project,
            commands::vault::rename_project,
            commands::vault::delete_project,
            commands::readme::read_readme,
            commands::readme::write_readme,
            commands::files::get_file_list,
            commands::files::delete_file,
            commands::files::open_in_finder,
        ])
        .run(tauri::generate_context!())
        .expect("error running app");
}
```

- [ ] **Step 5: Configure Tauri capabilities**

`src-tauri/capabilities/default.json` — declare permissions for all commands, dialog plugin, shell plugin (for open_in_finder), fs plugin.

- [ ] **Step 6: Verify it compiles**

```bash
cd src-tauri && cargo check
```

- [ ] **Step 7: Commit**

```bash
git add -A && git commit -m "feat: add IPC commands for vault, readme, and file operations"
```

---

### Task 4: Frontend foundation — store, types, IPC wrappers

**Files:**
- Create: `src/types.ts`
- Create: `src/store.ts`
- Create: `src/ipc.ts`
- Modify: `src/App.tsx`
- Modify: `src/main.tsx`

- [ ] **Step 1: Define TypeScript types**

`src/types.ts` — mirror the Rust types:
```typescript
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

export type Screen = 'overview' | 'editor' | 'view';
export type OverviewMode = 'list' | 'graph';
export type SortField = 'updated' | 'date' | 'title' | 'status';
```

- [ ] **Step 2: Create Zustand store**

`src/store.ts`:
```typescript
import { create } from 'zustand';
import type { Project, VaultIndex, Screen, OverviewMode, SortField } from './types';

interface AppState {
  // Vault
  vaultPath: string | null;
  recentVaults: string[];
  projects: Project[];

  // Navigation
  screen: Screen;
  currentProject: string | null; // folder_name

  // Overview state
  overviewMode: OverviewMode;
  sortField: SortField;
  activeTags: string[];
  searchQuery: string;
  searchOpen: boolean;

  // Actions
  setVault: (path: string, projects: Project[]) => void;
  setScreen: (screen: Screen) => void;
  openProject: (folderName: string, mode: Screen) => void;
  goHome: () => void;
  setOverviewMode: (mode: OverviewMode) => void;
  setSortField: (field: SortField) => void;
  toggleTag: (tag: string) => void;
  setSearchOpen: (open: boolean) => void;
  setSearchQuery: (query: string) => void;
  updateProject: (project: Project) => void;
  removeProject: (folderName: string) => void;
  addProject: (project: Project) => void;
}
```

Implement all actions. `setVault` stores path in `localStorage` for recent vaults. `openProject` sets `currentProject` and `screen`. `toggleTag` adds/removes from `activeTags`. `updateProject` replaces the project in the array by `folder_name`.

- [ ] **Step 3: Create IPC wrappers**

`src/ipc.ts` — thin async wrappers around `invoke()`:
```typescript
import { invoke } from '@tauri-apps/api/core';
import type { Project, VaultIndex, FileEntry, LinkMeta } from './types';

export const ipc = {
  selectVault: () => invoke<string>('select_vault'),
  listProjects: (vaultPath: string) => invoke<VaultIndex>('list_projects', { vaultPath }),
  createProject: (vaultPath: string, name: string) => invoke<Project>('create_project', { vaultPath, name }),
  renameProject: (vaultPath: string, oldName: string, newName: string) => invoke<Project>('rename_project', { vaultPath, oldName, newName }),
  deleteProject: (vaultPath: string, name: string) => invoke<void>('delete_project', { vaultPath, name }),
  readReadme: (vaultPath: string, projectName: string) => invoke<string>('read_readme', { vaultPath, projectName }),
  writeReadme: (vaultPath: string, projectName: string, content: string) => invoke<void>('write_readme', { vaultPath, projectName, content }),
  getFileList: (vaultPath: string, projectName: string) => invoke<FileEntry[]>('get_file_list', { vaultPath, projectName }),
  deleteFile: (vaultPath: string, projectName: string, filename: string) => invoke<void>('delete_file', { vaultPath, projectName, filename }),
  openInFinder: (path: string) => invoke<void>('open_in_finder', { path }),
  fetchLinkMeta: (url: string) => invoke<LinkMeta>('fetch_link_meta', { url }),
};
```

- [ ] **Step 4: Set up App.tsx with routing**

`src/App.tsx` — reads `screen` from store, renders the appropriate screen component. For now, placeholder divs for each screen.

```typescript
function App() {
  const screen = useAppStore(s => s.screen);
  const vaultPath = useAppStore(s => s.vaultPath);

  // On mount: check localStorage for last vault, load it
  // If no vault: show vault picker

  switch (screen) {
    case 'overview': return <div>Overview (TODO)</div>;
    case 'editor': return <div>Editor (TODO)</div>;
    case 'view': return <div>View (TODO)</div>;
  }
}
```

- [ ] **Step 5: Verify it runs**

```bash
npm run tauri dev
```

Expected: app opens, shows "Overview (TODO)" or vault picker.

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "feat: add TypeScript types, Zustand store, IPC wrappers, and app shell"
```

---

### Task 5: File watcher

**Files:**
- Create: `src-tauri/src/watcher.rs`
- Modify: `src-tauri/src/main.rs`
- Modify: `src-tauri/Cargo.toml`

- [ ] **Step 1: Implement watcher module**

`src-tauri/src/watcher.rs`:
- Uses the `notify` crate (add to Cargo.toml)
- `start_watcher(app_handle: AppHandle, vault_path: String)`:
  - Creates a `RecommendedWatcher` watching the vault path recursively
  - Maintains a `self_write_flags: Arc<Mutex<HashSet<(PathBuf, u64)>>>` — shared with write commands
  - On event: debounce 100ms (collect events, process after silence), check self-write flag, if not self-originated:
    - Determine which project folder was affected
    - Re-parse that project's README.md and file list
    - Emit `vault:project-updated` event to frontend with the updated `Project`
  - Expose `set_self_write(path: PathBuf)` to be called by `write_readme`

- [ ] **Step 2: Wire watcher into app startup**

In `main.rs`, after the app starts, subscribe to a `subscribe_watcher` command that starts the watcher for the current vault.

- [ ] **Step 3: Listen for watcher events on frontend**

In `src/App.tsx` or a hook, listen for `vault:project-updated` Tauri events and call `store.updateProject()`.

- [ ] **Step 4: Verify**

```bash
npm run tauri dev
```

Open a vault. Externally edit a README.md in the vault. The frontend should receive the update.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: add file watcher with debounce and self-write suppression"
```

---

## Chunk 2: Editor Screen

### Task 6: Editor layout and CodeMirror setup

**Files:**
- Create: `src/screens/editor/Editor.tsx`
- Create: `src/screens/editor/MarkdownEditor.tsx`
- Create: `src/styles/editor.css`
- Modify: `src/App.tsx`

- [ ] **Step 1: Create Editor screen shell**

`src/screens/editor/Editor.tsx` — split layout:
- Left pane (flex: 1): FrontmatterBar (Task 7) + MarkdownEditor
- Right pane (w-64): FilePanel (Task 8)
- Top bar: back button, project title, Edit/View toggle

On mount: call `ipc.readReadme()` for the current project, parse frontmatter with gray-matter, pass body to editor and frontmatter to the bar.

- [ ] **Step 2: Create CodeMirror markdown editor**

`src/screens/editor/MarkdownEditor.tsx`:
- Initialize CodeMirror 6 with `@codemirror/lang-markdown`
- iA Writer-inspired styling in `src/styles/editor.css`: monospace font (JetBrains Mono or SF Mono), 1.7 line height, max-width 680px centered, dark theme (#1a1a1a background, #e0e0e0 text)
- On change: debounce 300ms, recombine frontmatter + body, call `ipc.writeReadme()`
- Accept `value` prop and `onChange` callback

- [ ] **Step 3: Wire into App.tsx**

Replace the editor placeholder with `<Editor />`. When `screen === 'editor'`, render it.

- [ ] **Step 4: Verify**

```bash
npm run tauri dev
```

Create a project, open it in editor mode. Type markdown. Verify it saves to disk (check the README.md file).

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: add editor screen with CodeMirror 6 markdown editor"
```

---

### Task 7: Frontmatter bar

**Files:**
- Create: `src/screens/editor/FrontmatterBar.tsx`
- Create: `src/components/TagPills.tsx`
- Create: `src/components/StatusBadge.tsx`

- [ ] **Step 1: Create StatusBadge component**

`src/components/StatusBadge.tsx`:
- Renders a colored pill based on status value
- Color map: draft (amber), in-progress (blue), review (purple), shipped (green), paused (gray), archived (gray). Unknown = neutral.
- Clickable: opens a dropdown with the 6 common values. On select, fires `onChange` callback.

- [ ] **Step 2: Create TagPills component**

`src/components/TagPills.tsx`:
- Renders an array of tag pills with "x" buttons to remove
- A "+ tag" button at the end opens a small text input. Enter to add.
- Props: `tags: string[]`, `onChange: (tags: string[]) => void`

- [ ] **Step 3: Create FrontmatterBar component**

`src/screens/editor/FrontmatterBar.tsx`:
- Receives parsed frontmatter as props
- Renders: status (StatusBadge), tags (TagPills), links (pills showing project titles resolved from the vault index, with a `[[ add link` button)
- On any change: calls parent's `onFrontmatterChange` which recombines and saves

- [ ] **Step 4: Verify**

Open a project in editor. Change status via dropdown. Add/remove tags. Verify changes persist to the README.md frontmatter on disk.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: add frontmatter bar with status, tags, and links editing"
```

---

### Task 8: File panel with drag-and-drop and featured toggle

**Files:**
- Create: `src/screens/editor/FilePanel.tsx`
- Create: `src/screens/editor/FileCard.tsx`
- Create: `src/components/FileIcon.tsx`

- [ ] **Step 1: Create FileIcon component**

`src/components/FileIcon.tsx`:
- Returns an appropriate icon/emoji based on file extension
- Images: small preview, Design files (.fig, .sketch, .xd): design icon, PDF: doc icon, Video: play icon, Other: generic file icon

- [ ] **Step 2: Create FileCard component**

`src/screens/editor/FileCard.tsx`:
- Renders a file in the grid: image thumbnail (if image, via `<img>` with CSS object-fit contain, lazy loaded with `loading="lazy"`) or FileIcon + filename
- Star toggle in top-right corner: filled blue star if featured, outline gray star if not
- On star click: fires `onToggleFeatured(filename)` callback
- On click (non-star): if image, fire `onPreview(filename)`. Otherwise, call `ipc.openInFinder()` for the file.
- On right-click: show context menu with "Delete file" option

- [ ] **Step 3: Create FilePanel component**

`src/screens/editor/FilePanel.tsx`:
- Drop zone at top: `onDragOver`/`onDrop` handlers. On drop:
  - Read dropped files via `DataTransfer`
  - Copy each file into the project folder via Tauri's `fs` API (or a new IPC command `copy_files`)
  - Handle filename collisions by appending `-2`, `-3` etc.
  - If a folder is dropped, flatten its contents
  - Refresh file list after copy
- 2-column grid of FileCard components
- File count in header
- Featured files have blue border (via CSS class based on `featured` array check)

- [ ] **Step 4: Wire featured toggle to frontmatter**

When a star is toggled: update the `featured` array in frontmatter, save README.md. The order of `featured` is append-on-star (new items go to end).

- [ ] **Step 5: Verify**

Open editor. Drop files onto the panel. Toggle stars. Verify `featured` array in README.md updates. Verify images show thumbnails.

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "feat: add file panel with drag-and-drop, thumbnails, and featured toggle"
```

---

## Chunk 3: Overview Screen

### Task 9: Overview list view

**Files:**
- Create: `src/screens/overview/Overview.tsx`
- Create: `src/screens/overview/ProjectList.tsx`
- Create: `src/screens/overview/ProjectRow.tsx`
- Create: `src/screens/overview/NewProjectDialog.tsx`
- Modify: `src/App.tsx`

- [ ] **Step 1: Create ProjectRow component**

`src/screens/overview/ProjectRow.tsx`:
- Renders: thumbnail (first featured file as `<img>`, or colored placeholder), title, first_line as description (truncated), tag pills, status badge, updated date
- On click: `store.openProject(folder_name, 'view')`
- Thumbnail loaded lazily with intersection observer

- [ ] **Step 2: Create ProjectList component**

`src/screens/overview/ProjectList.tsx`:
- Takes projects array from store
- Applies tag filters (AND logic): if `activeTags` is non-empty, only show projects that have ALL active tags
- Applies sorting by `sortField`: compare dates as strings (ISO format), titles alphabetically, status alphabetically
- Renders ProjectRow for each project

- [ ] **Step 3: Create NewProjectDialog**

`src/screens/overview/NewProjectDialog.tsx`:
- Small modal/dialog with a single text input for project name
- On submit: `ipc.createProject(vaultPath, name)`, then `store.addProject(result)`, then `store.openProject(name, 'editor')`

- [ ] **Step 4: Create Overview screen**

`src/screens/overview/Overview.tsx`:
- Top bar: vault path + "change vault" link, List/Graph toggle buttons, search trigger (`Cmd+K`), "+ New" button
- Tag filter bar: collect all unique tags from all projects, render as pills, clicking toggles in store
- Sort controls: small dropdown or buttons for updated/date/title/status
- Main area: if `overviewMode === 'list'` render ProjectList, else render GraphView placeholder
- Empty state: if no projects, show centered message with "+ New" button
- First launch: if no vault path, automatically trigger `ipc.selectVault()`

- [ ] **Step 5: Wire into App.tsx**

Replace overview placeholder. Add `useEffect` to load vault on mount (check localStorage for recent vault, load if found).

- [ ] **Step 6: Verify**

```bash
npm run tauri dev
```

Select a vault (create a test vault with a couple projects manually). Verify list renders. Create a new project. Filter by tags. Sort.

- [ ] **Step 7: Commit**

```bash
git add -A && git commit -m "feat: add overview screen with project list, tag filtering, sorting, and new project dialog"
```

---

### Task 10: Search

**Files:**
- Create: `src/search.ts`
- Create: `src/screens/overview/SearchModal.tsx`
- Modify: `src/screens/overview/Overview.tsx`

- [ ] **Step 1: Set up MiniSearch**

`src/search.ts`:
```typescript
import MiniSearch from 'minisearch';
import type { Project } from './types';

let searchIndex: MiniSearch<Project>;

export function buildSearchIndex(projects: Project[]) {
  searchIndex = new MiniSearch({
    fields: ['title', 'tags', 'status', 'body'],
    storeFields: ['folder_name', 'title', 'first_line', 'status'],
    searchOptions: {
      boost: { title: 3, tags: 2, status: 1, body: 1 },
      prefix: true,
      fuzzy: 0.2,
    },
  });
  searchIndex.addAll(projects.map((p, i) => ({ ...p, id: i, tags: p.tags.join(' ') })));
}

export function search(query: string) {
  if (!searchIndex || !query.trim()) return [];
  return searchIndex.search(query);
}

export function updateSearchIndex(oldProject: Project | null, newProject: Project) {
  // Remove old, add new for incremental updates
}
```

- [ ] **Step 2: Create SearchModal**

`src/screens/overview/SearchModal.tsx`:
- Overlay triggered by `Cmd+K` (register keyboard shortcut in Overview)
- Text input with results below, updating as you type
- Each result shows title, first_line, status
- Enter or click navigates to the project
- Escape closes

- [ ] **Step 3: Wire search into overview**

In Overview, call `buildSearchIndex` when projects load. Register `Cmd+K` handler to open modal. Rebuild index when projects change (watcher events).

- [ ] **Step 4: Verify**

Open overview with multiple projects. Press Cmd+K. Type a search query. Verify results appear and navigation works.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: add Cmd+K search with MiniSearch across all projects"
```

---

## Chunk 4: View Screen + Links

### Task 11: View screen with markdown rendering

**Files:**
- Create: `src/screens/view/View.tsx`
- Create: `src/screens/view/MetadataBar.tsx`
- Create: `src/screens/view/MarkdownRenderer.tsx`
- Create: `src/screens/view/FeaturedGallery.tsx`
- Create: `src/components/ImageLightbox.tsx`
- Modify: `src/App.tsx`

- [ ] **Step 1: Create MarkdownRenderer**

`src/screens/view/MarkdownRenderer.tsx`:
- unified pipeline: `remark-parse` → `remark-rehype` (allow dangerous HTML) → `rehype-react`
- Custom component overrides:
  - `a` tags: if href starts with `../`, render as project link pill (clickable, navigates within app). Otherwise render as normal link.
  - `img` tags: resolve src relative to project folder, render with proper sizing

- [ ] **Step 2: Create FeaturedGallery**

`src/screens/view/FeaturedGallery.tsx`:
- Takes `featured` array and `vaultPath` + `projectName`
- Renders featured images in a responsive grid (1 image: full width, 2: side by side, 3+: grid)
- Non-image featured files render as icon + filename cards
- Click image: open lightbox

- [ ] **Step 3: Create ImageLightbox**

`src/components/ImageLightbox.tsx`:
- Full-screen overlay, dark background, centered image
- Click outside or Escape to close
- Left/right arrows to navigate between featured images

- [ ] **Step 4: Create MetadataBar**

`src/screens/view/MetadataBar.tsx`:
- Horizontal bar: StatusBadge, TagPills (read-only), date range, linked project pills
- Linked projects: resolve folder names to titles from vault index, render as clickable pills

- [ ] **Step 5: Create View screen**

`src/screens/view/View.tsx`:
- Top bar: back, title, Edit/View toggle
- MetadataBar
- Content area: max-width 720px, centered, sans-serif font, generous spacing
- FeaturedGallery (between metadata and body, or after first heading — pick a position)
- MarkdownRenderer for the body
- BacklinksSection at the bottom (Task 13)

- [ ] **Step 6: Wire into App.tsx**

Replace view placeholder.

- [ ] **Step 7: Verify**

Create a project with some content and featured images. Open in view mode. Verify markdown renders, featured images show, lightbox works.

- [ ] **Step 8: Commit**

```bash
git add -A && git commit -m "feat: add view screen with markdown rendering, featured gallery, and lightbox"
```

---

### Task 12: Link autocomplete in editor

**Files:**
- Create: `src/screens/editor/LinkAutocomplete.tsx`
- Modify: `src/screens/editor/MarkdownEditor.tsx`

- [ ] **Step 1: Create link autocomplete extension**

Build a CodeMirror 6 extension that:
- Triggers on `[[` typed in the editor
- Shows a dropdown of all vault projects (from store), filtered by what's typed after `[[`
- On select: replaces `[[query` with `[Project Title](../folder-name)`, closes dropdown
- Also fires a callback to add the path to the `links` frontmatter array

This is a CodeMirror `autocompletion` extension with a custom source.

- [ ] **Step 2: Add link sync on save**

In the editor's save logic: after writing the README, scan the body for relative markdown links (`[text](../something)`). For each one, if `../something` isn't already in `links`, add it. This syncs manually typed links to frontmatter.

- [ ] **Step 3: Verify**

Open editor, type `[[`, see project list. Select one. Verify link is inserted in markdown AND added to frontmatter `links` array. Also manually type `[foo](../other-project)`, save, verify it appears in `links`.

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "feat: add [[ link autocomplete and link sync on save"
```

---

### Task 13: Backlinks and broken link indicators

**Files:**
- Create: `src/screens/view/BacklinksSection.tsx`
- Modify: `src/screens/editor/FrontmatterBar.tsx`
- Modify: `src/screens/view/View.tsx`

- [ ] **Step 1: Compute backlinks**

Add a derived selector to the store or a utility function:
```typescript
function getBacklinks(folderName: string, projects: Project[]): Project[] {
  return projects.filter(p =>
    p.links.some(link => link === `../${folderName}` || link === folderName)
  );
}
```

- [ ] **Step 2: Create BacklinksSection**

`src/screens/view/BacklinksSection.tsx`:
- "Linked from" heading with a list of project pills that link to this project
- Each pill is clickable, navigates to that project's view

- [ ] **Step 3: Add broken link indicators**

In FrontmatterBar: for each link in `links`, check if the target folder exists in the vault index. If not, render the pill with a red border and "broken" tooltip.

In View's MetadataBar: same treatment for linked project pills.

- [ ] **Step 4: Verify**

Create two projects, link them. Open the target in view mode — verify "Linked from" shows the source. Delete the source project — verify the link shows as broken in the remaining project.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: add backlinks display and broken link indicators"
```

---

### Task 14: Rich link cards with OG metadata

**Files:**
- Create: `src-tauri/src/commands/meta.rs`
- Create: `src/screens/view/LinkCard.tsx`
- Modify: `src-tauri/src/commands/mod.rs`
- Modify: `src-tauri/src/main.rs`
- Modify: `src/screens/view/MarkdownRenderer.tsx`

- [ ] **Step 1: Implement OG metadata fetcher in Rust**

`src-tauri/src/commands/meta.rs`:
- `fetch_link_meta(url: String) -> Result<LinkMeta>`
- Uses `reqwest` (add to Cargo.toml) to fetch the URL
- Parse HTML response for `<meta property="og:title">`, `og:description`, `og:image`
- Also extract `<link rel="icon">` for favicon
- Timeout after 5 seconds. Return partial data on failure.
- Cache results in memory (HashMap<String, LinkMeta>) to avoid re-fetching

- [ ] **Step 2: Create LinkCard component**

`src/screens/view/LinkCard.tsx`:
- Takes a URL string
- On mount: call `ipc.fetchLinkMeta(url)`, show loading state
- Renders: favicon + title + description + URL, styled as a card
- Click: opens URL in system browser via `shell.open()`
- "Open preview" button (for sites that might allow framing): opens Tauri `WebviewWindow`

- [ ] **Step 3: Wire into MarkdownRenderer**

In the rehype-react component overrides for `a` tags:
- If it's a relative project link: render as project pill (already done)
- If it's an absolute http/https URL: render as `<LinkCard url={href} />`
- If it's something else: render as normal link

- [ ] **Step 4: Register command and verify**

Add `fetch_link_meta` to the Tauri command handler. Open a project view that has URLs in the markdown. Verify link cards render with OG data.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: add rich link cards with OG metadata fetching"
```

---

## Chunk 5: Graph View

### Task 15: D3 force-directed graph

**Files:**
- Create: `src/screens/overview/GraphView.tsx`
- Modify: `src/screens/overview/Overview.tsx`

- [ ] **Step 1: Build graph data from vault index**

Utility function (in GraphView or a separate file):
```typescript
function buildGraphData(projects: Project[], activeTags: string[]) {
  const nodes = projects.map(p => ({
    id: p.folder_name,
    title: p.title,
    tags: p.tags,
    status: p.status,
    linkCount: p.links.length,
    dimmed: activeTags.length > 0 && !activeTags.every(t => p.tags.includes(t)),
  }));

  const edges: Edge[] = [];
  // Primary edges from links
  for (const p of projects) {
    for (const link of p.links) {
      const target = link.replace('../', '');
      const exists = projects.some(q => q.folder_name === target);
      edges.push({
        source: p.folder_name,
        target,
        type: exists ? 'link' : 'broken',
      });
    }
  }
  // Secondary edges from shared tags (2+ common tags), toggleable
  return { nodes, edges };
}
```

- [ ] **Step 2: Create GraphView component**

`src/screens/overview/GraphView.tsx`:
- Use D3 force simulation: `d3.forceSimulation`, `forceLink`, `forceManyBody`, `forceCenter`
- Render with SVG: circles for nodes, lines for edges
- Node styling: size based on linkCount, color based on first tag (assign colors from a palette per unique tag)
- Edge styling: solid for links, dashed red for broken, faint dotted for tag-based secondary
- Hover: highlight node + direct connections, dim everything else. Show tooltip (title, status, tags, connection count)
- Click node: `store.openProject(id, 'view')`
- Zoom/pan: `d3.zoom()` on the SVG container
- Dimmed nodes (from tag filter): reduced opacity

- [ ] **Step 3: Wire into Overview**

When `overviewMode === 'graph'`, render GraphView instead of ProjectList. Pass `activeTags` for filtering. Add a toggle for secondary edges.

- [ ] **Step 4: Verify**

Create several projects with links between them. Open graph view. Verify nodes and edges render. Hover, click, zoom. Filter by tags — verify dimming.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: add D3 force-directed graph view with hover, click, and tag filtering"
```

---

## Chunk 6: Polish

### Task 16: Vault selection and persistence

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/store.ts`

- [ ] **Step 1: Implement vault picker flow**

On app launch:
1. Check `localStorage` for `recentVaults` array
2. If vaults exist: load the most recent one automatically
3. If no vaults: show a centered welcome screen with "Select a folder to use as your vault" and a button that triggers `ipc.selectVault()`
4. "Change vault" link in overview top bar: triggers `ipc.selectVault()`, loads new vault, adds to recent list

- [ ] **Step 2: Store recent vaults**

In `localStorage`, keep `recentVaults` as a JSON array of paths. Max 5. Most recent first.

- [ ] **Step 3: Verify**

Launch app fresh (clear localStorage). Verify welcome screen. Select vault. Close and reopen — verify it auto-loads. Change vault — verify it switches.

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "feat: add vault selection, persistence, and recent vaults"
```

---

### Task 17: Keyboard shortcuts and final polish

**Files:**
- Modify: various files

- [ ] **Step 1: Register global keyboard shortcuts**

- `Cmd+K`: open search modal (from any screen)
- `Cmd+N`: focus new project (from overview)
- `Escape`: close modals, go back
- `Cmd+E`: toggle edit/view mode when in a project

- [ ] **Step 2: Dark theme consistency pass**

Verify all screens use consistent dark theme:
- Background: #1a1a1a
- Surface: #222
- Border: #2a2a2a
- Text primary: #e0e0e0
- Text secondary: #888
- Text muted: #555
- Accent blue: #4a9eff

- [ ] **Step 3: Loading states**

Add loading spinners/skeletons for:
- Vault loading (parsing index)
- Link card OG metadata fetching
- Image loading in file panel and gallery

- [ ] **Step 4: Error handling**

- Malformed YAML: show project with defaults, raw content in editor
- Missing vault folder: prompt to select a new vault
- Failed file operations: toast notification with error message

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: add keyboard shortcuts, theme consistency, loading states, and error handling"
```

---

## Task Dependency Summary

```
Task 1 (scaffold)
  → Task 2 (types + index)
    → Task 3 (IPC commands)
      → Task 4 (frontend foundation)
        → Task 5 (file watcher)
        → Task 6 (editor + CodeMirror)
          → Task 7 (frontmatter bar)
          → Task 8 (file panel)
          → Task 12 (link autocomplete)
        → Task 9 (overview list)
          → Task 10 (search)
          → Task 15 (graph)
        → Task 11 (view screen)
          → Task 13 (backlinks + broken links)
          → Task 14 (rich link cards)
        → Task 16 (vault selection)
        → Task 17 (polish)
```

Tasks 6-8 (editor), 9-10 (overview), 11 (view) can be worked on in parallel after Task 4-5.
Tasks 12-14 (links) depend on both editor and view being in place.
Task 15 (graph) depends on overview.
Tasks 16-17 can happen anytime after the core screens work.
