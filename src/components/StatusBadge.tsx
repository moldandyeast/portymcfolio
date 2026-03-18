import { useState, useRef, useEffect } from "react";

const STATUS_COLORS: Record<string, { text: string; bg: string }> = {
  draft: { text: "#cfb86f", bg: "#2e2a1e" },
  "in-progress": { text: "#6fb3cf", bg: "#1a2e3e" },
  review: { text: "#b06fcf", bg: "#2e1e2e" },
  shipped: { text: "#6fcf6f", bg: "#1e3a1e" },
  paused: { text: "#888", bg: "#2a2a2a" },
  archived: { text: "#888", bg: "#2a2a2a" },
};

const STATUSES = ["draft", "in-progress", "review", "shipped", "paused", "archived"];

interface Props {
  status: string;
  onChange?: (status: string) => void;
}

export function StatusBadge({ status, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const colors = STATUS_COLORS[status] || { text: "#888", bg: "#2a2a2a" };

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  return (
    <div ref={ref} className="relative inline-block">
      <button
        onClick={() => onChange && setOpen(!open)}
        className="text-[11px] px-2 py-0.5 rounded-[10px] cursor-pointer"
        style={{ color: colors.text, backgroundColor: colors.bg }}
      >
        {status}
      </button>
      {open && (
        <div className="absolute top-full left-0 mt-1 bg-surface border border-border rounded-md shadow-lg z-50 py-1 min-w-[120px]">
          {STATUSES.map((s) => {
            const c = STATUS_COLORS[s]!;
            return (
              <button
                key={s}
                onClick={() => { onChange?.(s); setOpen(false); }}
                className="block w-full text-left px-3 py-1 text-[12px] hover:bg-border transition-colors"
                style={{ color: c.text }}
              >
                {s}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
