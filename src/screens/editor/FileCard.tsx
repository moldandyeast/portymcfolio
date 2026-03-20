import { memo } from "react";
import { FileIcon } from "../../components/FileIcon";
import { MediaImage, MediaVideo } from "../../components/Media";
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
  const isMedia = file.is_image || VIDEO_EXTS.has(file.extension.toLowerCase());
  const url = useFileUrl(vaultPath, projectName, isMedia ? file.name : null);
  const isVideo = VIDEO_EXTS.has(file.extension.toLowerCase());

  return (
    <div
      className={`file-card ${isFeatured ? "featured" : ""}`}
      onContextMenu={(e) => { e.preventDefault(); if (window.confirm(`Delete ${file.name}?`)) onDelete(); }}
    >
      <div className="preview">
        {file.is_image && url ? (
          <MediaImage src={url} alt={file.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : isVideo && url ? (
          <MediaVideo src={url} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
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
