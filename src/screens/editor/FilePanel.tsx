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
}

export function FilePanel({
  vaultPath, projectName, featured, urls, featuredUrls,
  onToggleFeatured, onUrlsChange, onFeaturedUrlsChange,
}: Props) {
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [dragging, setDragging] = useState(false);
  const [tab, setTab] = useState<Tab>("files");
  const [addingUrl, setAddingUrl] = useState(false);
  const [urlInput, setUrlInput] = useState("");

  const loadFiles = useCallback(async () => {
    try {
      const list = await ipc.getFileList(vaultPath, projectName);
      setFiles(list);
    } catch (err) { console.error("Failed to load files:", err); }
  }, [vaultPath, projectName]);

  useEffect(() => { loadFiles(); }, [loadFiles]);

  useEffect(() => {
    let unlisten: (() => void) | null = null;
    getCurrentWebviewWindow().onDragDropEvent(async (event) => {
      if (event.payload.type === "over") setDragging(true);
      else if (event.payload.type === "drop") {
        setDragging(false);
        if (event.payload.paths.length > 0) {
          try {
            await ipc.copyFilesToProject(vaultPath, projectName, event.payload.paths);
            await loadFiles();
          } catch (err) { console.error("Failed to copy files:", err); }
        }
      } else if (event.payload.type === "leave") setDragging(false);
    }).then((fn) => { unlisten = fn; });
    return () => { unlisten?.(); };
  }, [vaultPath, projectName, loadFiles]);

  async function handleDeleteFile(filename: string) {
    try {
      await ipc.deleteFile(vaultPath, projectName, filename);
      await loadFiles();
    } catch (err) { console.error("Failed to delete file:", err); }
  }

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
    <div style={{ display: "flex", flexDirection: "column", maxHeight: 220 }}>
      {/* Tab row */}
      <div style={{ display: "flex", background: "#1c1c1c", borderBottom: "1px solid #2a2a2a", flexShrink: 0 }}>
        <button onClick={() => setTab("files")} style={tabStyle(tab === "files")}>
          Files ({files.length})
        </button>
        <button onClick={() => setTab("urls")} style={tabStyle(tab === "urls")}>
          URLs ({urls.length})
        </button>
        {dragging && (
          <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: "#4a9eff", fontSize: 11 }}>
            Release to add files
          </div>
        )}
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflow: "auto", background: "#1c1c1c" }}>
        {tab === "files" && (
          <div style={{ display: "flex", gap: 6, padding: 8, flexWrap: "wrap", alignContent: "start" }}>
            {files.length === 0 && !dragging && (
              <div style={{ width: "100%", padding: 16, textAlign: "center", color: "#555", fontSize: 11 }}>
                Drag files here from Finder
              </div>
            )}
            {files.map((file) => {
              const isFeat = featured.includes(file.name);
              const src = convertFileSrc(`${vaultPath}/${projectName}/${file.name}`);
              const ext = file.extension.toLowerCase();
              const isVideo = VIDEO_EXTS.has(ext);
              return (
                <div
                  key={file.name}
                  style={{
                    width: 80, flexShrink: 0, borderRadius: 6, overflow: "hidden",
                    background: "#252525", position: "relative",
                    boxShadow: isFeat ? "0 0 0 2px #4a9eff" : "none",
                  }}
                  onContextMenu={(e) => { e.preventDefault(); if (window.confirm(`Delete ${file.name}?`)) handleDeleteFile(file.name); }}
                >
                  <div style={{ height: 54, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    {file.is_image ? (
                      <img src={src} alt={file.name} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} draggable />
                    ) : isVideo ? (
                      <video src={src} style={{ width: "100%", height: "100%", objectFit: "cover" }} muted />
                    ) : (
                      <FileIcon extension={file.extension} />
                    )}
                  </div>
                  <div style={{ padding: "2px 4px", fontSize: 9, color: "#999", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {file.name}
                  </div>
                  <button
                    onClick={() => onToggleFeatured(file.name)}
                    style={{
                      position: "absolute", top: 2, right: 2, width: 16, height: 16,
                      borderRadius: 3, border: "none", fontSize: 8, cursor: "pointer",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      background: isFeat ? "#4a9eff" : "rgba(40,40,40,0.8)",
                      color: isFeat ? "#fff" : "#666",
                    }}
                  >
                    ★
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {tab === "urls" && (
          <div style={{ padding: 8 }}>
            <div style={{ marginBottom: 8 }}>
              {addingUrl ? (
                <input
                  autoFocus
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") handleAddUrl(); if (e.key === "Escape") { setUrlInput(""); setAddingUrl(false); } }}
                  onBlur={() => { if (!urlInput.trim()) setAddingUrl(false); }}
                  placeholder="https://..."
                  style={{ width: "100%", padding: "6px 8px", fontSize: 12, background: "#1a1a1a", border: "1px solid #333", borderRadius: 4, color: "#eee", fontFamily: "inherit", outline: "none" }}
                />
              ) : (
                <button onClick={() => setAddingUrl(true)} style={{ width: "100%", padding: "6px 8px", fontSize: 11, background: "none", border: "1px dashed #3a3a3a", borderRadius: 4, color: "#666", fontFamily: "inherit", cursor: "pointer" }}>
                  + Add URL
                </button>
              )}
            </div>
            {urls.map((url) => {
              const isFeat = featuredUrls.includes(url);
              return (
                <div key={url} style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 0", borderBottom: "1px solid #222" }}>
                  <button
                    onClick={() => {
                      if (isFeat) onFeaturedUrlsChange(featuredUrls.filter((u) => u !== url));
                      else onFeaturedUrlsChange([...featuredUrls, url]);
                    }}
                    style={{ width: 16, height: 16, borderRadius: 3, border: "none", fontSize: 8, cursor: "pointer", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: isFeat ? "#4a9eff" : "#333", color: isFeat ? "#fff" : "#666" }}
                  >
                    ★
                  </button>
                  <span style={{ flex: 1, fontSize: 11, color: "#6fcf97", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {displayUrl(url)}
                  </span>
                  <button onClick={() => { onUrlsChange(urls.filter((u) => u !== url)); onFeaturedUrlsChange(featuredUrls.filter((u) => u !== url)); }} style={{ background: "none", border: "none", color: "#555", cursor: "pointer", fontSize: 13, fontFamily: "inherit" }}>×</button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function tabStyle(active: boolean): React.CSSProperties {
  return {
    padding: "8px 16px", fontSize: 11, fontFamily: "inherit",
    background: "none", border: "none", cursor: "pointer",
    color: active ? "#eee" : "#666",
    borderBottom: active ? "2px solid #4a9eff" : "2px solid transparent",
  };
}
