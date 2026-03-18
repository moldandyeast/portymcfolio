import { StatusBadge } from "../../components/StatusBadge";
import { TagPills } from "../../components/TagPills";
import { useAppStore } from "../../store";

interface Props {
  status: string;
  tags: string[];
  date: string | null;
  updated: string | null;
  links: string[];
  urls?: string[];
}

export function MetadataBar({ status, tags, date, updated, links, urls = [] }: Props) {
  const projects = useAppStore((s) => s.projects);
  const openProject = useAppStore((s) => s.openProject);

  function formatDate(d: string | null): string {
    if (!d) return "";
    try {
      return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    } catch { return d; }
  }

  function displayUrl(url: string): string {
    try {
      return new URL(url).hostname;
    } catch { return url; }
  }

  return (
    <div className="metadata-bar">
      <StatusBadge status={status} />
      <TagPills tags={tags} readOnly />
      <span style={{ fontSize: "0.846rem", color: "var(--text-muted)" }}>
        {formatDate(date)}
        {updated && updated !== date && ` → ${formatDate(updated)}`}
      </span>
      {links.map((link) => {
        const folderName = link.replace("../", "");
        const target = projects.find((p) => p.folder_name === folderName);
        return (
          <button
            key={link}
            onClick={() => target && openProject(folderName, "view")}
            className="link-pill"
            style={!target ? { background: "var(--status-neutral-bg)", color: "var(--status-draft-fg)" } : undefined}
          >
            {target?.title || folderName}
          </button>
        );
      })}
      {urls.map((url) => (
        <a
          key={url}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="link-pill"
          style={{ background: "var(--tag-green-bg)", color: "var(--tag-green-fg)", textDecoration: "none", fontSize: "0.846rem" }}
        >
          ↗ {displayUrl(url)}
        </a>
      ))}
    </div>
  );
}
