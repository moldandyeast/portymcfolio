import { useState, useRef, useEffect, useMemo } from "react";
import { useAppStore } from "../store";

interface Props {
  onSelect: (tag: string) => void;
  onClose: () => void;
  exclude: string[];
}

export function TagPicker({ onSelect, onClose, exclude }: Props) {
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const projects = useAppStore((s) => s.projects);
  const inputRef = useRef<HTMLInputElement>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => { setSelectedIdx(0); }, [query]);

  useEffect(() => {
    if (!ref.current) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  // Build filter options: tags + statuses + clients
  const tagData = useMemo(() => {
    const counts = new Map<string, number>();
    // Tags
    projects.forEach((p) => p.tags.forEach((t) => counts.set(t, (counts.get(t) || 0) + 1)));
    // Statuses
    projects.forEach((p) => {
      if (p.status) counts.set(p.status, (counts.get(p.status) || 0) + 1);
    });
    // Clients
    projects.forEach((p) => {
      const clients = (p.extra_fields?.clients as string[]) || [];
      clients.forEach((c) => counts.set(c, (counts.get(c) || 0) + 1));
    });
    return Array.from(counts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count);
  }, [projects]);

  const q = query.trim().toLowerCase();
  const filtered = q
    ? tagData.filter((t) => t.tag.toLowerCase().includes(q) && !exclude.includes(t.tag))
    : tagData.filter((t) => !exclude.includes(t.tag));

  const canCreate = q && !tagData.some((t) => t.tag.toLowerCase() === q) && !exclude.includes(q);

  function handleSelect(tag: string) {
    onSelect(tag);
    setQuery("");
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") { onClose(); return; }
    if (e.key === "ArrowDown") { e.preventDefault(); setSelectedIdx((i) => Math.min(i + 1, filtered.length + (canCreate ? 0 : -1))); }
    if (e.key === "ArrowUp") { e.preventDefault(); setSelectedIdx((i) => Math.max(i - 1, 0)); }
    if (e.key === "Enter") {
      e.preventDefault();
      if (canCreate && selectedIdx === 0) {
        handleSelect(q);
      } else {
        const idx = canCreate ? selectedIdx - 1 : selectedIdx;
        if (filtered[idx]) handleSelect(filtered[idx].tag);
        else if (canCreate) handleSelect(q);
      }
    }
  }

  return (
    <div ref={ref} className="tag-picker">
      <input
        ref={inputRef}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Search or create tag..."
        className="tag-picker-input"
      />
      <div className="tag-picker-list">
        {canCreate && (
          <button
            className={`tag-picker-item create ${selectedIdx === 0 ? "selected" : ""}`}
            onClick={() => handleSelect(q)}
            onMouseEnter={() => setSelectedIdx(0)}
          >
            <span className="tag-picker-label">Create "{q}"</span>
            <span className="tag-picker-badge">new</span>
          </button>
        )}
        {filtered.map((t, i) => {
          const idx = canCreate ? i + 1 : i;
          return (
            <button
              key={t.tag}
              className={`tag-picker-item ${idx === selectedIdx ? "selected" : ""}`}
              onClick={() => handleSelect(t.tag)}
              onMouseEnter={() => setSelectedIdx(idx)}
            >
              <span className="tag-picker-label">{t.tag}</span>
              <span className="tag-picker-count">{t.count}</span>
            </button>
          );
        })}
        {filtered.length === 0 && !canCreate && (
          <div className="tag-picker-empty">No tags found</div>
        )}
      </div>
    </div>
  );
}
