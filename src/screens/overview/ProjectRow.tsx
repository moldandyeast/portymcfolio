import { memo } from "react";
import { StatusBadge } from "../../components/StatusBadge";
import { MediaImage, MediaVideo } from "../../components/Media";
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
            <MediaVideo src={thumbnail} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          ) : (
            <MediaImage src={thumbnail} alt={project.title} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          )
        ) : (
          <div style={{
            width: "100%", height: "100%",
            background: `linear-gradient(135deg, hsl(${hashCode(project.folder_name) % 360}, 50%, 40%), hsl(${(hashCode(project.folder_name) + 40) % 360}, 50%, 30%))`,
          }} />
        )}
      </div>

      {/* Name */}
      <div className="row-title">
        <div className="row-name">{project.title}</div>
      </div>

      {/* Client + Status + Date */}
      <div className="row-meta">
        {clients.length > 0 && (
          <span className="chip" style={{ background: "var(--bg-raised)", color: "var(--text-secondary)", fontSize: "0.692rem" }}>
            {clients[0]}{clients.length > 1 && ` +${clients.length - 1}`}
          </span>
        )}
        <StatusBadge status={project.status} />
        <span className="row-date">{formatDate(project.date)}</span>
      </div>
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
