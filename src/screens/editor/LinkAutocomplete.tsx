import { useState, useRef, useEffect } from "react";
import { useAppStore } from "../../store";

interface Props {
  onSelect: (folderName: string) => void;
  onClose: () => void;
  anchorRef: React.RefObject<HTMLElement | null>;
}

export function LinkAutocomplete({ onSelect, onClose, anchorRef }: Props) {
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const projects = useAppStore((s) => s.projects);
  const currentProject = useAppStore((s) => s.currentProject);
  const inputRef = useRef<HTMLInputElement>(null);
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });

  const filtered = projects.filter(
    (p) => p.folder_name !== currentProject && p.title.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => { setSelectedIdx(0); }, [query]);

  useEffect(() => {
    if (anchorRef.current) {
      const r = anchorRef.current.getBoundingClientRect();
      setPos({ top: r.bottom + 4, left: Math.max(r.left, 8) });
    }
  }, [anchorRef]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") { onClose(); return; }
    if (e.key === "ArrowDown") { e.preventDefault(); setSelectedIdx((i) => Math.min(i + 1, filtered.length - 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setSelectedIdx((i) => Math.max(i - 1, 0)); }
    if (e.key === "Enter" && filtered[selectedIdx]) { e.preventDefault(); onSelect(filtered[selectedIdx].folder_name); }
  }

  return (
    <div ref={ref} className="tag-picker" style={{ position: "fixed", top: pos.top, left: pos.left, width: 240, zIndex: 100 }}>
      <input
        ref={inputRef}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Link to project..."
        className="tag-picker-input"
      />
      <div className="tag-picker-list">
        {filtered.map((p, i) => (
          <button
            key={p.folder_name}
            className={`tag-picker-item ${i === selectedIdx ? "selected" : ""}`}
            onClick={() => onSelect(p.folder_name)}
            onMouseEnter={() => setSelectedIdx(i)}
          >
            <div>
              <span className="tag-picker-label">{p.title}</span>
              {p.first_line && <div style={{ fontSize: "0.692rem", color: "var(--text-muted)", marginTop: 1 }}>{p.first_line}</div>}
            </div>
          </button>
        ))}
        {filtered.length === 0 && (
          <div className="tag-picker-empty">
            {projects.length <= 1 ? "Create more projects first" : "No matches"}
          </div>
        )}
      </div>
    </div>
  );
}
