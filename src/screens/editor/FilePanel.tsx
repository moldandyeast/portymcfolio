import { useState, useEffect, useCallback } from "react";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { FileCard } from "./FileCard";
import * as ipc from "../../ipc";
import type { FileEntry } from "../../types";

interface Props {
  vaultPath: string;
  projectName: string;
  featured: string[];
  onToggleFeatured: (filename: string) => void;
}

export function FilePanel({ vaultPath, projectName, featured, onToggleFeatured }: Props) {
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [dragging, setDragging] = useState(false);

  const loadFiles = useCallback(async () => {
    try {
      const list = await ipc.getFileList(vaultPath, projectName);
      setFiles(list);
    } catch (err) {
      console.error("Failed to load files:", err);
    }
  }, [vaultPath, projectName]);

  useEffect(() => { loadFiles(); }, [loadFiles]);

  // Listen for Tauri native file drop events
  useEffect(() => {
    let unlisten: (() => void) | null = null;

    getCurrentWebviewWindow().onDragDropEvent(async (event) => {
      if (event.payload.type === "over") {
        setDragging(true);
      } else if (event.payload.type === "drop") {
        setDragging(false);
        const paths = event.payload.paths;
        if (paths.length > 0) {
          try {
            await ipc.copyFilesToProject(vaultPath, projectName, paths);
            await loadFiles();
          } catch (err) {
            console.error("Failed to copy files:", err);
          }
        }
      } else if (event.payload.type === "leave") {
        setDragging(false);
      }
    }).then((fn) => { unlisten = fn; });

    return () => { unlisten?.(); };
  }, [vaultPath, projectName, loadFiles]);

  async function handleDelete(filename: string) {
    try {
      await ipc.deleteFile(vaultPath, projectName, filename);
      await loadFiles();
    } catch (err) {
      console.error("Failed to delete file:", err);
    }
  }

  return (
    <div className="file-panel">
      <div className="header">
        <span>Files</span>
        <span className="count">{files.length} files</span>
      </div>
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
    </div>
  );
}
