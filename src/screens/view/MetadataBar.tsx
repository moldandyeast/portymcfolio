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

      {/* Date */}
      {(date || updated) && (
        <div className="backlinks">
          <h4>Date</h4>
          <div className="pills">
            {date && <button className="pill" onClick={() => {
              // Extract year or year-month for search
              const searchTerm = date.length >= 7 ? date.slice(0, 7) : date;
              useAppStore.getState().setSearchQuery(searchTerm);
              useAppStore.getState().setSearchOpen(true);
            }}>{formatDateDisplay(date)}</button>}
            {updated && updated !== date && <button className="pill" onClick={() => {
              const searchTerm = updated.length >= 7 ? updated.slice(0, 7) : updated;
              useAppStore.getState().setSearchQuery(searchTerm);
              useAppStore.getState().setSearchOpen(true);
            }} style={{ color: "var(--text-muted)" }}>Updated {formatDateDisplay(updated)}</button>}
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
