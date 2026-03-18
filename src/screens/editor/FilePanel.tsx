import { useState, useEffect, useCallback } from "react";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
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
    } catch (err) {
      console.error("Failed to load files:", err);
    }
  }, [vaultPath, projectName]);

  useEffect(() => { loadFiles(); }, [loadFiles]);

  useEffect(() => {
    let unlisten: (() => void) | null = null;
    getCurrentWebviewWindow().onDragDropEvent(async (event) => {
      if (event.payload.type === "over") setDragging(true);
      else if (event.payload.type === "drop") {
        setDragging(false);
        const paths = event.payload.paths;
        if (paths.length > 0) {
          try {
            await ipc.copyFilesToProject(vaultPath, projectName, paths);
            await loadFiles();
          } catch (err) { console.error("Failed to copy files:", err); }
        }
      } else if (event.payload.type === "leave") setDragging(false);
    }).then((fn) => { unlisten = fn; });
    return () => { unlisten?.(); };
  }, [vaultPath, projectName, loadFiles]);

  async function handleDelete(filename: string) {
    try {
      await ipc.deleteFile(vaultPath, projectName, filename);
      await loadFiles();
    } catch (err) { console.error("Failed to delete file:", err); }
  }

  function handleAddUrl() {
    const url = urlInput.trim();
    if (!url) return;
    const fullUrl = url.startsWith("http") ? url : `https://${url}`;
    if (!urls.includes(fullUrl)) {
      onUrlsChange([...urls, fullUrl]);
    }
    setUrlInput("");
    setAddingUrl(false);
  }

  function handleRemoveUrl(url: string) {
    onUrlsChange(urls.filter((u) => u !== url));
    onFeaturedUrlsChange(featuredUrls.filter((u) => u !== url));
  }

  function toggleFeaturedUrl(url: string) {
    if (featuredUrls.includes(url)) {
      onFeaturedUrlsChange(featuredUrls.filter((u) => u !== url));
    } else {
      onFeaturedUrlsChange([...featuredUrls, url]);
    }
  }

  function displayUrl(url: string): string {
    try {
      const u = new URL(url);
      return u.hostname + (u.pathname !== "/" ? u.pathname : "");
    } catch { return url; }
  }

  return (
    <div className="file-panel">
      {/* Tabs */}
      <div style={{ display: "flex", borderBottom: "1px solid #2a2a2a" }}>
        <button
          onClick={() => setTab("files")}
          style={{
            flex: 1, padding: "10px 0", fontSize: 12, fontFamily: "inherit",
            background: "none", border: "none", cursor: "pointer",
            color: tab === "files" ? "#eee" : "#666",
            borderBottom: tab === "files" ? "2px solid #4a9eff" : "2px solid transparent",
          }}
        >
          Files <span style={{ color: "#555", fontSize: 10 }}>({files.length})</span>
        </button>
        <button
          onClick={() => setTab("urls")}
          style={{
            flex: 1, padding: "10px 0", fontSize: 12, fontFamily: "inherit",
            background: "none", border: "none", cursor: "pointer",
            color: tab === "urls" ? "#eee" : "#666",
            borderBottom: tab === "urls" ? "2px solid #4a9eff" : "2px solid transparent",
          }}
        >
          URLs <span style={{ color: "#555", fontSize: 10 }}>({urls.length})</span>
        </button>
      </div>

      {tab === "files" && (
        <>
          <div className={`dropzone ${dragging ? "active" : ""}`}>
            {dragging ? "Release to add files" : "Drag files here"}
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
                onDelete={() => handleDelete(file.name)}
              />
            ))}
          </div>
        </>
      )}

      {tab === "urls" && (
        <div style={{ flex: 1, overflow: "auto", display: "flex", flexDirection: "column" }}>
          {/* Add URL */}
          <div style={{ padding: 8 }}>
            {addingUrl ? (
              <input
                autoFocus
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAddUrl();
                  if (e.key === "Escape") { setUrlInput(""); setAddingUrl(false); }
                }}
                onBlur={() => { if (!urlInput.trim()) setAddingUrl(false); }}
                placeholder="https://..."
                style={{
                  width: "100%", padding: "8px 10px", fontSize: 12,
                  background: "#1a1a1a", border: "1px solid #333", borderRadius: 6,
                  color: "#eee", fontFamily: "inherit", outline: "none",
                }}
              />
            ) : (
              <button
                onClick={() => setAddingUrl(true)}
                style={{
                  width: "100%", padding: "8px 10px", fontSize: 11,
                  background: "none", border: "1px dashed #3a3a3a", borderRadius: 6,
                  color: "#666", fontFamily: "inherit", cursor: "pointer",
                }}
              >
                + Add URL
              </button>
            )}
          </div>

          {/* URL list */}
          <div style={{ flex: 1, overflow: "auto" }}>
            {urls.map((url) => {
              const isFeatured = featuredUrls.includes(url);
              return (
                <div
                  key={url}
                  style={{
                    display: "flex", alignItems: "center", gap: 8,
                    padding: "8px 10px", borderBottom: "1px solid #222",
                    background: isFeatured ? "rgba(74,158,255,0.05)" : "transparent",
                  }}
                >
                  <button
                    onClick={() => toggleFeaturedUrl(url)}
                    style={{
                      width: 18, height: 18, borderRadius: 4, border: "none",
                      cursor: "pointer", fontSize: 10, flexShrink: 0,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      background: isFeatured ? "#4a9eff" : "#333",
                      color: isFeatured ? "#fff" : "#666",
                    }}
                  >
                    ★
                  </button>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 11, color: "#6fcf97", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {displayUrl(url)}
                    </div>
                  </div>
                  <button
                    onClick={() => handleRemoveUrl(url)}
                    style={{
                      background: "none", border: "none", color: "#555",
                      cursor: "pointer", fontSize: 14, fontFamily: "inherit",
                    }}
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
