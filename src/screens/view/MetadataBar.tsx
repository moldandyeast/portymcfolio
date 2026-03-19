import { formatDateDisplay } from "../../components/DatePicker";
import { useAppStore } from "../../store";

interface Props {
  status: string;
  tags: string[];
  date: string | null;
  updated: string | null;
  urls?: string[];
  clients?: string[];
}

export function MetadataBar({ status, tags, date, updated, urls = [], clients = [] }: Props) {
  const goHome = useAppStore((s) => s.goHome);
  const toggleTag = useAppStore((s) => s.toggleTag);

  function handleFilterByTag(tag: string) {
    goHome();
    // Small delay so overview renders first, then add filter
    setTimeout(() => toggleTag(tag), 50);
  }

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
          <button className="pill" onClick={() => handleFilterByTag(status)}>{status}</button>
          {clients.map((c) => (
            <button key={c} className="pill" onClick={() => handleFilterByTag(c)} style={{ background: "var(--accent-bg)", color: "var(--accent)" }}>{c}</button>
          ))}
          {filteredTags.map((tag) => (
            <button key={tag} className="pill" onClick={() => handleFilterByTag(tag)}>{tag}</button>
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
