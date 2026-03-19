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
  function handleFilter(filter: string) {
    // Set this as the only active filter and go to overview
    const store = useAppStore.getState();
    // Clear existing filters first, then add this one
    store.activeTags.forEach((t) => store.toggleTag(t));
    store.toggleTag(filter);
    store.goHome();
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
          <button className="pill" onClick={() => handleFilter(status)}>{status}</button>
          {clients.map((c) => (
            <button key={c} className="pill" onClick={() => handleFilter(c)} style={{ background: "var(--accent-bg)", color: "var(--accent)" }}>{c}</button>
          ))}
          {filteredTags.map((tag) => (
            <button key={tag} className="pill" onClick={() => handleFilter(tag)}>{tag}</button>
          ))}
        </div>
      </div>

      {/* Date — last section, subtle footer */}
      {(date || updated) && (
        <div style={{ marginTop: 48px, paddingTop: 20px, borderTop: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: "0.769rem", color: "var(--text-muted)" }}>
            Created {date ? formatDateDisplay(date) : "—"}
          </span>
          {updated && (
            <span style={{ fontSize: "0.769rem", color: "var(--text-muted)" }}>
              Last edited {formatDateDisplay(updated)}
            </span>
          )}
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
