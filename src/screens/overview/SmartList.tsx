import { useMemo } from "react";
import { useAppStore } from "../../store";
import { ProjectRow } from "./ProjectRow";
import type { Project } from "../../types";

function byUpdated(a: Project, b: Project): number {
  const aD = a.updated || a.date || "";
  const bD = b.updated || b.date || "";
  return bD.localeCompare(aD);
}

function byTitle(a: Project, b: Project): number {
  return (a.title || "").localeCompare(b.title || "");
}

function byStatus(a: Project, b: Project): number {
  return (a.status || "").localeCompare(b.status || "");
}

export function SmartList() {
  const projects = useAppStore((s) => s.projects);
  const activeTags = useAppStore((s) => s.activeTags);
  const showHidden = useAppStore((s) => s.showHidden);
  const sortField = useAppStore((s) => s.sortField);

  const sorted = useMemo(() => {
    let list = showHidden ? projects : projects.filter((p) => !p.extra_fields?.hidden);
    if (activeTags.length > 0) {
      list = list.filter((p) => activeTags.every((t) => p.tags.includes(t)));
    }
    const sortFn = sortField === "title" ? byTitle : sortField === "status" ? byStatus : byUpdated;
    return [...list].sort(sortFn);
  }, [projects, activeTags, showHidden, sortField]);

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
