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

  // Build search index when projects change
  useEffect(() => {
    buildSearchIndex(projects);
  }, [projects]);

  // Cmd+K shortcut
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

  // Collect all tags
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
    <div className="h-screen flex flex-col bg-bg">
      {/* Top bar */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-border">
        <div className="flex items-center gap-3">
          <span className="text-sm text-text-secondary">{vaultDisplay}</span>
          <button onClick={handleChangeVault} className="text-[11px] text-text-muted hover:text-text-secondary">
            change vault
          </button>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex bg-surface rounded-md overflow-hidden border border-border">
            <button
              onClick={() => setOverviewMode("list")}
              className={`px-3 py-1.5 text-xs ${overviewMode === "list" ? "bg-[#333] text-white" : "text-text-muted hover:text-text-secondary"}`}
            >
              List
            </button>
            <button
              onClick={() => setOverviewMode("graph")}
              className={`px-3 py-1.5 text-xs ${overviewMode === "graph" ? "bg-[#333] text-white" : "text-text-muted hover:text-text-secondary"}`}
            >
              Graph
            </button>
          </div>
          <button
            onClick={() => setSearchOpen(true)}
            className="bg-surface border border-border rounded-md px-3 py-1.5 text-xs text-text-muted min-w-[200px] text-left hover:border-text-muted transition-colors"
          >
            ⌘K Search...
          </button>
          <button
            onClick={() => setShowNewProject(true)}
            className="bg-[#333] text-white px-3 py-1.5 rounded-md text-xs hover:bg-[#444] transition-colors"
          >
            + New
          </button>
        </div>
      </div>

      {/* Tag filter bar */}
      {allTags.length > 0 && (
        <div className="flex gap-2 px-6 py-2.5 border-b border-[#222] flex-wrap">
          {allTags.map((tag) => {
            const active = activeTags.includes(tag);
            return (
              <button
                key={tag}
                onClick={() => toggleTag(tag)}
                className={`text-[11px] px-2.5 py-0.5 rounded-full transition-colors ${
                  active
                    ? "bg-accent/20 text-accent"
                    : "bg-[#2a2a2a] text-text-secondary hover:text-text"
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>
      )}

      {/* Sort controls */}
      <div className="flex gap-3 px-6 py-2 border-b border-[#1f1f1f]">
        {SORT_OPTIONS.map(({ field, label }) => (
          <button
            key={field}
            onClick={() => setSortField(field)}
            className={`text-[11px] ${
              sortField === field ? "text-text" : "text-text-muted hover:text-text-secondary"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Main content */}
      {overviewMode === "list" ? <ProjectList /> : <GraphView />}

      {/* Modals */}
      {showNewProject && <NewProjectDialog onClose={() => setShowNewProject(false)} />}
      {searchOpen && <SearchModal onClose={() => setSearchOpen(false)} />}
    </div>
  );
}
