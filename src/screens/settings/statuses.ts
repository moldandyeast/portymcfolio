const STATUSES_KEY = "porty:statuses";
const DEFAULT_STATUSES = ["draft", "in-progress", "review", "shipped", "paused", "archived"];

export function loadStatuses(): string[] {
  try {
    const raw = localStorage.getItem(STATUSES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return [...DEFAULT_STATUSES];
}

export function saveStatuses(statuses: string[]) {
  localStorage.setItem(STATUSES_KEY, JSON.stringify(statuses));
}
