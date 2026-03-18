import { useState, useEffect, useCallback, useMemo } from "react";
import { search } from "../../search";
import { useAppStore } from "../../store";
import * as ipc from "../../ipc";
import { IconFolder, IconPlus, IconTag, IconSettings, IconSearch } from "../../components/Icons";

interface SearchResult {
  id: string;
  type: "project" | "action" | "tag";
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  action: () => void;
}

interface Props {
  onClose: () => void;
}

export function SearchModal({ onClose }: Props) {
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const projects = useAppStore((s) => s.projects);
  const vaultPath = useAppStore((s) => s.vaultPath);
  const openProject = useAppStore((s) => s.openProject);
  const toggleTag = useAppStore((s) => s.toggleTag);
  const addProject = useAppStore((s) => s.addProject);

  // Build unified results
  const results = useMemo((): SearchResult[] => {
    const q = query.trim().toLowerCase();
    const items: SearchResult[] = [];

    if (!q) {
      // Show recent projects + quick actions when empty
      const recent = [...projects]
        .sort((a, b) => (b.updated || b.date || "").localeCompare(a.updated || a.date || ""))
        .slice(0, 5);
      recent.forEach((p) => {
        items.push({
          id: `p-${p.folder_name}`,
          type: "project",
          title: p.title,
          subtitle: p.first_line || p.status,
          icon: <IconFolder size={16} />,
          action: () => { openProject(p.folder_name, "doc"); onClose(); },
        });
      });
      items.push({
        id: "action-new",
        type: "action",
        title: "New Project",
        subtitle: "Create a new project in the vault",
        icon: <IconPlus size={16} />,
        action: async () => {
          const name = window.prompt("Project name:");
          if (name?.trim() && vaultPath) {
            const p = await ipc.createProject(vaultPath, name.trim());
            addProject(p);
            openProject(p.folder_name, "edit");
          }
          onClose();
        },
      });
      return items;
    }

    // Search projects via MiniSearch
    const searchResults = search(q);
    searchResults.slice(0, 8).forEach((r) => {
      items.push({
        id: `p-${r.folder_name}`,
        type: "project",
        title: r.title as string,
        subtitle: r.first_line as string,
        icon: <IconFolder size={16} />,
        action: () => { openProject(r.folder_name as string, "doc"); onClose(); },
      });
    });

    // Search tags
    const allTags = new Set<string>();
    projects.forEach((p) => p.tags.forEach((t) => allTags.add(t)));
    Array.from(allTags)
      .filter((t) => t.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((tag) => {
        const count = projects.filter((p) => p.tags.includes(tag)).length;
        items.push({
          id: `t-${tag}`,
          type: "tag",
          title: `#${tag}`,
          subtitle: `${count} project${count !== 1 ? "s" : ""}`,
          icon: <IconTag size={16} />,
          action: () => { toggleTag(tag); onClose(); },
        });
      });

    // Actions that match
    if ("new project".includes(q) || "create".includes(q)) {
      items.push({
        id: "action-new",
        type: "action",
        title: "New Project",
        subtitle: "Create a new project",
        icon: <IconPlus size={16} />,
        action: async () => {
          const name = window.prompt("Project name:");
          if (name?.trim() && vaultPath) {
            const p = await ipc.createProject(vaultPath, name.trim());
            addProject(p);
            openProject(p.folder_name, "edit");
          }
          onClose();
        },
      });
    }

    // Settings always available
    if (!q || "settings".includes(q) || "theme".includes(q) || "dark".includes(q) || "light".includes(q)) {
      items.push({
        id: "action-settings",
        type: "action",
        title: "Settings",
        subtitle: "Theme, preferences",
        icon: <IconSettings size={16} />,
        action: () => { useAppStore.getState().setScreen("settings"); onClose(); },
      });
    }

    return items;
  }, [query, projects, vaultPath, openProject, toggleTag, addProject, onClose]);

  // Reset selection on query change
  useEffect(() => { setSelectedIdx(0); }, [query]);

  const handleSelect = useCallback((idx: number) => {
    results[idx]?.action();
  }, [results]);

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") { onClose(); return; }
    if (e.key === "ArrowDown") { e.preventDefault(); setSelectedIdx((i) => Math.min(i + 1, results.length - 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setSelectedIdx((i) => Math.max(i - 1, 0)); }
    if (e.key === "Enter") { e.preventDefault(); handleSelect(selectedIdx); }
  }

  // Group results by type for display
  const grouped = useMemo(() => {
    const groups: { label: string; items: (SearchResult & { globalIdx: number })[] }[] = [];
    const projectItems = results.filter((r) => r.type === "project").map((r, _i) => ({ ...r, globalIdx: results.indexOf(r) }));
    const tagItems = results.filter((r) => r.type === "tag").map((r) => ({ ...r, globalIdx: results.indexOf(r) }));
    const actionItems = results.filter((r) => r.type === "action").map((r) => ({ ...r, globalIdx: results.indexOf(r) }));

    if (projectItems.length) groups.push({ label: query ? "Projects" : "Recent", items: projectItems });
    if (tagItems.length) groups.push({ label: "Tags", items: tagItems });
    if (actionItems.length) groups.push({ label: "Actions", items: actionItems });
    return groups;
  }, [results, query]);

  return (
    <div className="modal-backdrop top" onClick={onClose}>
      <div className="command-palette" onClick={(e) => e.stopPropagation()}>
        {/* Input */}
        <div className="command-input-wrap">
          <span className="command-icon"><IconSearch size={16} /></span>
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search projects, tags, actions..."
            className="command-input"
          />
          <kbd className="command-hint">esc</kbd>
        </div>

        {/* Results */}
        <div className="command-results">
          {grouped.map((group) => (
            <div key={group.label}>
              <div className="command-group-label">{group.label}</div>
              {group.items.map((item) => (
                <div
                  key={item.id}
                  className={`command-item ${item.globalIdx === selectedIdx ? "selected" : ""}`}
                  onClick={() => handleSelect(item.globalIdx)}
                  onMouseEnter={() => setSelectedIdx(item.globalIdx)}
                >
                  <span className="command-item-icon">{item.icon}</span>
                  <div className="command-item-text">
                    <span className="command-item-title">{item.title}</span>
                    {item.subtitle && <span className="command-item-sub">{item.subtitle}</span>}
                  </div>
                  <span className="command-item-type">{item.type}</span>
                </div>
              ))}
            </div>
          ))}
          {results.length === 0 && query.trim() && (
            <div className="command-empty">No results for "{query}"</div>
          )}
        </div>

        {/* Footer */}
        <div className="command-footer">
          <span><kbd>↑↓</kbd> navigate</span>
          <span><kbd>↵</kbd> select</span>
          <span><kbd>esc</kbd> close</span>
        </div>
      </div>
    </div>
  );
}
