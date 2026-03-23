import { useState } from "react";
import { useAppStore } from "../../store";
import { IconSettings, IconFolder } from "../../components/Icons";
import { SmartList } from "./SmartList";
import { NewProjectDialog } from "./NewProjectDialog";
import { GraphView } from "./GraphView";
import { TagPicker } from "../../components/TagPicker";
import * as ipc from "../../ipc";
import type { SortField } from "../../types";

const SORT_OPTIONS: { field: SortField; label: string }[] = [
  { field: "updated", label: "Recent" },
  { field: "date", label: "Date" },
  { field: "title", label: "A–Z" },
  { field: "status", label: "Status" },
];

export function Overview() {
  const vaultPath = useAppStore((s) => s.vaultPath)!;
  const activeTags = useAppStore((s) => s.activeTags);
  const toggleTag = useAppStore((s) => s.toggleTag);
  const sortField = useAppStore((s) => s.sortField);
  const setSortField = useAppStore((s) => s.setSortField);
  const sortDir = useAppStore((s) => s.sortDir);
  const toggleSortDir = useAppStore((s) => s.toggleSortDir);
  const setSearchOpen = useAppStore((s) => s.setSearchOpen);
  const setVault = useAppStore((s) => s.setVault);
  const overviewMode = useAppStore((s) => s.overviewMode);
  const setOverviewMode = useAppStore((s) => s.setOverviewMode);
  const graphLayout = useAppStore((s) => s.graphLayout);
  const setGraphLayout = useAppStore((s) => s.setGraphLayout);
  const showHidden = useAppStore((s) => s.showHidden);
  const toggleShowHidden = useAppStore((s) => s.toggleShowHidden);

  const showNewProject = useAppStore((s) => s.newProjectOpen);
  const setShowNewProject = useAppStore((s) => s.setNewProjectOpen);
  const [showFilterPicker, setShowFilterPicker] = useState(false);

  async function handleChangeVault() {
    try {
      const path = await ipc.selectVault();
      const index = await ipc.listProjects(path);
      setVault(index.vault_path, index.projects);
      await ipc.subscribeWatcher(index.vault_path);
    } catch (err) {
      console.error("Failed to change vault:", err);
    }
  }

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", background: "var(--bg)", overflow: "hidden" }}>
      {/* Top bar */}
      <div className="topbar">
        <div className="topbar-left">
          <button className="btn-ghost" onClick={handleChangeVault} title={vaultPath}>
            <IconFolder size={16} />
          </button>
          <div className="toggle-group">
            <button className={overviewMode === "list" ? "active" : ""} onClick={() => setOverviewMode("list")}>List</button>
            <button className={overviewMode === "graph" ? "active" : ""} onClick={() => setOverviewMode("graph")}>Graph</button>
          </div>
        </div>

        <button className="search-trigger" onClick={() => setSearchOpen(true)} style={{ flex: 1, maxWidth: 360 }}>
          Search <kbd>⌘K</kbd>
        </button>

        <div className="topbar-right">
          <button className="btn btn-primary" onClick={() => setShowNewProject(true)} title="New project (⌘N)">+ New</button>
          <button className="btn-ghost" onClick={toggleShowHidden} title={showHidden ? "Hide hidden" : "Show hidden"}>
            <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {showHidden ? (
                <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></>
              ) : (
                <><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" x2="23" y1="1" y2="23"/></>
              )}
            </svg>
          </button>
          <button className="btn-ghost" onClick={() => useAppStore.getState().setScreen("settings")} title="Settings"><IconSettings size={14} /></button>
        </div>
      </div>

      {/* Filter + sort bar */}
      <div className="filter-bar">
        {activeTags.map((tag) => (
          <span key={tag} className="chip" style={{ background: "var(--accent-bg)", color: "var(--accent)" }}>
            {tag}
            <button className="chip-remove" onClick={() => toggleTag(tag)}>×</button>
          </span>
        ))}
        <div style={{ position: "relative" }}>
          <button className="chip chip-add" onClick={() => setShowFilterPicker(true)}>+ filter</button>
          {showFilterPicker && (
            <TagPicker
              onSelect={(tag) => { toggleTag(tag); setShowFilterPicker(false); }}
              onClose={() => setShowFilterPicker(false)}
              exclude={activeTags}
            />
          )}
        </div>

        <span style={{ flex: 1 }} />

        {/* Sort toggle (list mode only) */}
        {overviewMode === "list" && (
          <div className="sort-toggle">
            {SORT_OPTIONS.map(({ field, label }) => (
              <button key={field} className={sortField === field ? "active" : ""} onClick={() => setSortField(field)}>
                {label}
              </button>
            ))}
            <button onClick={toggleSortDir} title={sortDir === "desc" ? "Descending" : "Ascending"} style={{ fontSize: "0.769rem" }}>
              {sortDir === "desc" ? "↓" : "↑"}
            </button>
          </div>
        )}

        {/* Graph controls */}
        {overviewMode === "graph" && (
          <div className="sort-toggle">
            <button className={graphLayout === "force" ? "active" : ""} onClick={() => setGraphLayout("force")}>Force</button>
            <button className={graphLayout === "cluster" ? "active" : ""} onClick={() => setGraphLayout("cluster")}>Cluster</button>
            <button onClick={() => window.dispatchEvent(new CustomEvent("graph:fit"))}>Fit</button>
          </div>
        )}

      </div>

      {/* Content */}
      {overviewMode === "list" ? <SmartList /> : <GraphView layout={graphLayout} />}

      {showNewProject && <NewProjectDialog onClose={() => setShowNewProject(false)} />}

    </div>
  );
}
