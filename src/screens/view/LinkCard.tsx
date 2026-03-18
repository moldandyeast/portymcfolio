import { useState, useEffect, memo } from "react";
import * as ipc from "../../ipc";
import type { LinkMeta } from "../../types";

const metaCache = new Map<string, LinkMeta>();

interface Props {
  url: string;
}

export const LinkCard = memo(function LinkCard({ url }: Props) {
  const [meta, setMeta] = useState<LinkMeta | null>(metaCache.get(url) || null);
  const [loading, setLoading] = useState(!metaCache.has(url));
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (metaCache.has(url)) { setMeta(metaCache.get(url)!); setLoading(false); return; }
    ipc.fetchLinkMeta(url)
      .then((m) => { metaCache.set(url, m); setMeta(m); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [url]);

  if (loading) {
    return (
      <div className="link-card" style={{ padding: 14, color: "var(--text-muted)", fontSize: "0.923rem" }}>
        Loading {url}...
      </div>
    );
  }

  return (
    <div className="link-card" style={{ cursor: "default" }}>
      {/* Web preview iframe */}
      {expanded && (
        <div style={{ position: "relative", background: "var(--bg)" }}>
          <iframe
            src={url}
            title={meta?.title || url}
            style={{
              width: "100%",
              height: 400,
              border: "none",
              background: "var(--bg-surface)",
            }}
            sandbox="allow-scripts allow-same-origin allow-popups"
          />
          <button
            onClick={() => setExpanded(false)}
            style={{
              position: "absolute", top: 8, right: 8,
              background: "rgba(0,0,0,0.7)", color: "var(--text)",
              border: "none", borderRadius: 4, padding: "4px 10px",
              fontSize: "0.846rem", cursor: "pointer", fontFamily: "inherit",
            }}
          >
            Collapse
          </button>
        </div>
      )}

      {/* OG image (when not expanded) */}
      {!expanded && meta?.image && (
        <div className="image" style={{ height: 140 }}>
          <img src={meta.image} alt="" />
        </div>
      )}

      {/* Card body */}
      <div className="body" style={{ display: "flex", alignItems: "center", gap: 10 }}>
        {meta?.favicon && (
          <img src={meta.favicon} alt="" style={{ width: 16, height: 16, flexShrink: 0 }} />
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="title">{meta?.title || url}</div>
          {!expanded && meta?.description && (
            <div className="description">{meta.description}</div>
          )}
          <div className="url">{url}</div>
        </div>
        <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
          {!expanded && (
            <button
              onClick={() => setExpanded(true)}
              style={{
                background: "var(--border-light)", color: "var(--text-secondary)", border: "none",
                borderRadius: 4, padding: "4px 10px", fontSize: "0.769rem",
                cursor: "pointer", fontFamily: "inherit",
              }}
            >
              Preview
            </button>
          )}
          <button
            onClick={() => window.open(url, "_blank")}
            style={{
              background: "var(--border-light)", color: "var(--text-secondary)", border: "none",
              borderRadius: 4, padding: "4px 10px", fontSize: "0.769rem",
              cursor: "pointer", fontFamily: "inherit",
            }}
          >
            Open ↗
          </button>
        </div>
      </div>
    </div>
  );
});
