import { useAppStore } from "../../store";
import { ProjectRow } from "./ProjectRow";

export function ProjectList() {
  const projects = useAppStore((s) => s.projects);
  const activeTags = useAppStore((s) => s.activeTags);
  const sortField = useAppStore((s) => s.sortField);

  let filtered = projects;
  if (activeTags.length > 0) {
    filtered = filtered.filter((p) =>
      activeTags.every((tag) => p.tags.includes(tag))
    );
  }

  const sorted = [...filtered].sort((a, b) => {
    switch (sortField) {
      case "updated":
        return compareDate(b.updated || b.date, a.updated || a.date);
      case "date":
        return compareDate(b.date, a.date);
      case "title":
        return (a.title || "").localeCompare(b.title || "");
      case "status":
        return (a.status || "").localeCompare(b.status || "");
      default:
        return 0;
    }
  });

  if (sorted.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-text-muted text-sm">
        {activeTags.length > 0 ? "No projects match these tags." : "No projects yet."}
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto">
      {sorted.map((project) => (
        <ProjectRow key={project.folder_name} project={project} />
      ))}
    </div>
  );
}

function compareDate(a: string | null, b: string | null): number {
  if (!a && !b) return 0;
  if (!a) return -1;
  if (!b) return 1;
  return a.localeCompare(b);
}
