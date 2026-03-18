import { convertFileSrc } from "@tauri-apps/api/core";
import { StatusBadge } from "../../components/StatusBadge";
import { useAppStore } from "../../store";
import type { Project } from "../../types";

interface Props {
  project: Project;
}

export function ProjectRow({ project }: Props) {
  const vaultPath = useAppStore((s) => s.vaultPath)!;
  const openProject = useAppStore((s) => s.openProject);

  const thumbnail = project.featured[0]
    ? convertFileSrc(`${vaultPath}/${project.folder_name}/${project.featured[0]}`)
    : null;

  return (
    <div className="project-row" onClick={() => openProject(project.folder_name, "view")}>
      <div className="thumb">
        {thumbnail ? (
          <img src={thumbnail} alt="" loading="lazy" />
        ) : (
          <div
            style={{
              width: "100%", height: "100%",
              background: `linear-gradient(135deg, hsl(${hashCode(project.folder_name) % 360}, 50%, 40%), hsl(${(hashCode(project.folder_name) + 40) % 360}, 50%, 30%))`,
            }}
          />
        )}
      </div>
      <div className="info">
        <div className="name">{project.title}</div>
        <div className="desc">{project.first_line}</div>
      </div>
      <div className="tags">
        {project.tags.slice(0, 3).map((tag) => (
          <span key={tag}>{tag}</span>
        ))}
      </div>
      <StatusBadge status={project.status} />
      <span className="date">{formatDate(project.updated || project.date)}</span>
    </div>
  );
}

function hashCode(s: string): number {
  let hash = 0;
  for (let i = 0; i < s.length; i++) hash = s.charCodeAt(i) + ((hash << 5) - hash);
  return Math.abs(hash);
}

function formatDate(date: string | null): string {
  if (!date) return "";
  try {
    return new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch { return date; }
}
