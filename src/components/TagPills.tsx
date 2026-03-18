import { useState } from "react";

const TAG_COUNT = 6;
function getComputedColor(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#888";
}

function getTagColor(tag: string) {
  let hash = 0;
  for (let i = 0; i < tag.length; i++) hash = tag.charCodeAt(i) + ((hash << 5) - hash);
  const idx = Math.abs(hash) % TAG_COUNT;
  return { text: getComputedColor(`--tag-${idx}-fg`), bg: getComputedColor(`--tag-${idx}-bg`) };
}

interface Props {
  tags: string[];
  onChange?: (tags: string[]) => void;
  readOnly?: boolean;
}

export function TagPills({ tags, onChange, readOnly }: Props) {
  const [adding, setAdding] = useState(false);
  const [input, setInput] = useState("");

  return (
    <div className="chip-list">
      {tags.map((tag) => {
        const c = getTagColor(tag);
        return (
          <span key={tag} className="chip" style={{ color: c.text, backgroundColor: c.bg }}>
            {tag}
            {!readOnly && onChange && (
              <button className="chip-remove" onClick={() => onChange(tags.filter((t) => t !== tag))}>×</button>
            )}
          </span>
        );
      })}
      {!readOnly && onChange && !adding && (
        <button className="chip chip-add" onClick={() => setAdding(true)}>+ tag</button>
      )}
      {adding && (
        <input
          autoFocus
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && input.trim()) {
              const newTag = input.trim().toLowerCase();
              if (!tags.includes(newTag)) onChange?.([...tags, newTag]);
              setInput(""); setAdding(false);
            }
            if (e.key === "Escape") { setInput(""); setAdding(false); }
          }}
          onBlur={() => { setInput(""); setAdding(false); }}
          className="chip-input"
          placeholder="tag"
        />
      )}
    </div>
  );
}
