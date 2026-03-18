import { useState, useRef, useEffect } from "react";
import { useAppStore } from "../../store";

interface Props {
  onSelect: (folderName: string) => void;
  onClose: () => void;
}

export function LinkAutocomplete({ onSelect, onClose }: Props) {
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

  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => { setSelectedIdx(0); }, [query]);

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") { onClose(); return; }
    if (e.key === "ArrowDown") { e.preventDefault(); setSelectedIdx((i) => Math.min(i + 1, filtered.length - 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setSelectedIdx((i) => Math.max(i - 1, 0)); }
    if (e.key === "Enter" && filtered[selectedIdx]) {
      e.preventDefault();
      onSelect(filtered[selectedIdx].folder_name);
    }
  }

  return (
    <div className="modal-backdrop top" onClick={onClose}>
      <div className="modal" style={{ width: 320 }} onClick={(e) => e.stopPropagation()}>
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Link to project..."
          className="modal-input"
        />
        <div style={{ maxHeight: 240, overflowY: "auto" }}>
          {filtered.map((p, i) => (
            <div
              key={p.folder_name}
              onClick={() => onSelect(p.folder_name)}
              style={{
                padding: "10px 16px",
                fontSize: "1rem",
                cursor: "pointer",
                background: i === selectedIdx ? "rgba(74,158,255,0.1)" : "transparent",
                color: i === selectedIdx ? "var(--text)" : "var(--text-secondary)",
                borderBottom: "1px solid #333",
              }}
            >
              <div style={{ fontWeight: 500 }}>{p.title}</div>
              {p.first_line && <div style={{ fontSize: "0.846rem", color: "var(--text-muted)", marginTop: 2 }}>{p.first_line}</div>}
            </div>
          ))}
          {filtered.length === 0 && (
            <div style={{ padding: 16, fontSize: "0.923rem", color: "var(--text-muted)", textAlign: "center" }}>
              {projects.length <= 1 ? "Create more projects to link between them" : "No matches"}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
