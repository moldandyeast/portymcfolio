import { useState, useRef, useEffect } from "react";
import { useAppStore } from "../../store";

interface Props {
  onSelect: (folderName: string) => void;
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
    <>
      <div style={{ position: "fixed", inset: 0, zIndex: 40 }} onClick={onClose} />
      <div className="modal" style={{ position: "fixed", top: position.top, left: position.left, zIndex: 50, width: 260 }}>
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Search projects..."
          className="modal-input"
          style={{ fontSize: 13 }}
        />
        <div style={{ maxHeight: 200, overflowY: "auto" }}>
          {filtered.map((p, i) => (
            <button
              key={p.folder_name}
              onClick={() => onSelect(p.folder_name)}
              style={{
                display: "block",
                width: "100%",
                textAlign: "left",
                padding: "8px 14px",
                fontSize: 12,
                fontFamily: "inherit",
                border: "none",
                background: i === selectedIdx ? "rgba(74,158,255,0.1)" : "transparent",
                color: i === selectedIdx ? "#eee" : "#888",
                cursor: "pointer",
              }}
            >
              {p.title}
            </button>
          ))}
          {filtered.length === 0 && (
            <div style={{ padding: "12px 14px", fontSize: 11, color: "#555" }}>No projects found</div>
          )}
        </div>
      </div>
    </>
  );
}
