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

  // Filter tags to exclude clients (they're shown separately)
  const clientSet = new Set(clients);
  const filteredTags = tags.filter((t) => !clientSet.has(t));

  // Only show URLs in Links section (project links are already in Linked From)
  const hasLinks = urls.length > 0;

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
          {filteredTags.map((tag) => (
            <span key={tag} className="pill">{tag}</span>
          ))}
          <span className="pill" style={{ background: "none", color: "var(--text-muted)" }}>
            {date ? formatDateDisplay(date) : "No date"}
            {updated && updated !== date && ` · updated ${formatDateDisplay(updated)}`}
          </span>
        </div>
      </div>

      {/* URLs */}
      {hasLinks && (
        <div className="backlinks">
          <h4>Links</h4>
          <div className="pills">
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
