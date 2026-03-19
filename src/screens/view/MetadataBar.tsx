import { StatusBadge } from "../../components/StatusBadge";
import { formatDateDisplay } from "../../components/DatePicker";
import { useAppStore } from "../../store";

interface Props {
  status: string;
  tags: string[];
  date: string | null;
  updated: string | null;
  links: string[];
  urls?: string[];
  clients?: string[];
}

export function MetadataBar({ status, tags, date, updated, links, urls = [], clients = [] }: Props) {
  const projects = useAppStore((s) => s.projects);
  const openProject = useAppStore((s) => s.openProject);

  function displayUrl(url: string): string {
    try { return new URL(url).hostname; } catch { return url; }
  }

  return (
    <div className="metadata-bar">
      {/* Top row: status, tags, date */}
      <div className="metadata-row">
        <StatusBadge status={status} />
        {tags.map((tag) => (
          <span key={tag} className="chip" style={{ background: "var(--bg-raised)", color: "var(--text-secondary)" }}>{tag}</span>
        ))}
        {clients.length > 0 && clients.map((c) => (
          <span key={c} className="chip" style={{ background: "var(--accent-bg)", color: "var(--accent)" }}>{c}</span>
        ))}
        <span className="metadata-date">
          {date ? formatDateDisplay(date) : ""}
          {updated && updated !== date && ` · updated ${formatDateDisplay(updated)}`}
        </span>
      </div>

      {/* Bottom row: linked projects + URLs */}
      {(links.length > 0 || urls.length > 0) && (
        <div className="metadata-row">
          {links.map((link) => {
            const folderName = link.replace("../", "");
            const target = projects.find((p) => p.folder_name === folderName);
            return (
              <button
                key={link}
                onClick={() => target && openProject(folderName, "doc")}
                className="chip"
                style={target
                  ? { background: "var(--link-pill-bg)", color: "var(--link-pill-fg)", cursor: "pointer", border: "none", fontFamily: "inherit" }
                  : { background: "var(--status-neutral-bg)", color: "var(--status-draft-fg)", cursor: "default", border: "none", fontFamily: "inherit" }
                }
              >
                → {target?.title || folderName}
              </button>
            );
          })}
          {urls.map((url) => (
            <a
              key={url}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="chip"
              style={{ background: "var(--bg-raised)", color: "var(--accent)", textDecoration: "none" }}
            >
              ↗ {displayUrl(url)}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
