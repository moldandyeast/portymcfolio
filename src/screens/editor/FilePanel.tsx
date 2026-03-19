import { useState, useEffect, useCallback } from "react";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { open } from "@tauri-apps/plugin-dialog";
import { FileCard } from "./FileCard";
import * as ipc from "../../ipc";
import type { FileEntry } from "../../types";

type Tab = "files" | "urls";

interface Props {
  vaultPath: string;
  projectName: string;
  featured: string[];
  urls: string[];
  featuredUrls: string[];
  urlLabels: Record<string, string>;
  onToggleFeatured: (filename: string) => void;
  onUrlsChange: (urls: string[]) => void;
  onFeaturedUrlsChange: (urls: string[]) => void;
  onUrlLabelsChange: (labels: Record<string, string>) => void;
  onInsertFile?: (filename: string) => void;
}

export function FilePanel({
  vaultPath, projectName, featured, urls, featuredUrls, urlLabels,
  onToggleFeatured, onUrlsChange, onFeaturedUrlsChange, onUrlLabelsChange, onInsertFile,
}: Props) {
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [dragging, setDragging] = useState(false);
  const [tab, setTab] = useState<Tab>("files");
  const [addingUrl, setAddingUrl] = useState(false);
  const [urlInput, setUrlInput] = useState("");

  const loadFiles = useCallback(async () => {
    try { setFiles(await ipc.getFileList(vaultPath, projectName)); }
    catch (err) { console.error("Failed to load files:", err); }
  }, [vaultPath, projectName]);

  useEffect(() => { loadFiles(); }, [loadFiles]);

  useEffect(() => {
    let unlisten: (() => void) | null = null;
    getCurrentWebviewWindow().onDragDropEvent(async (event) => {
      if (event.payload.type === "over") setDragging(true);
      else if (event.payload.type === "drop") {
        setDragging(false);
        if (event.payload.paths.length > 0) {
          try { await ipc.copyFilesToProject(vaultPath, projectName, event.payload.paths); await loadFiles(); }
          catch (err) { console.error("Failed to copy files:", err); }
        }
      } else if (event.payload.type === "leave") setDragging(false);
    }).then((fn) => { unlisten = fn; });
    return () => { unlisten?.(); };
  }, [vaultPath, projectName, loadFiles]);

  function handleAddUrl() {
    const url = urlInput.trim();
    if (!url) return;
    const fullUrl = url.startsWith("http") ? url : `https://${url}`;
    if (!urls.includes(fullUrl)) onUrlsChange([...urls, fullUrl]);
    setUrlInput(""); setAddingUrl(false);
  }

  function displayUrl(url: string): string {
    try { return new URL(url).hostname; } catch { return url; }
  }

  return (
    <div className="file-panel">
      <div style={{ display: "flex", borderBottom: "1px solid #2a2a2a", flexShrink: 0 }}>
        <button onClick={() => setTab("files")} style={tabStyle(tab === "files")}>
          Files ({files.length})
        </button>
        <button onClick={() => setTab("urls")} style={tabStyle(tab === "urls")}>
          URLs ({urls.length})
        </button>
      </div>

      {tab === "files" && (
        <>
          <div
            className={`dropzone ${dragging ? "active" : ""}`}
            onClick={async () => {
              try {
                const selected = await open({ multiple: true, directory: false });
                if (selected) {
                  const paths = Array.isArray(selected) ? selected : [selected];
                  if (paths.length > 0) {
                    await ipc.copyFilesToProject(vaultPath, projectName, paths);
                    await loadFiles();
                  }
                }
              } catch (err) { console.error("Failed to browse files:", err); }
            }}
            style={{ cursor: "pointer" }}
          >
            {dragging ? "Release to add" : "Drop or click to add files"}
          </div>
          <div className="grid">
            {files.map((file) => (
              <FileCard
                key={file.name}
                file={file}
                vaultPath={vaultPath}
                projectName={projectName}
                isFeatured={featured.includes(file.name)}
                onToggleFeatured={() => onToggleFeatured(file.name)}
                onDelete={() => ipc.deleteFile(vaultPath, projectName, file.name).then(loadFiles)}
                onInsert={onInsertFile ? () => onInsertFile(file.name) : undefined}
              />
            ))}
          </div>
        </>
      )}

      {tab === "urls" && (
        <div style={{ flex: 1, overflow: "auto", padding: 8 }}>
          <div style={{ marginBottom: 8 }}>
            {addingUrl ? (
              <input
                autoFocus
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") handleAddUrl(); if (e.key === "Escape") { setUrlInput(""); setAddingUrl(false); } }}
                onBlur={() => { if (!urlInput.trim()) setAddingUrl(false); }}
                placeholder="https://..."
                className="meta-input"
              />
            ) : (
              <button onClick={() => setAddingUrl(true)} className="dropzone" style={{ width: "100%", margin: 0, cursor: "pointer" }}>
                + Add URL
              </button>
            )}
          </div>
          {urls.map((url) => {
            const isFeat = featuredUrls.includes(url);
            const label = urlLabels[url] || "";
            return (
              <div key={url} style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 0", borderBottom: "1px solid var(--border)" }}>
                <button
                  onClick={() => isFeat ? onFeaturedUrlsChange(featuredUrls.filter(u => u !== url)) : onFeaturedUrlsChange([...featuredUrls, url])}
                  style={{ width: 16, height: 16, borderRadius: 3, border: "none", fontSize: 8, cursor: "pointer", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: isFeat ? "var(--accent)" : "var(--border-light)", color: isFeat ? "var(--bg)" : "var(--text-muted)" }}
                >★</button>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <input
                    className="meta-input"
                    value={label}
                    onChange={(e) => onUrlLabelsChange({ ...urlLabels, [url]: e.target.value })}
                    placeholder={displayUrl(url)}
                    style={{ padding: "2px 4px", fontSize: "0.769rem", border: "none", background: "transparent", color: label ? "var(--text)" : "var(--text-muted)", width: "100%" }}
                  />
                </div>
                <button onClick={() => { onUrlsChange(urls.filter(u => u !== url)); onFeaturedUrlsChange(featuredUrls.filter(u => u !== url)); const l = { ...urlLabels }; delete l[url]; onUrlLabelsChange(l); }} style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: "1rem", fontFamily: "inherit" }}>×</button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function tabStyle(active: boolean): React.CSSProperties {
  return {
    flex: 1, padding: "8px 0", fontSize: "0.846rem", fontFamily: "inherit",
    background: "none", border: "none", cursor: "pointer", textAlign: "center",
    color: active ? "var(--text)" : "var(--text-muted)",
    borderBottom: active ? "2px solid #4a9eff" : "2px solid transparent",
  };
}
