import { useState, useEffect } from "react";
import * as ipc from "../../ipc";
import type { LinkMeta } from "../../types";

interface Props {
  url: string;
}

export function LinkCard({ url }: Props) {
  const [meta, setMeta] = useState<LinkMeta | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    ipc.fetchLinkMeta(url)
      .then(setMeta)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [url]);

  function handleClick() {
    window.open(url, "_blank");
  }

  if (loading) {
    return (
      <div className="border border-border rounded-lg overflow-hidden my-3 animate-pulse">
        <div className="h-12 bg-surface" />
      </div>
    );
  }

  return (
    <div
      onClick={handleClick}
      className="border border-border rounded-lg overflow-hidden my-3 cursor-pointer hover:border-text-muted transition-colors"
    >
      {meta?.image && (
        <div className="h-40 bg-surface overflow-hidden">
          <img src={meta.image} alt="" className="w-full h-full object-cover" />
        </div>
      )}
      <div className="px-4 py-3 bg-surface flex items-start gap-3">
        {meta?.favicon && (
          <img src={meta.favicon} alt="" className="w-4 h-4 mt-0.5 flex-shrink-0" />
        )}
        <div className="min-w-0">
          <div className="text-sm text-text truncate">{meta?.title || url}</div>
          {meta?.description && (
            <div className="text-xs text-text-muted mt-0.5 line-clamp-2">{meta.description}</div>
          )}
          <div className="text-[11px] text-accent mt-1 truncate font-mono">{url}</div>
        </div>
      </div>
    </div>
  );
}
