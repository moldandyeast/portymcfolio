# Porty McFolio

A local-first desktop app for organizing design work into structured project folders with markdown context, media management, and a graph view.

Built for designers who want to document, organize, and present their work — without cloud dependencies.

## What it does

- **Vault-based organization** — Pick a folder as your vault. Each subfolder is a project with a `README.md` and associated files.
- **Rich editor** — Tiptap-powered markdown editor with formatting toolbar, inline images/videos, and YAML frontmatter for metadata (status, tags, clients, dates, links).
- **Canvas** — Freeform spatial canvas for arranging project files as a mood board. Drag, resize, zoom, pan, add text labels.
- **Gallery views** — Grid and carousel for browsing starred media files.
- **Graph view** — D3 force-directed graph showing connections between projects via shared tags. Force and cluster layouts.
- **Search** — Cmd+K command palette with full-text search across all projects (powered by MiniSearch).
- **File management** — Drag-and-drop files from Finder, browse and star files, copy to clipboard, insert into docs.
- **URL bookmarks** — Save and label reference URLs per project with starred URLs surfaced in a links tab.
- **Customizable** — Theme presets (dark/light), accent color picker, font presets (Poppins, Geist, Manrope, Inter, iA Writer, Nunito), adjustable base font size, custom status workflows, advanced color overrides.
- **Portfolio mode** — Toggle project visibility (hidden/public) for presenting a curated selection of work.

For a full walkthrough of every feature, see the **[User Guide](GUIDE.md)**.

## Screenshots

_Coming soon_

## Tech stack

| Layer | Technology |
|-------|-----------|
| Desktop runtime | [Tauri v2](https://v2.tauri.app/) (Rust + WebKit webview) |
| Frontend | React 19, TypeScript, Zustand |
| Editor | Tiptap + tiptap-markdown |
| Graph | D3.js (force simulation) |
| Search | MiniSearch |
| Styling | CSS custom properties, rem-based sizing |
| Markdown | marked + DOMPurify |

## Prerequisites

- [Rust](https://www.rust-lang.org/tools/install) (stable)
- [Node.js](https://nodejs.org/) (v18+)
- macOS (primary target — uses WebKit webview and some macOS-specific features)

## Getting started

```bash
# Clone the repo
git clone https://github.com/your-username/porty-mcfolio.git
cd porty-mcfolio

# Install frontend dependencies
npm install

# Run in development mode
npm run tauri dev

# Build for production
npm run tauri build
```

The production `.app` bundle will be in `src-tauri/target/release/bundle/macos/`.

## Project structure

```
porty-mcfolio/
├── src/                    # React frontend
│   ├── components/         # Shared UI components
│   ├── screens/
│   │   ├── overview/       # Home screen (list, graph, search, filters)
│   │   ├── project/        # Project screen (canvas, carousel, grid)
│   │   ├── editor/         # Markdown editor, frontmatter bar, file panel
│   │   ├── view/           # Doc view components (metadata, backlinks)
│   │   └── settings/       # Theme, fonts, statuses, colors
│   ├── hooks/              # Custom hooks
│   ├── utils/              # Shared utilities (media, url)
│   ├── store.ts            # Zustand state management
│   ├── ipc.ts              # Tauri IPC wrappers
│   ├── search.ts           # MiniSearch setup
│   ├── types.ts            # TypeScript types
│   └── App.css             # All styles (CSS custom properties)
├── src-tauri/              # Rust backend
│   ├── src/
│   │   ├── commands/       # IPC command handlers (vault, readme, files, meta)
│   │   ├── index.rs        # Vault parser with caching
│   │   ├── watcher.rs      # File watcher with debounce
│   │   └── types.rs        # Rust data types
│   ├── capabilities/       # Tauri permission config
│   ├── Cargo.toml
│   └── tauri.conf.json
└── package.json
```

## How it works

**Vault model:** Your vault is any folder on disk. Each immediate subfolder is a project. Each project has a `README.md` with YAML frontmatter (title, status, tags, clients, dates, links, featured files, canvas layout) and a markdown body. All other files in the folder are the project's assets.

**Data flow:** The Rust backend parses the vault, watches for filesystem changes, and handles file operations. The frontend reads/writes through Tauri IPC commands. State is managed in Zustand. The file watcher debounces changes and emits events to keep the UI in sync.

**No database.** Everything is files on disk. Preferences are in localStorage. The vault structure is portable — copy the folder anywhere and it works.

## Keyboard shortcuts

| Shortcut | Action |
|----------|--------|
| `Cmd+K` | Open search |
| `Cmd+N` | New project |
| `Cmd+1`–`5` | Switch project tabs (Doc, Canvas, Carousel, Grid, Links) |
| `Cmd+0` | Edit tab |
| `Cmd+9` | Go to overview |
| `Escape` | Go back / close modal |

## License

MIT
