import MiniSearch from "minisearch";
import type { Project } from "./types";

let searchIndex: MiniSearch | null = null;
let indexedIds = new Map<string, number>(); // folder_name → doc id

function expandDate(d: string | null): string {
  if (!d) return "";
  // Expand "2026-03-10/2026-03-18" → "2026-03-10 2026-03-18 2026 March Mar 03"
  const parts: string[] = [];
  const dates = d.includes("/") ? d.split("/") : [d];
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const monthsShort = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  for (const dt of dates) {
    parts.push(dt);
    if (/^\d{4}$/.test(dt)) { parts.push(dt); }
    else if (/^\d{4}-\d{2}/.test(dt)) {
      const [y, m] = dt.split("-");
      parts.push(y, months[parseInt(m) - 1], monthsShort[parseInt(m) - 1]);
    }
  }
  return parts.join(" ");
}

function makeDoc(p: Project, id: number) {
  return { ...p, id, tagsText: p.tags.join(" "), dateText: expandDate(p.date) };
}

export function buildSearchIndex(projects: Project[]) {
  searchIndex = new MiniSearch({
    fields: ["title", "tagsText", "status", "dateText", "body"],
    storeFields: ["folder_name", "title", "first_line", "status", "tags"],
    searchOptions: {
      boost: { title: 3, tagsText: 2, status: 1, body: 1 },
      prefix: true,
      fuzzy: 0.2,
    },
  });
  indexedIds = new Map();
  projects.forEach((p, i) => {
    indexedIds.set(p.folder_name, i);
    searchIndex!.add(makeDoc(p, i));
  });
}

// Incremental update — re-index a single project without rebuilding everything
export function updateSearchProject(project: Project) {
  if (!searchIndex) return;
  const existingId = indexedIds.get(project.folder_name);
  if (existingId !== undefined) {
    searchIndex.discard(existingId);
  }
  const newId = existingId ?? indexedIds.size;
  indexedIds.set(project.folder_name, newId);
  searchIndex.add(makeDoc(project, newId));
}

export function search(query: string) {
  if (!searchIndex || !query.trim()) return [];
  return searchIndex.search(query);
}
