import { useState, useEffect, useCallback } from "react";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { open } from "@tauri-apps/plugin-dialog";
import { MediaImage, MediaVideo } from "../../components/Media";
import { FileIcon } from "../../components/FileIcon";
import { useFileUrl } from "../../hooks/useFileUrl";
import * as ipc from "../../ipc";
import type { FileEntry } from "../../types";

const VIDEO_EXTS = new Set(["mp4", "mov", "webm"]);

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
    <div className="canvas-drawer" style={{ position: "relative", boxShadow: "none", borderLeft: "1px solid var(--border)" }}>
      {/* Tabs */}
      <div className="canvas-drawer-header">
        <div style={{ display: "flex", gap: 12 }}>
          <button onClick={() => setTab("files")}
            style={{ background: "none", border: "none", fontFamily: "inherit", fontSize: "0.846rem", cursor: "pointer", color: tab === "files" ? "var(--text)" : "var(--text-muted)", fontWeight: tab === "files" ? 500 : 400 }}>
            Files ({files.length})
          </button>
          <button onClick={() => setTab("urls")}
            style={{ background: "none", border: "none", fontFamily: "inherit", fontSize: "0.846rem", cursor: "pointer", color: tab === "urls" ? "var(--text)" : "var(--text-muted)", fontWeight: tab === "urls" ? 500 : 400 }}>
            URLs ({urls.length})
          </button>
        </div>
      </div>

      {/* Files tab */}
      {tab === "files" && (
        <div className="canvas-drawer-list">
          {/* Drop/browse zone */}
          <div
            className={`dropzone ${dragging ? "active" : ""}`}
            onClick={async () => {
              try {
                const selected = await open({ multiple: true, directory: false });
                if (selected) {
                  const paths = Array.isArray(selected) ? selected : [selected];
                  if (paths.length > 0) { await ipc.copyFilesToProject(vaultPath, projectName, paths); await loadFiles(); }
                }
              } catch (err) { console.error("Failed to browse:", err); }
            }}
            style={{ cursor: "pointer", margin: 6, marginBottom: 4 }}
          >
            {dragging ? "Release to add" : "Drop or click to add"}
          </div>

          {files.map((file) => {
            const isFeat = featured.includes(file.name);
            const isVideo = VIDEO_EXTS.has(file.extension.toLowerCase());
            const isMedia = file.is_image || isVideo;
            return (
              <FileItem
                key={file.name}
                file={file}
                vaultPath={vaultPath}
                projectName={projectName}
                isMedia={isMedia}
                isVideo={isVideo}
                isFeatured={isFeat}
                onToggleFeatured={() => onToggleFeatured(file.name)}
                onInsert={onInsertFile ? () => onInsertFile(file.name) : undefined}
                onDelete={() => ipc.deleteFile(vaultPath, projectName, file.name).then(loadFiles)}
              />
            );
          })}
        </div>
      )}

      {/* URLs tab */}
      {tab === "urls" && (
        <div className="canvas-drawer-list" style={{ padding: 6 }}>
          <div style={{ marginBottom: 6 }}>
            {addingUrl ? (
              <input autoFocus value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") handleAddUrl(); if (e.key === "Escape") { setUrlInput(""); setAddingUrl(false); } }}
                onBlur={() => { if (!urlInput.trim()) setAddingUrl(false); }}
                placeholder="https://..." className="meta-input" />
            ) : (
              <div className="dropzone" onClick={() => setAddingUrl(true)} style={{ cursor: "pointer", margin: 0 }}>+ Add URL</div>
            )}
          </div>
          {urls.map((url) => {
            const isFeat = featuredUrls.includes(url);
            const label = urlLabels[url] || "";
            return (
              <div key={url} className="canvas-drawer-item">
                <button onClick={() => isFeat ? onFeaturedUrlsChange(featuredUrls.filter(u => u !== url)) : onFeaturedUrlsChange([...featuredUrls, url])}
                  style={{ width: 16, height: 16, borderRadius: 3, border: "none", fontSize: 8, cursor: "pointer", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: isFeat ? "var(--accent)" : "var(--border-light)", color: isFeat ? "var(--bg)" : "var(--text-muted)" }}>★</button>
                <div className="canvas-drawer-info" style={{ flex: 1 }}>
                  <input className="meta-input" value={label}
                    onChange={(e) => onUrlLabelsChange({ ...urlLabels, [url]: e.target.value })}
                    placeholder={displayUrl(url)}
                    style={{ padding: "1px 4px", fontSize: "0.769rem", border: "none", background: "transparent", color: label ? "var(--text)" : "var(--text-muted)", width: "100%" }} />
                </div>
                <button onClick={() => { onUrlsChange(urls.filter(u => u !== url)); onFeaturedUrlsChange(featuredUrls.filter(u => u !== url)); const l = { ...urlLabels }; delete l[url]; onUrlLabelsChange(l); }}
                  style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: "0.923rem" }}>×</button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Individual file item — matches canvas drawer style
function FileItem({ file, vaultPath, projectName, isMedia, isVideo, isFeatured, onToggleFeatured, onInsert, onDelete }: {
  file: FileEntry; vaultPath: string; projectName: string;
  isMedia: boolean; isVideo: boolean; isFeatured: boolean;
  onToggleFeatured: () => void; onInsert?: () => void; onDelete: () => void;
}) {
  const url = useFileUrl(vaultPath, projectName, isMedia ? file.name : null);

  return (
    <div className="canvas-drawer-item" onContextMenu={(e) => { e.preventDefault(); if (window.confirm(`Delete ${file.name}?`)) onDelete(); }}>
      {/* Star */}
      <button onClick={onToggleFeatured}
        style={{ width: 16, height: 16, borderRadius: 3, border: "none", fontSize: 8, cursor: "pointer", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: isFeatured ? "var(--accent)" : "var(--border-light)", color: isFeatured ? "var(--bg)" : "var(--text-muted)" }}>★</button>

      {/* Thumbnail */}
      <div className="canvas-drawer-thumb">
        {file.is_image && url ? (
          <MediaImage src={url} alt={file.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : isVideo && url ? (
          <MediaVideo src={url} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <FileIcon extension={file.extension} size={16} />
        )}
      </div>

      {/* Name */}
      <span className="canvas-drawer-name" style={{ flex: 1 }}>{file.name}</span>

      {/* Insert button */}
      {onInsert && (
        <button onClick={onInsert} title="Insert into doc"
          style={{ background: "none", border: "none", color: "var(--accent)", cursor: "pointer", fontSize: "0.846rem", flexShrink: 0, padding: "2px 4px" }}>+</button>
      )}
    </div>
  );
}
