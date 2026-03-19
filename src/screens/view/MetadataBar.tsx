import { formatDateDisplay } from "../../components/DatePicker";
import { useAppStore } from "../../store";


// Split into three exported components so ProjectScreen can order them with BacklinksSection in between

export function MetadataLinks({ urls = [] }: { urls?: string[] }) {
  function displayUrl(url: string): string {
    try { return new URL(url).hostname; } catch { return url; }
  }

  if (urls.length === 0) return null;
  return (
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
  );
}

export function MetadataDetails({ status, tags, clients = [] }: { status: string; tags: string[]; clients?: string[] }) {
  function handleFilter(filter: string) {
    const store = useAppStore.getState();
    store.activeTags.forEach((t) => store.toggleTag(t));
    store.toggleTag(filter);
    store.goHome();
  }

  const clientSet = new Set(clients);
  const filteredTags = tags.filter((t) => !clientSet.has(t));

  return (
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
  );
}

export function MetadataDates({ date, updated }: { date: string | null; updated: string | null }) {
  if (!date && !updated) return null;
  return (
    <div style={{ marginTop: 48, paddingTop: 20, borderTop: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <span style={{ fontSize: "0.769rem", color: "var(--text-muted)" }}>
        Created {date ? formatDateDisplay(date) : "—"}
      </span>
      {updated && (
        <span style={{ fontSize: "0.769rem", color: "var(--text-muted)" }}>
          Last edited {formatDateDisplay(updated)}
        </span>
      )}
    </div>
  );
}
