import MiniSearch from "minisearch";
import type { Project } from "./types";

let searchIndex: MiniSearch | null = null;
let indexedIds = new Map<string, number>(); // folder_name → doc id

function makeDoc(p: Project, id: number) {
  return { ...p, id, tagsText: p.tags.join(" ") };
}

export function buildSearchIndex(projects: Project[]) {
  searchIndex = new MiniSearch({
    fields: ["title", "tagsText", "status", "body"],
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
