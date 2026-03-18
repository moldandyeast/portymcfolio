import { useState } from "react";
import { convertFileSrc } from "@tauri-apps/api/core";
import { ImageLightbox } from "../../components/ImageLightbox";
import { FileIcon } from "../../components/FileIcon";

const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "gif", "svg", "webp"]);
const VIDEO_EXTS = new Set(["mp4", "mov", "webm"]);
const PDF_EXTS = new Set(["pdf"]);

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
    const isVideo = VIDEO_EXTS.has(ext);
    const isPdf = PDF_EXTS.has(ext);
    const src = convertFileSrc(`${vaultPath}/${projectName}/${name}`);
    return { name, ext, isImage, isVideo, isPdf, src };
  });

  const imageItems = items.filter((i) => i.isImage);
  const imageSrcs = imageItems.map((i) => i.src);

  const cols = items.length === 1 ? "cols-1" : items.length === 2 ? "cols-2" : "cols-3";

  return (
    <>
      <div className={`gallery ${cols}`}>
        {items.map((item) => (
          <div key={item.name} className="item">
            {item.isImage ? (
              <img
                src={item.src}
                alt={item.name}
                loading="lazy"
                onClick={() => setLightboxIdx(imageItems.indexOf(item))}
              />
            ) : item.isVideo ? (
              <video
                src={item.src}
                controls
                style={{ width: "100%", height: 200, background: "var(--bg)" }}
              />
            ) : item.isPdf ? (
              <iframe
                src={item.src}
                title={item.name}
                style={{ width: "100%", height: 200, border: "none", background: "var(--bg-surface)" }}
              />
            ) : (
              <div style={{ height: 200, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8 }}>
                <FileIcon extension={item.ext} />
              </div>
            )}
            <div className="caption">{item.name}</div>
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
