import { useState, useRef, useEffect } from "react";

const STATUSES = ["draft", "in-progress", "review", "shipped", "paused", "archived"];

function statusClass(status: string): string {
  const s = status.toLowerCase();
  if (s === "draft") return "status-draft";
  if (s === "in-progress") return "status-in-progress";
  if (s === "review") return "status-review";
  if (s === "shipped") return "status-shipped";
  if (s === "paused") return "status-paused";
  if (s === "archived") return "status-archived";
  return "status-default";
}

interface Props {
  status: string;
  onChange?: (status: string) => void;
}

export function StatusBadge({ status, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  return (
    <div ref={ref} style={{ position: "relative", display: "inline-block" }}>
      <button
        className={`status-badge ${statusClass(status)}`}
        onClick={() => onChange && setOpen(!open)}
      >
        {status}
      </button>
      {open && (
        <div className="status-dropdown">
          {STATUSES.map((s) => (
            <button
              key={s}
              className={statusClass(s)}
              style={{ background: "none" }}
              onClick={() => { onChange?.(s); setOpen(false); }}
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
