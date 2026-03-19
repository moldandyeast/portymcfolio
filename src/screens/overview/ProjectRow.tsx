import { memo } from "react";
import { StatusBadge } from "../../components/StatusBadge";
import { useAppStore } from "../../store";
import { useFileUrl } from "../../hooks/useFileUrl";
import type { Project } from "../../types";

const VIDEO_EXTS = new Set(["mp4", "mov", "webm"]);

interface Props {
  project: Project;
}

export const ProjectRow = memo(function ProjectRow({ project }: Props) {
  const vaultPath = useAppStore((s) => s.vaultPath)!;
  const openProject = useAppStore((s) => s.openProject);
  const featuredName = project.featured[0] || null;
  const featuredExt = featuredName?.split(".").pop()?.toLowerCase() || "";
  const isVideo = VIDEO_EXTS.has(featuredExt);
  const thumbnail = useFileUrl(vaultPath, project.folder_name, featuredName);
  const clients = (project.extra_fields?.clients as string[]) || [];

  return (
    <div className="project-row" onClick={() => openProject(project.folder_name, "doc")}>
      {/* Thumbnail */}
      <div className="thumb">
        {thumbnail ? (
          isVideo ? (
            <video src={thumbnail} muted preload="metadata" playsInline style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          ) : (
            <img src={thumbnail} alt="" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
          )
        ) : (
          <div style={{
            width: "100%", height: "100%",
            background: `linear-gradient(135deg, hsl(${hashCode(project.folder_name) % 360}, 50%, 40%), hsl(${(hashCode(project.folder_name) + 40) % 360}, 50%, 30%))`,
          }} />
        )}
      </div>

      {/* Title + folder name */}
      <div className="row-title">
        <div className="row-name">{project.title}</div>
        <div className="row-folder">{project.folder_name}</div>
      </div>

      {/* Client */}
      <div className="row-client">
        {clients.length > 0 ? clients.join(", ") : "—"}
      </div>

      {/* Status */}
      <div className="row-status">
        <StatusBadge status={project.status} />
      </div>

      {/* Date */}
      <div className="row-date">{formatDate(project.date)}</div>
    </div>
  );
});

function hashCode(s: string): number {
  let hash = 0;
  for (let i = 0; i < s.length; i++) hash = s.charCodeAt(i) + ((hash << 5) - hash);
  return Math.abs(hash);
}

function formatDate(date: string | null): string {
  if (!date) return "";
  if (date.includes("/")) { const [s] = date.split("/"); return formatDate(s); }
  if (/^\d{4}$/.test(date)) return date;
  if (/^\d{4}-\d{2}$/.test(date)) {
    const [y, m] = date.split("-");
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${months[parseInt(m) - 1]} ${y.slice(2)}`;
  }
  try { return new Date(date + "T00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }); }
  catch { return date; }
}
