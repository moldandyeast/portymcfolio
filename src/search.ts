import MiniSearch from "minisearch";
import type { Project } from "./types";

let searchIndex: MiniSearch | null = null;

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
  const docs = projects.map((p, i) => ({
    ...p,
    id: i,
    tagsText: p.tags.join(" "),
  }));
  searchIndex.addAll(docs);
}

export function search(query: string) {
  if (!searchIndex || !query.trim()) return [];
  return searchIndex.search(query);
}
