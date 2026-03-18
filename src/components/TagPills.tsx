import { useState } from "react";

// Tag color indices map to CSS variables --tag-0-fg / --tag-0-bg etc.
const TAG_COUNT = 6;
function getComputedColor(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#888";
}

function getTagColor(tag: string) {
  let hash = 0;
  for (let i = 0; i < tag.length; i++) hash = tag.charCodeAt(i) + ((hash << 5) - hash);
  const idx = Math.abs(hash) % TAG_COUNT;
  return {
    text: getComputedColor(`--tag-${idx}-fg`),
    bg: getComputedColor(`--tag-${idx}-bg`),
  };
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
    <div className="flex flex-wrap items-center gap-1.5">
      {tags.map((tag) => {
        const c = getTagColor(tag);
        return (
          <span
            key={tag}
            className="text-[11px] px-2 py-0.5 rounded-[10px] inline-flex items-center gap-1"
            style={{ color: c.text, backgroundColor: c.bg }}
          >
            {tag}
            {!readOnly && onChange && (
              <button
                onClick={() => onChange(tags.filter((t) => t !== tag))}
                className="opacity-60 hover:opacity-100 ml-0.5"
              >
                ×
              </button>
            )}
          </span>
        );
      })}
      {!readOnly && onChange && !adding && (
        <button
          onClick={() => setAdding(true)}
          className="text-[11px] px-2 py-0.5 rounded-[10px] bg-[#2a2a2a] text-text-muted hover:text-text-secondary transition-colors"
        >
          + tag
        </button>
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
              setInput("");
              setAdding(false);
            }
            if (e.key === "Escape") { setInput(""); setAdding(false); }
          }}
          onBlur={() => { setInput(""); setAdding(false); }}
          className="text-[11px] px-2 py-0.5 rounded-[10px] bg-[#2a2a2a] text-text border border-border outline-none w-20"
          placeholder="tag name"
        />
      )}
    </div>
  );
}
