import { useState, useEffect, useMemo } from "react";
import { useAppStore } from "../../store";
import { buildSearchIndex } from "../../search";
import { ProjectList } from "./ProjectList";
import { NewProjectDialog } from "./NewProjectDialog";
import { SearchModal } from "./SearchModal";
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
  const searchOpen = useAppStore((s) => s.searchOpen);
  const setSearchOpen = useAppStore((s) => s.setSearchOpen);
  const setVault = useAppStore((s) => s.setVault);
  const overviewMode = useAppStore((s) => s.overviewMode);
  const setOverviewMode = useAppStore((s) => s.setOverviewMode);

  const [showNewProject, setShowNewProject] = useState(false);

  useEffect(() => { buildSearchIndex(projects); }, [projects]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [setSearchOpen]);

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
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", background: "#1a1a1a", overflow: "hidden" }}>
      {/* Top bar */}
      <div className="topbar">
        <div className="topbar-left">
          <span style={{ fontSize: 12, color: "#888" }}>{vaultDisplay}</span>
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
      {searchOpen && <SearchModal onClose={() => setSearchOpen(false)} />}
    </div>
  );
}
