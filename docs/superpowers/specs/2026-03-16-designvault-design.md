# DesignVault — Product & Technical Specification

**Version:** 1.0
**Date:** March 16, 2026

---

## 1. Overview

DesignVault is a local-first desktop app for organizing design work into structured project folders. You select a vault folder. Inside it are project folders. Inside each project folder is a README.md and your files.

The app has three screens: an overview of all projects with search and a graph, an editor for writing markdown and managing files, and a view mode that renders the markdown with featured files and live web embeds.

**Core principle:** Everything stays as plain files and folders. The markdown is the context. The graph is the connective tissue.

**Design principle:** Fast, minimal, monospace. iA Writer meets a file manager. No wizards, no auto-fill forms, no portfolio features. You create a project, write about it, drop files in, and move on.

---

## 2. Data Model

### 2.1 Vault Structure

```
/my-vault/
  .designvault-cache.json       ← index cache, gitignored
  /project-a/
    README.md
    ...files
  /project-b/
    README.md
    ...files
```

A **vault** is a folder on disk. Each subfolder is a **project**. Each project contains one `README.md` and any number of files. No deeper nesting. No proprietary formats. No database.

The user selects which vault to open at launch. The app remembers recently used vaults for quick switching.

The `.designvault-cache.json` file stores the parsed index (frontmatter, file manifests, link graph) for fast startup. It is never the source of truth — the filesystem is. The cache stores per-project hashes of `README.md mtime + file list`. On startup, the backend checks each project's README.md `mtime` and directory listing against the cache. Stale projects are re-parsed. If the cache is missing or corrupted, everything rebuilds from disk.

### 2.2 Markdown Schema

Each `README.md` has YAML frontmatter:

```yaml
---
title: Onboarding Redesign
date: 2026-03-10
updated: 2026-03-14
status: in-progress
tags: [mobile, fintech]
links: [../project-b]
featured: [hero-screen.png, flow-diagram.svg]
---

Freeform markdown body goes here.
```

**Fields:**

| Field | Type | Purpose | Default |
|-------|------|---------|---------|
| `title` | string | Display name | Folder name, titlecased |
| `date` | date | Creation date, for sorting | Folder creation timestamp |
| `updated` | date | Last modified | Auto-refreshes on README save or file changes |
| `status` | string | Badge in overview | `draft` |
| `tags` | string[] | Filtering across the vault | Empty |
| `links` | string[] | Relative paths to other projects; feeds the graph | Empty |
| `featured` | string[] | Filenames visible in view mode | Empty |

**`featured` replaces `cover`.** The first featured file serves as the project thumbnail in the overview list. Files not in the `featured` array are still in the project folder — they just don't render in view mode.

**`updated` auto-refreshes** when files are added/removed from the project folder, or when the user explicitly saves (not on every auto-save keystroke). This prevents the field from becoming noise. The overview sorts by `updated` by default so active projects float to the top.

**Status values:** Free text. The app color-codes common values: `draft`, `in-progress`, `review`, `shipped`, `paused`, `archived`. Any other value renders as a neutral badge.

**Freeform fields:** Any additional YAML key-value pairs. Displayed in the metadata bar in view mode but not used functionally.

---

## 3. Screens

### 3.1 Overview

The home screen. All projects in the vault, plus search and graph.

**Layout:**
- Top bar: vault path with "change vault" link, List/Graph toggle, search bar (`Cmd+K`), "+ New" button.
- Tag filter bar below the top bar. Tag pills, click to toggle, AND logic for multiple selections.
- Main area toggles between list view and graph view.

**List view:**
- Each row: thumbnail (first `featured` file, CSS-resized), title, first line of markdown body as description, tag pills, status badge, `updated` date.
- Sorting: by `updated` (default), `date`, `title`, or `status`. Toggleable in column headers.
- Click a row to open the project in view mode.

**Graph view:**
- Nodes: each project. Labeled with title. Colored by most prominent tag. Size reflects connection count.
- Primary edges (solid): from the `links` field. Explicit connections.
- Secondary edges (faint dotted, toggleable): between projects sharing 2+ tags.
- Broken links: red dashed edge with warning indicator. Hover shows "Broken link — folder not found."
- Interactions: hover highlights node and connections, click navigates to project, tag filter pills dim non-matching nodes, zoom/pan with scroll/drag.
- Layout: D3 force-directed simulation. Recalculates on open. Positions not persisted.

**Search:**
- `Cmd+K` opens search. Full-text across titles, tags, frontmatter fields, and markdown body.
- MiniSearch with TF-IDF scoring, prefix search, field boosting (title > tags > body).
- Results update as you type. Enter to navigate to selected result.

**First launch:** No recent vault stored. The app opens directly to the folder picker. User selects a folder — it becomes the vault. If the folder has no subfolders with README.md files, the overview shows an empty state with a "+ New" prompt.

**"+ New" button:**
- Creates a new project folder with a template README.md (title from folder name, date set to today, status `draft`).
- Opens the project in editor mode immediately.

### 3.2 Editor

The working screen. Split layout.

**Left pane — Markdown editor:**
- **Frontmatter bar** at the top. Not raw YAML — structured inline controls:
  - Status: clickable pill, dropdown to change.
  - Tags: pills with "x" to remove, "+ tag" button with text input.
  - Links: pills showing linked project titles, `[[` button to add via autocomplete.
- **Markdown body** below. CodeMirror 6 with iA Writer styling — monospace font, comfortable line height, focused writing area, max-width constraint.
- Standard markdown: headings, lists, bold, italic, code blocks, images, links.
- `[[` autocomplete: typing `[[` opens a fuzzy-search dropdown of all vault projects. Selecting one inserts `[Project Title](../folder-name)` and adds the path to the `links` array.
- Image references `![](filename.png)` pull from the project folder and render inline.
- Auto-saves with 300ms debounce after keystrokes.

**Right pane — File panel:**
- Drop zone at top: "Drop files here." Files are **copied** into the project folder (originals untouched). On filename collision, the new file is suffixed (e.g., `hero-2.png`). Dropping a folder copies its contents flat into the project — no nested folders.
- 2-column grid of all files in the folder (excluding README.md). Images lazy-loaded with intersection observer.
- Image files show CSS-resized thumbnails. Other files show type icon + filename.
- **Featured toggle:** Star icon on each file. Click to toggle. Featured files get a blue border and filled star. Toggling updates the `featured` array in frontmatter on disk. The order in the `featured` array matches the order files were starred; the first item is the project thumbnail in the overview.
- Click an image to preview. Click other files to open in default OS app.
- Right-click a file to delete it from the project (with confirmation).

**Top bar:** Back to overview, project title, Edit/View toggle.

### 3.3 View

The rendered read-only screen.

**Top bar:** Back to overview, project title, Edit/View toggle.

**Metadata bar:** Status badge, tag pills, date range (date → updated), linked project pills (clickable, navigate to that project).

**Content area:** Centered, max-width, editorial typography (sans-serif, larger font, generous line height and margins).
- Rendered markdown with proper heading hierarchy.
- Featured files rendered as a gallery — images show full-width or side-by-side depending on count, non-image files show as icon + filename cards.
- **Web URL embeds:** URLs in the markdown render as rich link cards (favicon + title + URL, fetched via Open Graph metadata). Clicking a link card opens the URL in the system browser. For sites that allow framing, an expand button loads the URL in a Tauri `WebviewWindow` overlay (not an iframe — avoids CSP/X-Frame-Options restrictions). This is the "live preview" path for hosted prototypes. Sites that block framing still get a rich card with a click-to-open behavior.
- **Project links** (`[Title](../folder-name)`) render as clickable pills that navigate within the app.
- Clicking a featured image opens a lightbox.

---

## 4. Link System

### 4.1 Creating Links

**Autocomplete:** In the editor, typing `[[` opens a fuzzy-search dropdown of all vault projects. Select one → inserts a standard markdown link and adds the path to `links` in frontmatter.

**Manual:** Typing `[text](../folder-name)` directly.

**Canonical source:** The `links` array in frontmatter is the single source of truth for the graph. The `[[` autocomplete writes to it automatically. For manually typed relative links in the body, the app syncs them to the `links` array on save — any relative path pointing to a sibling folder that isn't already in `links` gets added. Links are never removed automatically; the user manages the `links` array via the frontmatter bar or by editing the array directly.

**Backlinks:** View mode shows a "Linked from" section listing all projects that link TO this one. Computed from the vault index.

### 4.2 Broken Links

When a `links` entry points to a non-existent folder:
- Editor: red underline + tooltip.
- Graph: red dashed edge with warning.
- Not auto-removed — user may intend to create the target later.

### 4.3 Renaming Projects

Broken links from renamed/deleted folders are shown in the editor and graph. The user fixes them manually. Automatic rename detection and bulk-fix is out of scope for v1.

---

## 5. Tech Stack

| Layer | Technology | Rationale |
|-------|-----------|-----------|
| **Shell** | Tauri v2 | Local-first, ~5MB binary, native FS access, webview for embeds. |
| **Frontend** | React + TypeScript | Component model fits multi-view architecture. |
| **State** | Zustand | Lightweight shared store for vault index, current project, graph, UI state. |
| **Styling** | Tailwind CSS | Fast iteration, design tokens. |
| **Editor** | CodeMirror 6 | Markdown-native — what you type is what's on disk. No lossy rich-text conversion. |
| **Rendering** | unified (remark + rehype) | Parse frontmatter (gray-matter), render body to React components. |
| **Graph** | D3.js force simulation | Full control over force-directed layout. |
| **File watching** | Tauri fs + notify (Rust) | Watches vault folder. Debounced, self-write suppression. |
| **Search** | MiniSearch | Client-side inverted index with TF-IDF. Incremental updates. |
| **Thumbnails** | CSS resize + lazy loading | Images loaded at full res, resized via CSS. Intersection observer for lazy loading in lists and file panels. |

### Key Decisions

**CodeMirror over Tiptap:** README.md may be edited outside the app. Tiptap is rich-text-first and causes round-trip formatting issues. CodeMirror operates directly on the text.

**MiniSearch over Fuse.js:** Fuse.js is a fuzzy string matcher for short strings. MiniSearch builds a proper inverted index for searching across markdown documents with field boosting.

**No database:** Filesystem is the source of truth. Cache is a startup accelerator, not a database.

**Web embeds via Tauri WebviewWindow:** External URLs are not loaded in iframes (most sites block this via X-Frame-Options). Instead, link cards show OG metadata, and an "open preview" action spawns a Tauri `WebviewWindow` overlay that loads the URL without iframe restrictions. The `fetch_link_meta` IPC command fetches OG data from the Rust backend to avoid CORS issues.

**Malformed frontmatter:** If a README.md has invalid YAML, the app treats the entire file as body text with no frontmatter. The project appears in the vault with defaults (title from folder name, no tags, no links). The editor shows the raw file content so the user can fix the YAML.

---

## 6. Architecture

### 6.1 System Diagram

```
┌──────────────────────────────────────────┐
│  Tauri Shell (Rust)                      │
│                                          │
│  File Watcher (notify)                   │
│  - Watches vault recursively             │
│  - Debounces 100ms, self-write suppress  │
│                                          │
│  Vault Index (in-memory)                 │
│  - Parses README.md frontmatter + body   │
│  - Builds file manifests per project     │
│  - Computes link graph                   │
│  - Persists to .designvault-cache.json   │
│                                          │
│  File Operations                         │
│  - CRUD for project folders + READMEs    │
│  - List directory contents + metadata    │
│                                          │
│          ▲ IPC (commands + events) ▼     │
│                                          │
│  React Frontend                          │
│  ┌────────────────────────────────────┐  │
│  │ Zustand Store                      │  │
│  │ - vaultIndex, currentProject       │  │
│  │ - graphData, ui state              │  │
│  ├────────────────────────────────────┤  │
│  │ Overview  │  Editor  │  View       │  │
│  │ (list +   │  (CM6 +  │  (rendered  │  │
│  │  graph +  │  file    │  md + web   │  │
│  │  search)  │  panel)  │  embeds)    │  │
│  └────────────────────────────────────┘  │
└──────────────────────────────────────────┘
```

### 6.2 Data Flow

1. **Startup:** Read `.designvault-cache.json`. Compare folder `mtime` per project. Re-parse only stale projects. Send full index to frontend.

2. **External file change:** Watcher → re-parse affected project → emit `vault:project-updated` → Zustand updates → views re-render.

3. **Internal markdown edit:** Frontend debounces 300ms → `write_readme` IPC → backend sets self-write flag → writes to disk → watcher suppresses event.

4. **Search:** MiniSearch index built client-side from vault index. Updated incrementally on project changes. All queries run on frontend.

5. **Graph:** Computed client-side from `links` arrays. D3 force simulation in the browser. Recomputes on vault index change.

### 6.3 File Watcher Feedback Loop

Backend maintains a `self_write_flag` — a set of `(path, timestamp)` pairs for writes originating from the app. Watcher events matching this set within 500ms are suppressed. All events debounced by 100ms.

### 6.4 Tauri IPC Commands

| Command | Purpose |
|---------|---------|
| `select_vault` | Folder picker dialog |
| `list_projects` | Get vault index (frontmatter + first line of body + file list per project). Full markdown bodies included for search indexing. |
| `read_readme` | Read a single project's full README.md |
| `write_readme` | Write updated markdown |
| `create_project` | Create folder + template README.md |
| `rename_project` | Rename project folder. Does not update links in other projects. |
| `delete_project` | Delete project folder and all contents. Requires confirmation on frontend. |
| `get_file_list` | List files in a project folder |
| `delete_file` | Remove a file from a project folder |
| `open_in_finder` | Open folder in OS file manager |
| `subscribe_watcher` | Subscribe to file change events |
| `fetch_link_meta` | Fetch Open Graph metadata (title, description, image) for a URL. Used by view mode for rich link cards. |

---

## 7. File Types & Previews

| Category | Extensions | Behavior |
|----------|-----------|----------|
| Images | .png, .jpg, .jpeg, .gif, .svg, .webp | Thumbnail in file panel, full preview on click, inline in editor, gallery in view |
| Design files | .fig, .sketch, .xd | Type icon + filename. No preview. |
| Documents | .pdf | Type icon. Click opens in OS viewer. |
| Video | .mp4, .mov, .webm | Type icon. Click opens in OS player. |
| Web URLs | http/https in markdown | Rich link card (OG metadata) in view mode. "Open preview" launches WebviewWindow overlay. |
| Other | * | Type icon + filename + file size. |

---

## 8. Build Phases

### Phase 1 — Foundation (Weeks 1-2)

Get the editor and file management working.

- [ ] Tauri v2 scaffold with React + TypeScript + Tailwind
- [ ] Zustand store with vault index shape
- [ ] IPC commands and Tauri capabilities config
- [ ] Vault selection — folder picker, remember recent vaults
- [ ] Create project — name input, creates folder + template README
- [ ] Editor screen — CodeMirror 6 with iA Writer styling
- [ ] Frontmatter parsing (gray-matter) and inline editing (status, tags)
- [ ] Read/write README.md via IPC with auto-save
- [ ] File panel — grid of files, drag-and-drop into project folder
- [ ] Featured toggle — star icon, updates `featured` array in frontmatter

### Phase 2 — Overview & Search (Weeks 3-4)

See and find everything.

- [ ] Overview list view — project rows with thumbnail, title, tags, status, date
- [ ] Sorting by updated, date, title, status
- [ ] Tag filter bar with AND logic
- [ ] MiniSearch integration — `Cmd+K` search across all projects
- [ ] File watcher with self-write suppression and debouncing
- [ ] Cache layer — `.designvault-cache.json` with mtime invalidation

### Phase 3 — View & Links (Weeks 5-6)

Render projects and connect them.

- [ ] View screen — rendered markdown with editorial typography
- [ ] Featured files gallery in view mode
- [ ] Web URL embeds — iframe rendering with sandbox and fallback
- [ ] `[[` link autocomplete in editor
- [ ] Link detection on save (relative paths → `links` array)
- [ ] Backlinks display in view mode
- [ ] Broken link indicators in editor and view
- [ ] Lightbox for featured images

### Phase 4 — Graph (Weeks 7-8)

Visualize connections.

- [ ] Graph view in overview (List/Graph toggle)
- [ ] D3 force-directed layout — nodes from projects, edges from links
- [ ] Broken link visualization (red dashed edges)
- [ ] Tag-based secondary edges (toggleable)
- [ ] Hover/click interactions
- [ ] Tag filter integration (dims non-matching nodes)

---

## 9. Out of Scope

These are explicitly not in v1:

- Portfolio presentation mode (hero images, grid layouts, callout blocks)
- HTML/PDF export
- Capture wizard with folder scanning and auto-fill
- File watcher toast notifications and "add a note" prompts
- Quick-browse slide-over panel
- Status quick-toggle in overview list
- Thumbnail cache via Rust image crate
- Git integration / version history
- Template variants for different project types
- Vault-level portfolio generation
- Tag management view (rename/merge tags)
- Collaboration / conflict resolution
- Automatic rename detection and bulk link repair
- Date-prefixed entry timeline rendering (journal entries render as normal markdown)
- Featured file reordering UI (order is based on star-toggle sequence)
