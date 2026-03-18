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
    <div
      onClick={() => openProject(project.folder_name, "view")}
      className="flex items-center px-6 py-3.5 gap-4 cursor-pointer border-b border-[#1f1f1f] hover:bg-surface transition-colors"
    >
      {/* Thumbnail */}
      <div className="w-12 h-12 rounded-md flex-shrink-0 overflow-hidden bg-[#252525]">
        {thumbnail ? (
          <img src={thumbnail} alt="" loading="lazy" className="w-full h-full object-cover" />
        ) : (
          <div
            className="w-full h-full"
            style={{
              background: `linear-gradient(135deg, hsl(${hashCode(project.folder_name) % 360}, 60%, 55%), hsl(${(hashCode(project.folder_name) + 40) % 360}, 60%, 45%))`,
            }}
          />
        )}
      </div>

      {/* Title + description */}
      <div className="flex-1 min-w-0">
        <div className="text-sm text-[#eee] mb-0.5">{project.title}</div>
        <div className="text-xs text-[#666] truncate">{project.first_line}</div>
      </div>

      {/* Tags */}
      <div className="flex gap-1.5 flex-shrink-0">
        {project.tags.slice(0, 3).map((tag) => (
          <span key={tag} className="text-[10px] px-2 py-0.5 rounded-[10px] bg-[#2a2a2a] text-text-secondary">
            {tag}
          </span>
        ))}
      </div>

      {/* Status */}
      <StatusBadge status={project.status} />

      {/* Date */}
      <span className="text-[11px] text-text-muted flex-shrink-0 w-[70px] text-right">
        {formatDate(project.updated || project.date)}
      </span>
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
    const d = new Date(date);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch {
    return date;
  }
}
