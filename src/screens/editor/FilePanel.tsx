import { useState, useEffect, useCallback } from "react";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { convertFileSrc } from "@tauri-apps/api/core";
import { FileIcon } from "../../components/FileIcon";
import * as ipc from "../../ipc";
import type { FileEntry } from "../../types";

type Tab = "files" | "urls";
const VIDEO_EXTS = new Set(["mp4", "mov", "webm"]);

interface Props {
  vaultPath: string;
  projectName: string;
  featured: string[];
  urls: string[];
  featuredUrls: string[];
  onToggleFeatured: (filename: string) => void;
  onUrlsChange: (urls: string[]) => void;
  onFeaturedUrlsChange: (urls: string[]) => void;
  onInsertFile?: (filename: string) => void;
}

export function FilePanel({
  vaultPath, projectName, featured, urls, featuredUrls,
  onToggleFeatured, onUrlsChange, onFeaturedUrlsChange, onInsertFile,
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
      {/* Tabs */}
      <div style={{ display: "flex", borderBottom: "1px solid #2a2a2a", flexShrink: 0 }}>
        <button onClick={() => setTab("files")} style={tabStyle(tab === "files")}>
          Files ({files.length})
        </button>
        <button onClick={() => setTab("urls")} style={tabStyle(tab === "urls")}>
          URLs ({urls.length})
        </button>
      </div>

      {/* Files tab */}
      {tab === "files" && (
        <>
          <div className={`dropzone ${dragging ? "active" : ""}`}>
            {dragging ? "Release to add" : "Drag files here"}
          </div>
          <div className="grid">
            {files.map((file) => {
              const isFeat = featured.includes(file.name);
              const src = convertFileSrc(`${vaultPath}/${projectName}/${file.name}`);
              const isVideo = VIDEO_EXTS.has(file.extension.toLowerCase());
              return (
                <div
                  key={file.name}
                  className={`file-card ${isFeat ? "featured" : ""}`}
                  onContextMenu={(e) => { e.preventDefault(); if (window.confirm(`Delete ${file.name}?`)) ipc.deleteFile(vaultPath, projectName, file.name).then(loadFiles); }}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData("text/plain", `![${file.name}](${file.name})`);
                    e.dataTransfer.setData("application/x-designvault-file", file.name);
                  }}
                >
                  <div className="preview">
                    {file.is_image ? (
                      <img src={src} alt={file.name} loading="lazy" draggable={false} />
                    ) : isVideo ? (
                      <video src={src} style={{ width: "100%", height: "100%", objectFit: "cover" }} muted />
                    ) : (
                      <FileIcon extension={file.extension} />
                    )}
                  </div>
                  <div className="name">{file.name}</div>
                  {/* Insert into doc */}
                  {onInsertFile && (
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        console.log("Insert button clicked for:", file.name);
                        onInsertFile(file.name);
                      }}
                      title="Insert into document"
                      style={{
                        position: "absolute", top: 2, left: 2, width: 20, height: 20,
                        borderRadius: 4, border: "none", fontSize: 11, cursor: "pointer",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        background: "#4a9eff", color: "#fff", zIndex: 10,
                        pointerEvents: "auto",
                      }}
                    >
                      +
                    </button>
                  )}
                  <button
                    className={`star ${isFeat ? "on" : "off"}`}
                    onClick={(e) => { e.stopPropagation(); onToggleFeatured(file.name); }}
                  >
                    ★
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* URLs tab */}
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
            return (
              <div key={url} style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 0", borderBottom: "1px solid #222" }}>
                <button
                  onClick={() => isFeat ? onFeaturedUrlsChange(featuredUrls.filter(u => u !== url)) : onFeaturedUrlsChange([...featuredUrls, url])}
                  style={{ width: 16, height: 16, borderRadius: 3, border: "none", fontSize: 8, cursor: "pointer", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: isFeat ? "#4a9eff" : "#333", color: isFeat ? "#fff" : "#666" }}
                >★</button>
                <span style={{ flex: 1, fontSize: 11, color: "#6fcf97", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {displayUrl(url)}
                </span>
                <button onClick={() => { onUrlsChange(urls.filter(u => u !== url)); onFeaturedUrlsChange(featuredUrls.filter(u => u !== url)); }} style={{ background: "none", border: "none", color: "#555", cursor: "pointer", fontSize: 13, fontFamily: "inherit" }}>×</button>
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
    flex: 1, padding: "8px 0", fontSize: 11, fontFamily: "inherit",
    background: "none", border: "none", cursor: "pointer", textAlign: "center",
    color: active ? "#eee" : "#666",
    borderBottom: active ? "2px solid #4a9eff" : "2px solid transparent",
  };
}
