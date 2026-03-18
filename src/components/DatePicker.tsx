import { useState, useRef, useEffect } from "react";

type DateMode = "date" | "range" | "month" | "year";

interface Props {
  value: string;
  onChange: (value: string) => void;
}

function parseValue(val: string): { mode: DateMode; start: string; end: string } {
  if (!val) return { mode: "date", start: "", end: "" };
  if (val.includes("/")) { const [s, e] = val.split("/"); return { mode: "range", start: s, end: e }; }
  if (/^\d{4}$/.test(val)) return { mode: "year", start: val, end: "" };
  if (/^\d{4}-\d{2}$/.test(val)) return { mode: "month", start: val, end: "" };
  return { mode: "date", start: val, end: "" };
}

function serialize(mode: DateMode, start: string, end: string): string {
  if (mode === "range" && start && end) return `${start}/${end}`;
  return start;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

export function formatDateDisplay(val: string): string {
  if (!val) return "";
  if (val.includes("/")) { const [s, e] = val.split("/"); return `${fmtShort(s)} → ${fmtShort(e)}`; }
  return fmtShort(val);
}

function fmtShort(val: string): string {
  if (/^\d{4}$/.test(val)) return val;
  if (/^\d{4}-\d{2}$/.test(val)) { const [y, m] = val.split("-"); return `${MONTHS[parseInt(m) - 1]} ${y}`; }
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    const [y, m, d] = val.split("-");
    return `${MONTHS[parseInt(m) - 1]} ${parseInt(d)}, ${y}`;
  }
  return val;
}

function pad(n: number): string { return n < 10 ? `0${n}` : `${n}`; }
function toISO(y: number, m: number, d: number): string { return `${y}-${pad(m + 1)}-${pad(d)}`; }
function today(): string { const d = new Date(); return toISO(d.getFullYear(), d.getMonth(), d.getDate()); }
function thisMonth(): string { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; }
function thisYear(): string { return String(new Date().getFullYear()); }

function getCalendarDays(year: number, month: number): (number | null)[] {
  const first = new Date(year, month, 1).getDay();
  const offset = (first + 6) % 7; // Monday = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  return cells;
}

const MODES: { id: DateMode; label: string }[] = [
  { id: "date", label: "Day" },
  { id: "range", label: "Range" },
  { id: "month", label: "Month" },
  { id: "year", label: "Year" },
];

export function DatePicker({ value, onChange }: Props) {
  const parsed = parseValue(value);
  const [mode, setMode] = useState<DateMode>(parsed.mode);
  const [start, setStart] = useState(parsed.start);
  const [end, setEnd] = useState(parsed.end);
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(() => {
    const s = parsed.start;
    return s ? parseInt(s.slice(0, 4)) || new Date().getFullYear() : new Date().getFullYear();
  });
  const [viewMonth, setViewMonth] = useState(() => {
    const s = parsed.start;
    return s && s.length >= 7 ? parseInt(s.slice(5, 7)) - 1 : new Date().getMonth();
  });
  const [rangePicking, setRangePicking] = useState<"start" | "end">("start");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  function commit(m: DateMode, s: string, e: string) { onChange(serialize(m, s, e)); }

  function handleDayClick(day: number) {
    const iso = toISO(viewYear, viewMonth, day);
    if (mode === "date") {
      setStart(iso); commit("date", iso, ""); setOpen(false);
    } else if (mode === "range") {
      if (rangePicking === "start") {
        setStart(iso); setEnd(""); setRangePicking("end");
      } else {
        const s = start < iso ? start : iso;
        const e = start < iso ? iso : start;
        setStart(s); setEnd(e); commit("range", s, e); setRangePicking("start"); setOpen(false);
      }
    }
  }

  function handleMonthClick(m: number) {
    const val = `${viewYear}-${pad(m + 1)}`;
    setStart(val); commit("month", val, ""); setOpen(false);
  }

  function handleYearClick(y: number) {
    const val = String(y);
    setStart(val); commit("year", val, ""); setOpen(false);
  }

  function handleModeChange(m: DateMode) {
    setMode(m);
    setRangePicking("start");
  }

  function isSelected(day: number): boolean {
    const iso = toISO(viewYear, viewMonth, day);
    if (mode === "range" && start && end) return iso >= start && iso <= end;
    return iso === start;
  }

  function isRangeEdge(day: number): boolean {
    const iso = toISO(viewYear, viewMonth, day);
    return iso === start || iso === end;
  }

  function isToday(day: number): boolean {
    const d = new Date();
    return viewYear === d.getFullYear() && viewMonth === d.getMonth() && day === d.getDate();
  }

  const days = getCalendarDays(viewYear, viewMonth);
  const startYear = viewYear - (viewYear % 12);

  const btnRef = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });

  useEffect(() => {
    if (open && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      setPos({ top: r.bottom + 4, left: Math.max(r.left, 8) });
    }
  }, [open]);

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <div className="input-clearable">
        <button ref={btnRef} className="date-display" onClick={() => setOpen(!open)}>
          {value ? formatDateDisplay(value) : <span style={{ color: "var(--text-muted)" }}>Set date...</span>}
        </button>
        {value && <button className="input-clear" onClick={() => { setStart(""); setEnd(""); onChange(""); }}>×</button>}
      </div>

      {open && (
        <div className="date-dropdown" style={{ top: pos.top, left: pos.left }}>
          {/* Mode tabs */}
          <div className="date-modes">
            {MODES.map((m) => (
              <button key={m.id} className={`date-mode ${mode === m.id ? "active" : ""}`} onClick={() => handleModeChange(m.id)}>{m.label}</button>
            ))}
          </div>

          {/* Calendar for date/range */}
          {(mode === "date" || mode === "range") && (
            <div className="cal">
              <div className="cal-nav">
                <button onClick={() => { if (viewMonth === 0) { setViewMonth(11); setViewYear(viewYear - 1); } else setViewMonth(viewMonth - 1); }}>‹</button>
                <span>{MONTHS[viewMonth]} {viewYear}</span>
                <button onClick={() => { if (viewMonth === 11) { setViewMonth(0); setViewYear(viewYear + 1); } else setViewMonth(viewMonth + 1); }}>›</button>
              </div>
              {mode === "range" && (
                <div className="cal-hint">{rangePicking === "start" ? "Select start date" : "Select end date"}</div>
              )}
              <div className="cal-grid">
                {DAYS.map((d) => <span key={d} className="cal-head">{d}</span>)}
                {days.map((day, i) => day ? (
                  <button
                    key={i}
                    className={`cal-day${isSelected(day) ? " selected" : ""}${isRangeEdge(day) ? " edge" : ""}${isToday(day) ? " today" : ""}`}
                    onClick={() => handleDayClick(day)}
                  >{day}</button>
                ) : <span key={i} />)}
              </div>
            </div>
          )}

          {/* Month grid */}
          {mode === "month" && (
            <div className="cal">
              <div className="cal-nav">
                <button onClick={() => setViewYear(viewYear - 1)}>‹</button>
                <span>{viewYear}</span>
                <button onClick={() => setViewYear(viewYear + 1)}>›</button>
              </div>
              <div className="cal-month-grid">
                {MONTHS.map((m, i) => (
                  <button
                    key={m}
                    className={`cal-month${start === `${viewYear}-${pad(i + 1)}` ? " selected" : ""}`}
                    onClick={() => handleMonthClick(i)}
                  >{m}</button>
                ))}
              </div>
            </div>
          )}

          {/* Year grid */}
          {mode === "year" && (
            <div className="cal">
              <div className="cal-nav">
                <button onClick={() => setViewYear(viewYear - 12)}>‹</button>
                <span>{startYear}–{startYear + 11}</span>
                <button onClick={() => setViewYear(viewYear + 12)}>›</button>
              </div>
              <div className="cal-year-grid">
                {Array.from({ length: 12 }, (_, i) => startYear + i).map((y) => (
                  <button
                    key={y}
                    className={`cal-year${start === String(y) ? " selected" : ""}${y === new Date().getFullYear() ? " today" : ""}`}
                    onClick={() => handleYearClick(y)}
                  >{y}</button>
                ))}
              </div>
            </div>
          )}

          {/* Quick actions */}
          <div className="date-quick">
            <button onClick={() => { setStart(today()); setMode("date"); commit("date", today(), ""); setOpen(false); }}>Today</button>
            <button onClick={() => { setStart(thisMonth()); setMode("month"); commit("month", thisMonth(), ""); setOpen(false); }}>This month</button>
            <button onClick={() => { setStart(thisYear()); setMode("year"); commit("year", thisYear(), ""); setOpen(false); }}>This year</button>
          </div>
        </div>
      )}
    </div>
  );
}
