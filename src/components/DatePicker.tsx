import { useState, useRef, useEffect } from "react";

type DateMode = "date" | "range" | "month" | "year";

interface Props {
  value: string;       // stored as: "2026-03-18", "2026-03-10/2026-03-18", "2026-03", "2026"
  onChange: (value: string) => void;
}

function parseValue(val: string): { mode: DateMode; start: string; end: string } {
  if (!val) return { mode: "date", start: "", end: "" };
  if (val.includes("/")) {
    const [s, e] = val.split("/");
    return { mode: "range", start: s, end: e };
  }
  if (/^\d{4}$/.test(val)) return { mode: "year", start: val, end: "" };
  if (/^\d{4}-\d{2}$/.test(val)) return { mode: "month", start: val, end: "" };
  return { mode: "date", start: val, end: "" };
}

function serialize(mode: DateMode, start: string, end: string): string {
  if (mode === "range" && start && end) return `${start}/${end}`;
  return start;
}

const MODES: { id: DateMode; label: string }[] = [
  { id: "date", label: "Date" },
  { id: "range", label: "Range" },
  { id: "month", label: "Month" },
  { id: "year", label: "Year" },
];

export function formatDateDisplay(val: string): string {
  if (!val) return "";
  if (val.includes("/")) {
    const [s, e] = val.split("/");
    return `${formatSingle(s)} → ${formatSingle(e)}`;
  }
  return formatSingle(val);
}

function formatSingle(val: string): string {
  if (/^\d{4}$/.test(val)) return val;
  if (/^\d{4}-\d{2}$/.test(val)) {
    const [y, m] = val.split("-");
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${months[parseInt(m) - 1]} ${y}`;
  }
  try {
    return new Date(val + "T00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch { return val; }
}

export function DatePicker({ value, onChange }: Props) {
  const parsed = parseValue(value);
  const [mode, setMode] = useState<DateMode>(parsed.mode);
  const [start, setStart] = useState(parsed.start);
  const [end, setEnd] = useState(parsed.end);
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

  function commit(m: DateMode, s: string, e: string) {
    const val = serialize(m, s, e);
    onChange(val);
  }

  function handleModeChange(m: DateMode) {
    setMode(m);
    // Reset values to match mode
    if (m === "year" && start) {
      const y = start.slice(0, 4);
      setStart(y); setEnd("");
      commit(m, y, "");
    } else if (m === "month" && start) {
      const ym = start.slice(0, 7);
      setStart(ym); setEnd("");
      commit(m, ym, "");
    } else if (m === "date") {
      setEnd("");
      commit(m, start, "");
    } else if (m === "range") {
      if (!end) setEnd(start);
      commit(m, start, end || start);
    }
  }

  function handleStartChange(val: string) {
    setStart(val);
    commit(mode, val, end);
  }

  function handleEndChange(val: string) {
    setEnd(val);
    commit(mode, start, val);
  }

  return (
    <div ref={ref} style={{ position: "relative" }}>
      {/* Display button */}
      <button className="date-display" onClick={() => setOpen(!open)}>
        {value ? formatDateDisplay(value) : <span style={{ color: "var(--text-muted)" }}>Set date...</span>}
      </button>

      {/* Dropdown */}
      {open && (
        <div className="date-dropdown">
          {/* Mode tabs */}
          <div className="date-modes">
            {MODES.map((m) => (
              <button
                key={m.id}
                className={`date-mode ${mode === m.id ? "active" : ""}`}
                onClick={() => handleModeChange(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Inputs */}
          <div className="date-inputs">
            {mode === "year" && (
              <input
                type="number"
                className="meta-input"
                value={start}
                onChange={(e) => handleStartChange(e.target.value)}
                placeholder="2026"
                min={2000}
                max={2099}
              />
            )}

            {mode === "month" && (
              <input
                type="month"
                className="meta-input"
                value={start}
                onChange={(e) => handleStartChange(e.target.value)}
              />
            )}

            {mode === "date" && (
              <input
                type="date"
                className="meta-input"
                value={start}
                onChange={(e) => handleStartChange(e.target.value)}
              />
            )}

            {mode === "range" && (
              <>
                <label className="date-range-label">From</label>
                <input
                  type="date"
                  className="meta-input"
                  value={start}
                  onChange={(e) => handleStartChange(e.target.value)}
                />
                <label className="date-range-label">To</label>
                <input
                  type="date"
                  className="meta-input"
                  value={end}
                  onChange={(e) => handleEndChange(e.target.value)}
                />
              </>
            )}
          </div>

          {/* Quick actions */}
          <div className="date-quick">
            <button onClick={() => {
              const now = new Date().toISOString().slice(0, 10);
              setStart(now); setEnd(""); setMode("date");
              commit("date", now, "");
              setOpen(false);
            }}>Today</button>
            <button onClick={() => {
              const now = new Date().toISOString().slice(0, 7);
              setStart(now); setEnd(""); setMode("month");
              commit("month", now, "");
              setOpen(false);
            }}>This month</button>
            <button onClick={() => {
              const now = String(new Date().getFullYear());
              setStart(now); setEnd(""); setMode("year");
              commit("year", now, "");
              setOpen(false);
            }}>This year</button>
            {value && (
              <button onClick={() => {
                setStart(""); setEnd(""); onChange("");
                setOpen(false);
              }} style={{ color: "var(--status-draft-fg)" }}>Clear</button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
