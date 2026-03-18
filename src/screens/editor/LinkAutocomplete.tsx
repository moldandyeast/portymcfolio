import { useState, useRef, useEffect } from "react";
import { useAppStore } from "../../store";

interface Props {
  onSelect: (folderName: string, title: string) => void;
  onClose: () => void;
  position: { top: number; left: number };
}

export function LinkAutocomplete({ onSelect, onClose, position }: Props) {
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const projects = useAppStore((s) => s.projects);
  const currentProject = useAppStore((s) => s.currentProject);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = projects.filter(
    (p) =>
      p.folder_name !== currentProject &&
      p.title.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => { setSelectedIdx(0); }, [query]);

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") { onClose(); return; }
    if (e.key === "ArrowDown") { e.preventDefault(); setSelectedIdx((i) => Math.min(i + 1, filtered.length - 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setSelectedIdx((i) => Math.max(i - 1, 0)); }
    if (e.key === "Enter" && filtered[selectedIdx]) {
      e.preventDefault();
      onSelect(filtered[selectedIdx].folder_name, filtered[selectedIdx].title);
    }
  }

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div
        className="absolute z-50 bg-surface border border-border rounded-lg shadow-2xl w-64 overflow-hidden"
        style={{ top: position.top, left: position.left }}
      >
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Search projects..."
          className="w-full px-3 py-2 bg-transparent text-sm text-text outline-none border-b border-border"
        />
        <div className="max-h-48 overflow-y-auto">
          {filtered.map((p, i) => (
            <button
              key={p.folder_name}
              onClick={() => onSelect(p.folder_name, p.title)}
              className={`block w-full text-left px-3 py-2 text-sm ${
                i === selectedIdx ? "bg-accent/10 text-text" : "text-text-secondary hover:bg-[#2a2a2a]"
              }`}
            >
              {p.title}
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="px-3 py-3 text-xs text-text-muted">No projects found</div>
          )}
        </div>
      </div>
    </>
  );
}
