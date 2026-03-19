import { useMemo } from "react";
import { useAppStore } from "../../store";
import { ProjectRow } from "./ProjectRow";

function cmpDate(a: string | null, b: string | null): number {
  const aD = a?.includes("/") ? a.split("/")[0] : (a || "");
  const bD = b?.includes("/") ? b.split("/")[0] : (b || "");
  return aD.localeCompare(bD);
}

export function SmartList() {
  const projects = useAppStore((s) => s.projects);
  const activeTags = useAppStore((s) => s.activeTags);
  const showHidden = useAppStore((s) => s.showHidden);
  const sortField = useAppStore((s) => s.sortField);
  const sortDir = useAppStore((s) => s.sortDir);

  const sorted = useMemo(() => {
    let list = showHidden ? projects : projects.filter((p) => !p.extra_fields?.hidden);
    if (activeTags.length > 0) {
      list = list.filter((p) => activeTags.every((filter) => {
        // Match against tags, status, or clients
        if (p.tags.includes(filter)) return true;
        if (p.status.toLowerCase() === filter.toLowerCase()) return true;
        const clients = (p.extra_fields?.clients as string[]) || [];
        if (clients.some((c) => c.toLowerCase() === filter.toLowerCase())) return true;
        return false;
      }));
    }

    const dir = sortDir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      switch (sortField) {
        case "updated": return dir * cmpDate(b.updated || b.date, a.updated || a.date);
        case "date": return dir * cmpDate(b.date, a.date);
        case "title": return dir * (a.title || "").localeCompare(b.title || "");
        case "status": return dir * (a.status || "").localeCompare(b.status || "");
        default: return 0;
      }
    });
  }, [projects, activeTags, showHidden, sortField, sortDir]);

  if (sorted.length === 0) {
    return <div className="empty-state">{activeTags.length > 0 ? "No projects match these filters." : "No projects yet."}</div>;
  }

  return (
    <div style={{ flex: 1, overflowY: "auto" }}>
      {sorted.map((p) => (
        <ProjectRow key={p.folder_name} project={p} />
      ))}
    </div>
  );
}
