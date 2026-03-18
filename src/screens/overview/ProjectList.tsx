import { useAppStore } from "../../store";
import { ProjectRow } from "./ProjectRow";

export function ProjectList() {
  const projects = useAppStore((s) => s.projects);
  const activeTags = useAppStore((s) => s.activeTags);
  const sortField = useAppStore((s) => s.sortField);
  const showHidden = useAppStore((s) => s.showHidden);

  let filtered = showHidden ? projects : projects.filter((p) => !p.extra_fields?.hidden);
  if (activeTags.length > 0) {
    filtered = filtered.filter((p) => activeTags.every((tag) => p.tags.includes(tag)));
  }

  const sorted = [...filtered].sort((a, b) => {
    switch (sortField) {
      case "updated": return cmpDate(b.updated || b.date, a.updated || a.date);
      case "date": return cmpDate(b.date, a.date);
      case "title": return (a.title || "").localeCompare(b.title || "");
      case "status": return (a.status || "").localeCompare(b.status || "");
      default: return 0;
    }
  });

  if (sorted.length === 0) {
    return <div className="empty-state">{activeTags.length > 0 ? "No projects match these tags." : "No projects yet."}</div>;
  }

  return (
    <div style={{ flex: 1, overflowY: "auto" }}>
      {sorted.map((p) => <ProjectRow key={p.folder_name} project={p} />)}
    </div>
  );
}

function cmpDate(a: string | null, b: string | null): number {
  if (!a && !b) return 0;
  if (!a) return -1;
  if (!b) return 1;
  return a.localeCompare(b);
}
