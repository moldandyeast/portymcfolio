import { useState } from "react";
import { ImageLightbox } from "../../components/ImageLightbox";
import { FileIcon } from "../../components/FileIcon";
import { LinkCard } from "../view/LinkCard";

type GalleryView = "grid" | "scroll" | "carousel";


interface GalleryItem {
  name: string;
  ext: string;
  isImage: boolean;
  isVideo: boolean;
  src: string;
}

interface Props {
  items: GalleryItem[];
  urls: string[];
}

export function GalleryTab({ items, urls }: Props) {
  const [view, setView] = useState<GalleryView>("grid");
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [carouselIdx, setCarouselIdx] = useState(0);

  const mediaItems = items.filter((i) => i.isImage || i.isVideo);
  const otherItems = items.filter((i) => !i.isImage && !i.isVideo);
  const imageSrcs = items.filter((i) => i.isImage).map((i) => i.src);

  if (items.length === 0 && urls.length === 0) {
    return <div className="empty-state">No starred files or URLs. Star items in the Edit tab.</div>;
  }

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      {/* View toggle */}
      {mediaItems.length > 0 && (
        <div className="gallery-toolbar">
          <div className="toggle-group">
            <button className={view === "grid" ? "active" : ""} onClick={() => setView("grid")}>Grid</button>
            <button className={view === "scroll" ? "active" : ""} onClick={() => setView("scroll")}>Scroll</button>
            <button className={view === "carousel" ? "active" : ""} onClick={() => setView("carousel")}>Carousel</button>
          </div>
          <span style={{ fontSize: "0.692rem", color: "var(--text-muted)" }}>{mediaItems.length} files</span>
        </div>
      )}

      <div style={{ flex: 1, overflowY: "auto" }}>
        {/* Grid view */}
        {view === "grid" && mediaItems.length > 0 && (
          <div className="gallery-grid">
            {mediaItems.map((item) => (
              <div key={item.name} className="gallery-grid-item">
                {item.isImage ? (
                  <img src={item.src} alt={item.name} loading="lazy"
                    onClick={() => setLightboxIdx(imageSrcs.indexOf(item.src))} />
                ) : (
                  <video src={item.src} controls preload="metadata" playsInline />
                )}
                <div className="gallery-caption">{item.name}</div>
              </div>
            ))}
          </div>
        )}

        {/* Scroll view — horizontal strip */}
        {view === "scroll" && mediaItems.length > 0 && (
          <div className="gallery-scroll">
            {mediaItems.map((item) => (
              <div key={item.name} className="gallery-scroll-item">
                {item.isImage ? (
                  <img src={item.src} alt={item.name} loading="lazy"
                    onClick={() => setLightboxIdx(imageSrcs.indexOf(item.src))} />
                ) : (
                  <video src={item.src} controls preload="metadata" playsInline />
                )}
                <div className="gallery-caption">{item.name}</div>
              </div>
            ))}
          </div>
        )}

        {/* Carousel view — one at a time */}
        {view === "carousel" && mediaItems.length > 0 && (
          <div className="gallery-carousel">
            <div className="gallery-carousel-main">
              {mediaItems[carouselIdx]?.isImage ? (
                <img src={mediaItems[carouselIdx].src} alt={mediaItems[carouselIdx].name}
                  onClick={() => setLightboxIdx(imageSrcs.indexOf(mediaItems[carouselIdx].src))} />
              ) : mediaItems[carouselIdx]?.isVideo ? (
                <video src={mediaItems[carouselIdx].src} controls preload="metadata" playsInline autoPlay muted />
              ) : null}
            </div>
            <div className="gallery-carousel-controls">
              <button onClick={() => setCarouselIdx(Math.max(0, carouselIdx - 1))} disabled={carouselIdx === 0}>‹</button>
              <span className="gallery-carousel-counter">{carouselIdx + 1} / {mediaItems.length}</span>
              <span className="gallery-caption">{mediaItems[carouselIdx]?.name}</span>
              <button onClick={() => setCarouselIdx(Math.min(mediaItems.length - 1, carouselIdx + 1))} disabled={carouselIdx === mediaItems.length - 1}>›</button>
            </div>
          </div>
        )}

        {/* Other files (non-media) */}
        {otherItems.length > 0 && (
          <div style={{ padding: "16px 24px" }}>
            <div className="gallery-grid">
              {otherItems.map((item) => (
                <div key={item.name} className="gallery-grid-item" style={{ height: 120, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8 }}>
                  <FileIcon extension={item.ext} size={32} />
                  <div className="gallery-caption">{item.name}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* URLs — separate section */}
        {urls.length > 0 && (
          <div style={{ padding: "0 24px 24px" }}>
            <div className="backlinks">
              <h4>Links</h4>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {urls.map((url) => <LinkCard key={url} url={url} />)}
              </div>
            </div>
          </div>
        )}
      </div>

      {lightboxIdx !== null && (
        <ImageLightbox images={imageSrcs} currentIndex={lightboxIdx} onClose={() => setLightboxIdx(null)} onNavigate={setLightboxIdx} />
      )}
    </div>
  );
}
