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
      className={`relative rounded-md overflow-hidden bg-[#252525] ${
        isFeatured ? "ring-2 ring-accent" : ""
      }`}
      onContextMenu={(e) => {
        e.preventDefault();
        if (window.confirm(`Delete ${file.name}?`)) onDelete();
      }}
    >
      <div className="h-16 flex items-center justify-center bg-[#252525]">
        {imgSrc ? (
          <img
            src={imgSrc}
            alt={file.name}
            loading="lazy"
            className="w-full h-full object-cover"
          />
        ) : (
          <FileIcon extension={file.extension} />
        )}
      </div>
      <div className="px-1.5 py-1">
        <div className="text-[10px] text-[#ccc] truncate">{file.name}</div>
      </div>
      <button
        onClick={(e) => { e.stopPropagation(); onToggleFeatured(); }}
        className={`absolute top-1 right-1 w-4 h-4 rounded-sm flex items-center justify-center text-[10px] ${
          isFeatured
            ? "bg-accent text-white"
            : "bg-[#333] text-[#888] opacity-50 hover:opacity-100"
        }`}
      >
        ★
      </button>
    </div>
  );
}
