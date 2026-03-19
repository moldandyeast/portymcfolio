import { useMemo } from "react";
import { useAppStore } from "../../store";
import { ProjectRow } from "./ProjectRow";
import type { Project } from "../../types";

interface Section {
  title: string;
  projects: Project[];
}

function isRecent(p: Project): boolean {
  const updated = p.updated || p.date;
  if (!updated) return false;
  const d = updated.includes("/") ? updated.split("/")[1] : updated;
  const diff = Date.now() - new Date(d + "T00:00").getTime();
  return diff < 7 * 24 * 60 * 60 * 1000; // 7 days
}

function isActive(p: Project): boolean {
  const s = p.status.toLowerCase();
  return s === "in-progress" || s === "review";
}

function byUpdated(a: Project, b: Project): number {
  const aD = a.updated || a.date || "";
  const bD = b.updated || b.date || "";
  return bD.localeCompare(aD);
}

export function SmartList() {
  const projects = useAppStore((s) => s.projects);
  const activeTags = useAppStore((s) => s.activeTags);
  const showHidden = useAppStore((s) => s.showHidden);

  const filtered = useMemo(() => {
    let list = showHidden ? projects : projects.filter((p) => !p.extra_fields?.hidden);
    if (activeTags.length > 0) {
      list = list.filter((p) => activeTags.every((t) => p.tags.includes(t)));
    }
    return list;
  }, [projects, activeTags, showHidden]);

  // When filters are active, show a flat sorted list
  const hasFilters = activeTags.length > 0;

  const sections = useMemo((): Section[] => {
    if (hasFilters) {
      return [{ title: `${filtered.length} result${filtered.length !== 1 ? "s" : ""}`, projects: [...filtered].sort(byUpdated) }];
    }

    const recent: Project[] = [];
    const active: Project[] = [];
    const byClient = new Map<string, Project[]>();
    const rest: Project[] = [];
    const used = new Set<string>();

    // Recent
    filtered.forEach((p) => {
      if (isRecent(p)) { recent.push(p); used.add(p.folder_name); }
    });

    // Active (not already in recent)
    filtered.forEach((p) => {
      if (!used.has(p.folder_name) && isActive(p)) { active.push(p); used.add(p.folder_name); }
    });

    // By client (not already used)
    filtered.forEach((p) => {
      if (used.has(p.folder_name)) return;
      const clients = (p.extra_fields?.clients as string[]) || [];
      if (clients.length > 0) {
        clients.forEach((c) => {
          if (!byClient.has(c)) byClient.set(c, []);
          byClient.get(c)!.push(p);
        });
        used.add(p.folder_name);
      }
    });

    // Rest
    filtered.forEach((p) => {
      if (!used.has(p.folder_name)) rest.push(p);
    });

    const sections: Section[] = [];
    if (recent.length) sections.push({ title: "Recent", projects: recent.sort(byUpdated) });
    if (active.length) sections.push({ title: "In Progress", projects: active.sort(byUpdated) });
    byClient.forEach((ps, client) => {
      sections.push({ title: client, projects: ps.sort(byUpdated) });
    });
    if (rest.length) sections.push({ title: sections.length > 0 ? "Other" : "All Projects", projects: rest.sort(byUpdated) });

    return sections;
  }, [filtered, hasFilters]);

  if (filtered.length === 0) {
    return <div className="empty-state">{hasFilters ? "No projects match these filters." : "No projects yet."}</div>;
  }

  return (
    <div style={{ flex: 1, overflowY: "auto" }}>
      {sections.map((section) => (
        <div key={section.title}>
          <div className="section-header">{section.title}</div>
          {section.projects.map((p) => (
            <ProjectRow key={p.folder_name} project={p} />
          ))}
        </div>
      ))}
    </div>
  );
}
