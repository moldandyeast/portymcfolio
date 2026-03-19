import { memo } from "react";
import { FileIcon } from "../../components/FileIcon";
import { useFileUrl } from "../../hooks/useFileUrl";
import type { FileEntry } from "../../types";

const VIDEO_EXTS = new Set(["mp4", "mov", "webm"]);

interface Props {
  file: FileEntry;
  vaultPath: string;
  projectName: string;
  isFeatured: boolean;
  onToggleFeatured: () => void;
  onDelete: () => void;
  onInsert?: () => void;
}

export const FileCard = memo(function FileCard({ file, vaultPath, projectName, isFeatured, onToggleFeatured, onDelete, onInsert }: Props) {
  const url = useFileUrl(vaultPath, projectName, (file.is_image || VIDEO_EXTS.has(file.extension.toLowerCase())) ? file.name : null);
  const isVideo = VIDEO_EXTS.has(file.extension.toLowerCase());

  return (
    <div
      className={`file-card ${isFeatured ? "featured" : ""}`}
      onContextMenu={(e) => { e.preventDefault(); if (window.confirm(`Delete ${file.name}?`)) onDelete(); }}
    >
      <div className="preview">
        {file.is_image && url ? (
          <img src={url} alt={file.name} onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
        ) : isVideo && url ? (
          <video src={url} preload="metadata" muted playsInline
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
            onError={(e) => { (e.target as HTMLVideoElement).style.display = "none"; }}
          />
        ) : (
          <FileIcon extension={file.extension} />
        )}
      </div>
      <div className="name">{file.name}</div>
      {onInsert && (
        <button
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onInsert(); }}
          title="Insert into document"
          style={{
            position: "absolute", top: 2, left: 2, width: 20, height: 20,
            borderRadius: 4, border: "none", fontSize: "0.846rem", cursor: "pointer",
            display: "flex", alignItems: "center", justifyContent: "center",
            background: "var(--accent)", color: "var(--text)", zIndex: 10,
          }}
        >
          +
        </button>
      )}
      <button
        className={`star ${isFeatured ? "on" : "off"}`}
        onClick={(e) => { e.stopPropagation(); onToggleFeatured(); }}
      >
        ★
      </button>
    </div>
  );
});
