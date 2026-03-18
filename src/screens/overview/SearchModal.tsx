import { useState, useEffect, useCallback } from "react";
import { search, buildSearchIndex } from "../../search";
import { useAppStore } from "../../store";
import { StatusBadge } from "../../components/StatusBadge";

interface Props {
  onClose: () => void;
}

export function SearchModal({ onClose }: Props) {
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const projects = useAppStore((s) => s.projects);
  const openProject = useAppStore((s) => s.openProject);

  useEffect(() => {
    buildSearchIndex(projects);
  }, [projects]);

  const results = query.trim() ? search(query) : [];

  const handleSelect = useCallback((folderName: string) => {
    openProject(folderName, "view");
    onClose();
  }, [openProject, onClose]);

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") { onClose(); return; }
    if (e.key === "ArrowDown") { e.preventDefault(); setSelectedIdx((i) => Math.min(i + 1, results.length - 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setSelectedIdx((i) => Math.max(i - 1, 0)); }
    if (e.key === "Enter" && results[selectedIdx]) {
      handleSelect(results[selectedIdx].folder_name as string);
    }
  }

  useEffect(() => { setSelectedIdx(0); }, [query]);

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-start justify-center pt-[15vh]" onClick={onClose}>
      <div
        className="bg-surface border border-border rounded-lg w-[500px] max-h-[60vh] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Search projects..."
          className="w-full px-4 py-3 bg-transparent text-sm text-text outline-none border-b border-border"
        />
        {results.length > 0 && (
          <div className="overflow-y-auto">
            {results.map((r, i) => (
              <div
                key={r.id}
                onClick={() => handleSelect(r.folder_name as string)}
                className={`px-4 py-2.5 cursor-pointer flex items-center gap-3 ${
                  i === selectedIdx ? "bg-accent/10" : "hover:bg-[#2a2a2a]"
                }`}
              >
                <div className="flex-1 min-w-0">
                  <div className="text-sm text-text">{r.title as string}</div>
                  <div className="text-xs text-text-muted truncate">{r.first_line as string}</div>
                </div>
                <StatusBadge status={r.status as string} />
              </div>
            ))}
          </div>
        )}
        {query.trim() && results.length === 0 && (
          <div className="px-4 py-6 text-center text-text-muted text-sm">No results</div>
        )}
      </div>
    </div>
  );
}
