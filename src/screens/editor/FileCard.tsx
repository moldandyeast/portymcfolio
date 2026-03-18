import { convertFileSrc } from "@tauri-apps/api/core";
import { FileIcon } from "../../components/FileIcon";
import type { FileEntry } from "../../types";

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
  const imgSrc = file.is_image ? convertFileSrc(filePath) : null;

  return (
    <div
      className={`file-card ${isFeatured ? "featured" : ""}`}
      onContextMenu={(e) => {
        e.preventDefault();
        if (window.confirm(`Delete ${file.name}?`)) onDelete();
      }}
    >
      <div className="preview">
        {imgSrc ? (
          <img src={imgSrc} alt={file.name} loading="lazy" />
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
