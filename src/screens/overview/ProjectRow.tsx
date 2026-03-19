import { memo } from "react";
import { StatusBadge } from "../../components/StatusBadge";
import { useAppStore } from "../../store";
import { useFileUrl } from "../../hooks/useFileUrl";
import type { Project } from "../../types";

interface Props {
  project: Project;
}

const VIDEO_EXTS = new Set(["mp4", "mov", "webm"]);

export const ProjectRow = memo(function ProjectRow({ project }: Props) {
  const vaultPath = useAppStore((s) => s.vaultPath)!;
  const openProject = useAppStore((s) => s.openProject);
  const featuredName = project.featured[0] || null;
  const featuredExt = featuredName?.split(".").pop()?.toLowerCase() || "";
  const isVideo = VIDEO_EXTS.has(featuredExt);
  const thumbnail = useFileUrl(vaultPath, project.folder_name, featuredName);

  return (
    <div className="project-row" onClick={() => openProject(project.folder_name, "doc")}>
      <div className="thumb">
        {thumbnail ? (
          isVideo ? (
            <video src={thumbnail} muted preload="metadata" playsInline style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          ) : (
            <img src={thumbnail} alt="" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
          )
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
});

function hashCode(s: string): number {
  let hash = 0;
  for (let i = 0; i < s.length; i++) hash = s.charCodeAt(i) + ((hash << 5) - hash);
  return Math.abs(hash);
}

function formatDate(date: string | null): string {
  if (!date) return "";
  // Handle range format "start/end"
  if (date.includes("/")) {
    const [s] = date.split("/");
    return formatDate(s);
  }
  // Year only
  if (/^\d{4}$/.test(date)) return date;
  // Month only
  if (/^\d{4}-\d{2}$/.test(date)) {
    const [y, m] = date.split("-");
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${months[parseInt(m) - 1]} ${y.slice(2)}`;
  }
  try { return new Date(date + "T00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }); }
  catch { return date; }
}
