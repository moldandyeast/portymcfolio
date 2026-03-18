import { useState, useMemo } from "react";
import { useAppStore } from "../../store";
import { IconSettings } from "../../components/Icons";
import { ProjectList } from "./ProjectList";
import { NewProjectDialog } from "./NewProjectDialog";
import { GraphView } from "./GraphView";
import * as ipc from "../../ipc";
import type { SortField } from "../../types";

const SORT_OPTIONS: { field: SortField; label: string }[] = [
  { field: "updated", label: "Updated" },
  { field: "date", label: "Created" },
  { field: "title", label: "Title" },
  { field: "status", label: "Status" },
];

export function Overview() {
  const vaultPath = useAppStore((s) => s.vaultPath)!;
  const projects = useAppStore((s) => s.projects);
  const activeTags = useAppStore((s) => s.activeTags);
  const toggleTag = useAppStore((s) => s.toggleTag);
  const sortField = useAppStore((s) => s.sortField);
  const setSortField = useAppStore((s) => s.setSortField);
  const setSearchOpen = useAppStore((s) => s.setSearchOpen);
  const setVault = useAppStore((s) => s.setVault);
  const overviewMode = useAppStore((s) => s.overviewMode);
  const setOverviewMode = useAppStore((s) => s.setOverviewMode);
  const showHidden = useAppStore((s) => s.showHidden);
  const toggleShowHidden = useAppStore((s) => s.toggleShowHidden);

  const [showNewProject, setShowNewProject] = useState(false);

  const allTags = useMemo(() => {
    const tagSet = new Set<string>();
    projects.forEach((p) => p.tags.forEach((t) => tagSet.add(t)));
    return Array.from(tagSet).sort();
  }, [projects]);

  const vaultDisplay = vaultPath.split("/").slice(-2).join("/");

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
          <span style={{ fontSize: "0.923rem", color: "var(--text-muted)" }}>{vaultDisplay}</span>
          <button className="btn-ghost" onClick={handleChangeVault}>change</button>
        </div>
        <div className="topbar-right">
          <div className="toggle-group">
            <button className={overviewMode === "list" ? "active" : ""} onClick={() => setOverviewMode("list")}>List</button>
            <button className={overviewMode === "graph" ? "active" : ""} onClick={() => setOverviewMode("graph")}>Graph</button>
          </div>
          <button className="search-trigger" onClick={() => setSearchOpen(true)}>
            <kbd>⌘K</kbd> Search
          </button>
          <button className="btn btn-primary" onClick={() => setShowNewProject(true)}>+ New</button>
          <button
            className="btn-ghost"
            onClick={toggleShowHidden}
            title={showHidden ? "Hide hidden projects" : "Show hidden projects"}
          >
            <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: showHidden ? 1 : 0.4 }}>
              {showHidden ? (
                <><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" x2="23" y1="1" y2="23"/></>
              ) : (
                <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></>
              )}
            </svg>
          </button>
          <button className="btn-ghost" onClick={() => useAppStore.getState().setScreen("settings")} title="Settings" style={{ fontSize: "1.077rem" }}><IconSettings size={14} /></button>
        </div>
      </div>

      {/* Tag filter */}
      {allTags.length > 0 && (
        <div className="tag-bar">
          {allTags.map((tag) => (
            <button
              key={tag}
              className={`tag-pill ${activeTags.includes(tag) ? "tag-pill--active" : "tag-pill--inactive"}`}
              onClick={() => toggleTag(tag)}
            >
              {tag}
            </button>
          ))}
        </div>
      )}

      {/* Sort */}
      <div className="sort-bar">
        {SORT_OPTIONS.map(({ field, label }) => (
          <button key={field} className={sortField === field ? "active" : ""} onClick={() => setSortField(field)}>
            {label}
          </button>
        ))}
      </div>

      {/* Content */}
      {overviewMode === "list" ? <ProjectList /> : <GraphView />}

      {showNewProject && <NewProjectDialog onClose={() => setShowNewProject(false)} />}
    </div>
  );
}
