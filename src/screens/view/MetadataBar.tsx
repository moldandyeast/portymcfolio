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
    <>
      {/* Details */}
      <div className="backlinks">
        <h4>Details</h4>
        <div className="pills">
          <StatusBadge status={status} />
          {clients.map((c) => (
            <span key={c} className="pill" style={{ background: "var(--accent-bg)", color: "var(--accent)" }}>{c}</span>
          ))}
          {tags.map((tag) => (
            <span key={tag} className="pill">{tag}</span>
          ))}
          <span className="pill" style={{ background: "none", color: "var(--text-muted)" }}>
            {date ? formatDateDisplay(date) : "No date"}
            {updated && updated !== date && ` · updated ${formatDateDisplay(updated)}`}
          </span>
        </div>
      </div>

      {/* Links + URLs */}
      {(links.length > 0 || urls.length > 0) && (
        <div className="backlinks">
          <h4>Links</h4>
          <div className="pills">
            {links.map((link) => {
              const folderName = link.replace("../", "");
              const target = projects.find((p) => p.folder_name === folderName);
              return (
                <button
                  key={link}
                  className="pill"
                  onClick={() => target && openProject(folderName, "doc")}
                  style={!target ? { color: "var(--status-draft-fg)" } : undefined}
                >
                  → {target?.title || folderName}
                </button>
              );
            })}
            {urls.map((url) => (
              <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="pill"
                style={{ color: "var(--accent)", textDecoration: "none" }}>
                ↗ {displayUrl(url)}
              </a>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
