import { convertFileSrc } from "@tauri-apps/api/core";
import { FileIcon } from "../../components/FileIcon";
import type { FileEntry } from "../../types";

const VIDEO_EXTS = new Set(["mp4", "mov", "webm"]);
const PDF_EXTS = new Set(["pdf"]);

interface Props {
  file: FileEntry;
  vaultPath: string;
  projectName: string;
  isFeatured: boolean;
  onToggleFeatured: () => void;
  onDelete: () => void;
}

export function FileCard({ file, vaultPath, projectName, isFeatured, onToggleFeatured, onDelete }: Props) {
  const filePath = `${vaultPath}/${projectName}/${file.name}`;
  const src = convertFileSrc(filePath);
  const ext = file.extension.toLowerCase();
  const isVideo = VIDEO_EXTS.has(ext);
  const isPdf = PDF_EXTS.has(ext);

  return (
    <div
      className={`file-card ${isFeatured ? "featured" : ""}`}
      onContextMenu={(e) => {
        e.preventDefault();
        if (window.confirm(`Delete ${file.name}?`)) onDelete();
      }}
    >
      <div className="preview">
        {file.is_image ? (
          <img src={src} alt={file.name} loading="lazy" />
        ) : isVideo ? (
          <video src={src} style={{ width: "100%", height: "100%", objectFit: "cover" }} muted />
        ) : isPdf ? (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "100%", height: "100%", background: "#2a2020" }}>
            <span style={{ fontSize: 20 }}>📄</span>
          </div>
        ) : (
          <FileIcon extension={file.extension} />
        )}
      </div>
      <div className="name">{file.name}</div>
      <button
        className={`star ${isFeatured ? "on" : "off"}`}
        onClick={(e) => { e.stopPropagation(); onToggleFeatured(); }}
      >
        ★
      </button>
    </div>
  );
}
