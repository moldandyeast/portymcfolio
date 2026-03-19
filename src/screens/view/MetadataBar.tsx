import { StatusBadge } from "../../components/StatusBadge";
import { formatDateDisplay } from "../../components/DatePicker";

interface Props {
  status: string;
  tags: string[];
  date: string | null;
  updated: string | null;
  urls?: string[];
  clients?: string[];
}

export function MetadataBar({ status, tags, date, updated, urls = [], clients = [] }: Props) {
  function displayUrl(url: string): string {
    try { return new URL(url).hostname; } catch { return url; }
  }

  const clientSet = new Set(clients);
  const filteredTags = tags.filter((t) => !clientSet.has(t));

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
        </div>
      </div>

      {/* Date */}
      {(date || updated) && (
        <div className="backlinks">
          <h4>Date</h4>
          <div className="pills">
            {date && <span className="pill">{formatDateDisplay(date)}</span>}
            {updated && updated !== date && <span className="pill" style={{ color: "var(--text-muted)" }}>Updated {formatDateDisplay(updated)}</span>}
          </div>
        </div>
      )}

      {/* URLs */}
      {urls.length > 0 && (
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
