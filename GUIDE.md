# Porty McFolio — User Guide

## What is Porty McFolio?

Porty McFolio is a desktop app for organizing design work. You point it at a folder on your computer (called a **vault**), and it turns each subfolder into a project page with a rich text editor, file management, and multiple ways to view and present your work.

Everything stays on your machine. No accounts, no cloud, no sync. Your vault is just folders and files — copy it to a USB stick and it works anywhere.

---

## Quick start

1. **Open the app** and click **Select Vault** to choose a folder (or create a new empty one).
2. Click **+ New** to create your first project.
3. You'll land on the **Doc** tab — this is where you'll see your project's written content and media.
4. Switch to the **Edit** tab to start writing, adding files, and filling in metadata.

That's it. Everything else builds on this.

---

## The vault model

Your vault is a regular folder. Inside it, each subfolder is a project:

```
My Portfolio/
├── brand-redesign/
│   ├── README.md          ← your project content + metadata
│   ├── mockup-v2.png
│   ├── prototype.mov
│   └── client-brief.pdf
├── mobile-app/
│   ├── README.md
│   ├── screen-home.png
│   └── screen-profile.png
└── side-project/
    ├── README.md
    └── sketch.png
```

Each project's `README.md` contains two things:
- **Metadata** at the top (title, status, tags, dates, etc.)
- **Content** below (your written notes, embedded images and videos)

You don't need to know or edit this file directly — the app handles it through the editor.

---

## Overview screen

This is your home screen. It shows all your projects with thumbnails, status badges, and dates.

### Filtering

Click **+ filter** to filter by tag, status, or client. Active filters appear as chips — click the **x** to remove them.

### Sorting

Use the sort buttons on the right: **Recent**, **Date**, **A-Z**, or **Status**. Click the arrow to toggle ascending/descending.

### Graph view

Toggle from **List** to **Graph** to see a visual map of how your projects connect through shared tags. Two layouts:
- **Force** — projects cluster naturally by shared tags
- **Cluster** — tags become visible hub nodes that projects orbit around

Click any project node to open it. Click **Fit** to zoom the graph to fit the screen.

### Search

Click the search bar (or press **Cmd+K**) to open the command palette. Type to search across all project titles, tags, statuses, and content. Arrow keys to navigate, Enter to open.

### Visibility toggle

The eye icon in the top bar toggles between showing all projects or only public ones. Use this to curate which projects are visible when presenting your portfolio. Projects are marked hidden/public in the Edit tab.

---

## Project tabs

When you open a project, you'll see tabs across the top:

### Doc

The rendered view of your project. Shows your markdown content with inline images and videos, followed by metadata (links, tags, status, dates) and backlinks (other projects that link to this one).

### Canvas

A freeform 2D canvas for arranging files spatially — like a mood board.

- Click **Files** to open the file drawer and click items to add them to the canvas
- Drag files from Finder directly onto the canvas to import and place them
- Click **+ Text** to add text labels
- **Drag** items to move them, **drag the corner handle** to resize
- **Scroll** to zoom, **click and drag** the background to pan
- **Shift+drag** the background for marquee selection
- **Delete/Backspace** to remove selected items
- **Cmd+A** to select all, **Cmd+D** to duplicate
- **Arrow keys** to nudge (hold Shift for larger steps)
- **Fit** button zooms to show all items

### Carousel

A single-item viewer for your starred files. Use arrow keys or click the navigation arrows to step through. Great for presentations.

### Grid

A gallery grid of all your starred files. Click the copy button on any item to copy the file to your clipboard.

### Links

Shows your starred URLs as a clean list. Click to open in your browser, or use the copy button.

### Edit

The full editing environment, split into three panels:

**Left — Metadata sidebar:**
- Title (editable — renaming the title renames the project folder)
- Date (click to open the calendar picker)
- Status (click the badge to change)
- Clients (chip-style, click + to add)
- Tags (chip-style, click + to add from all existing tags or create new ones)
- Links to other projects (click + to add cross-references)
- Hidden toggle (mark project as hidden from public portfolio view)

**Center — Editor:**
- Rich text editor with a formatting toolbar (headings, bold, italic, strikethrough, code, lists, blockquote, horizontal rule)
- Type markdown naturally or use the toolbar buttons
- Images and videos embedded in the doc render inline

**Right — Content panel:**
Two tabs:
- **Files** — all files in the project folder. Star files to feature them in Grid/Carousel. Click **+** to insert a file into the document. Drop zone at the top for importing new files.
- **URLs** — save reference links. Type or paste a URL, give it a label, and star it to show in the Links tab.

---

## Working with files

### Adding files

Three ways to add files to a project:
1. **Drag from Finder** onto the Edit tab's file panel or onto the Canvas
2. **Click the drop zone** ("Drop or browse files") in the Files panel to use a file picker
3. Files are copied into the project folder — originals are not moved or modified

### Starring files

Click the star icon next to a file to feature it. Starred files appear in:
- The **Grid** tab as a gallery
- The **Carousel** tab for one-at-a-time viewing
- The project thumbnail in the overview (first starred file)

### Inserting media into docs

In the Edit tab, click the **+** button next to any file in the Content panel. Images are inserted inline. Videos are inserted as playable embeds. Other files appear as a file chip.

### Supported formats

- **Images:** PNG, JPG, JPEG, GIF, SVG, WebP
- **Videos:** MP4, MOV, WebM
- **Other files:** Any file can be stored, but only images and videos get previews

---

## Tags, statuses, and clients

### Tags

Tags are freeform labels you create as you go. Add them in the Edit tab's metadata sidebar. Tags are used for:
- Filtering the project list
- Driving connections in the graph view
- Organizing work by theme, technology, or any category you choose

When adding a tag, you'll see existing tags sorted by how often they're used. You can also type a new tag name to create one.

### Statuses

Statuses represent your workflow stages. The default set is: draft, in-progress, review, shipped, paused, archived.

You can customize these in **Settings > Statuses** — add your own, remove ones you don't need, and reorder them. The status list is shared across all projects.

### Clients

Clients are a dedicated field for who the work is for. They also appear as tags in the filter system, so filtering by a client name shows all their projects.

---

## Customization

Open Settings from the gear icon in the overview.

### Themes

Two presets: **Midnight** (dark) and **Solarized** (light). Click to switch.

### Accent color

Pick any color for buttons, links, active states, and highlights.

### Typography

Six font presets: Poppins, Geist, Manrope, Inter, iA Writer, Nunito. Adjust the base font size with the slider — everything scales proportionally.

### Colors

Fine-tune individual colors: backgrounds, surfaces, borders, text shades, and status badge colors. Click **Reset** to return to the active preset's defaults.

### Statuses

Add, remove, and reorder the workflow statuses available in the status dropdown.

---

## Keyboard shortcuts

| Shortcut | Action |
|----------|--------|
| `Cmd+K` | Open search |
| `Cmd+N` | New project |
| `Cmd+1` | Doc tab |
| `Cmd+2` | Canvas tab |
| `Cmd+3` | Carousel tab |
| `Cmd+4` | Grid tab |
| `Cmd+5` | Links tab |
| `Cmd+0` | Edit tab |
| `Cmd+9` | Go to overview |
| `Escape` | Go back / close search |

**Canvas shortcuts:**
| Shortcut | Action |
|----------|--------|
| `Delete` / `Backspace` | Remove selected items |
| `Cmd+A` | Select all |
| `Cmd+D` | Duplicate selected |
| `Arrow keys` | Nudge selected (1px) |
| `Shift+Arrow` | Nudge selected (10px) |
| `Shift+drag background` | Marquee select |

---

## Tips

- **Use the first starred file as your project thumbnail.** The overview shows the first starred image or video as the project's visual preview.
- **Cross-link related projects.** In the Edit tab, add links to other projects. These show as backlinks on the linked project's Doc tab, building a web of connections.
- **Use the graph to discover patterns.** Switch to graph view and try Cluster layout — it groups projects around shared tags, revealing which themes dominate your work.
- **Toggle hidden for portfolio curation.** Mark in-progress or personal projects as hidden, then flip the eye icon in the overview to see only your public portfolio.
- **Rename by editing the title.** Changing a project's title in the metadata sidebar renames the folder on disk.

---

## Data and privacy

- All data lives in your vault folder — regular files and folders on your disk.
- Preferences (theme, fonts, statuses) are stored in the browser's localStorage within the app.
- No telemetry, no analytics, no network requests (except when fetching URL metadata for link previews).
- To back up your work, just copy your vault folder.
- To move to another machine, copy the vault and install the app.
