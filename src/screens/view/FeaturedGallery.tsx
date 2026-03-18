import { useState } from "react";
import { convertFileSrc } from "@tauri-apps/api/core";
import { ImageLightbox } from "../../components/ImageLightbox";
import { FileIcon } from "../../components/FileIcon";

const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "gif", "svg", "webp"]);

interface Props {
  featured: string[];
  vaultPath: string;
  projectName: string;
}

export function FeaturedGallery({ featured, vaultPath, projectName }: Props) {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  if (featured.length === 0) return null;

  const items = featured.map((name) => {
    const ext = name.split(".").pop()?.toLowerCase() || "";
    const isImage = IMAGE_EXTS.has(ext);
    const src = convertFileSrc(`${vaultPath}/${projectName}/${name}`);
    return { name, ext, isImage, src };
  });

  const imageItems = items.filter((i) => i.isImage);
  const imageSrcs = imageItems.map((i) => i.src);

  const gridCols = items.length === 1 ? "grid-cols-1" : items.length === 2 ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3";

  return (
    <>
      <div className={`grid ${gridCols} gap-3 my-6`}>
        {items.map((item) => (
          <div key={item.name} className="rounded-lg overflow-hidden bg-surface">
            {item.isImage ? (
              <img
                src={item.src}
                alt={item.name}
                loading="lazy"
                className="w-full h-48 object-cover cursor-pointer hover:opacity-90 transition-opacity"
                onClick={() => setLightboxIdx(imageItems.indexOf(item))}
              />
            ) : (
              <div className="h-48 flex flex-col items-center justify-center gap-2">
                <FileIcon extension={item.ext} />
                <span className="text-xs text-text-muted">{item.name}</span>
              </div>
            )}
            <div className="px-3 py-1.5 text-[11px] text-text-muted font-mono">{item.name}</div>
          </div>
        ))}
      </div>

      {lightboxIdx !== null && (
        <ImageLightbox
          images={imageSrcs}
          currentIndex={lightboxIdx}
          onClose={() => setLightboxIdx(null)}
          onNavigate={setLightboxIdx}
        />
      )}
    </>
  );
}
