import { useState, useEffect, useCallback } from "react";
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

  async function handleDelete(filename: string) {
    try {
      await ipc.deleteFile(vaultPath, projectName, filename);
      await loadFiles();
    } catch (err) {
      console.error("Failed to delete file:", err);
    }
  }

  return (
    <div className="w-64 flex flex-col bg-[#1c1c1c] border-l border-border">
      <div className="px-4 py-3 border-b border-border flex justify-between items-center">
        <span className="text-xs text-text-secondary">Files</span>
        <span className="text-[11px] text-text-muted">{files.length} files</span>
      </div>

      <div
        className={`m-2 p-3 border border-dashed rounded-lg text-center transition-colors ${
          dragging ? "border-accent bg-accent/10" : "border-[#333]"
        }`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          // File drop handling — refresh after drop
          // Full implementation needs Tauri fs write, for now just refresh
          loadFiles();
        }}
      >
        <span className="text-[11px] text-text-muted">Drop files here</span>
      </div>

      <div className="flex-1 overflow-y-auto p-2 grid grid-cols-2 gap-2 content-start">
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
