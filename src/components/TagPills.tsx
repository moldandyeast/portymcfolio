import { useState, useRef, useEffect } from "react";
import { TagPicker } from "./TagPicker";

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
  const [showPicker, setShowPicker] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const [pickerPos, setPickerPos] = useState({ top: 0, left: 0 });

  useEffect(() => {
    if (showPicker && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      setPickerPos({ top: r.bottom + 4, left: Math.max(r.left, 8) });
    }
  }, [showPicker]);

  function handleAdd(tag: string) {
    if (!tags.includes(tag)) onChange?.([...tags, tag]);
    setShowPicker(false);
  }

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
      {!readOnly && onChange && (
        <button ref={btnRef} className="chip chip-add" onClick={() => setShowPicker(true)}>+ tag</button>
      )}
      {showPicker && (
        <div style={{ position: "fixed", top: pickerPos.top, left: pickerPos.left, zIndex: 100 }}>
          <TagPicker onSelect={handleAdd} onClose={() => setShowPicker(false)} exclude={tags} />
        </div>
      )}
    </div>
  );
}
