import { useState, useRef, useEffect } from "react";
import { ImageLightbox } from "../../components/ImageLightbox";
import { FileIcon } from "../../components/FileIcon";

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
}

export function GalleryTab({ items }: Props) {
  const [view, setView] = useState<GalleryView>("grid");
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [carouselIdx, setCarouselIdx] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Parallax scroll effect
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || view !== "scroll") return;
    function handleScroll() {
      if (el) el.style.setProperty("--scroll-y", String(el.scrollTop));
    }
    el.addEventListener("scroll", handleScroll, { passive: true });
    return () => el.removeEventListener("scroll", handleScroll);
  }, [view]);

  const mediaItems = items.filter((i) => i.isImage || i.isVideo);
  const otherItems = items.filter((i) => !i.isImage && !i.isVideo);
  const imageSrcs = items.filter((i) => i.isImage).map((i) => i.src);

  if (items.length === 0) {
    return <div className="empty-state">No starred files. Star items in the Edit tab.</div>;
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

      {/* Grid */}
      {view === "grid" && (
        <div style={{ flex: 1, overflowY: "auto" }}>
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
            {otherItems.map((item) => (
              <div key={item.name} className="gallery-grid-item" style={{ height: 120, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8 }}>
                <FileIcon extension={item.ext} size={32} />
                <div className="gallery-caption">{item.name}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Scroll — portfolio-style */}
      {view === "scroll" && (
        <div className="portfolio-scroll" ref={scrollRef}>
          <div className="portfolio-spacer" />
          {mediaItems.map((item, i) => {
            // Alternating layout: full, right-offset, left-offset, medium centered
            const layouts = [
              { width: "85%", marginLeft: "0", marginRight: "auto" },
              { width: "60%", marginLeft: "auto", marginRight: "0" },
              { width: "100%", marginLeft: "0", marginRight: "0" },
              { width: "70%", marginLeft: "auto", marginRight: "auto" },
              { width: "55%", marginLeft: "0", marginRight: "auto" },
              { width: "75%", marginLeft: "auto", marginRight: "0" },
            ];
            const layout = layouts[i % layouts.length];
            return (
              <div key={item.name} className="portfolio-item" style={{ width: layout.width, marginLeft: layout.marginLeft, marginRight: layout.marginRight }}>
                <div className="portfolio-media">
                  {item.isImage ? (
                    <img src={item.src} alt={item.name}
                      onClick={() => setLightboxIdx(imageSrcs.indexOf(item.src))} />
                  ) : (
                    <video src={item.src} preload="metadata" playsInline muted autoPlay loop />
                  )}
                </div>
                <div className="portfolio-caption">{item.name}</div>
              </div>
            );
          })}
          <div className="portfolio-spacer" />
        </div>
      )}

      {/* Carousel — fits window, no scroll */}
      {view === "carousel" && mediaItems.length > 0 && (
        <>
          <div className="gallery-carousel-main">
            {mediaItems[carouselIdx]?.isImage ? (
              <img src={mediaItems[carouselIdx].src} alt={mediaItems[carouselIdx].name}
                onClick={() => setLightboxIdx(imageSrcs.indexOf(mediaItems[carouselIdx].src))} />
            ) : mediaItems[carouselIdx]?.isVideo ? (
              <video key={mediaItems[carouselIdx].src} src={mediaItems[carouselIdx].src} controls preload="metadata" playsInline autoPlay muted />
            ) : null}
          </div>
          <div className="gallery-carousel-controls">
            <button onClick={() => setCarouselIdx(Math.max(0, carouselIdx - 1))} disabled={carouselIdx === 0}>‹</button>
            <span className="gallery-carousel-counter">{carouselIdx + 1} / {mediaItems.length}</span>
            <span className="gallery-caption" style={{ flex: 1, textAlign: "center" }}>{mediaItems[carouselIdx]?.name}</span>
            <button onClick={() => setCarouselIdx(Math.min(mediaItems.length - 1, carouselIdx + 1))} disabled={carouselIdx === mediaItems.length - 1}>›</button>
          </div>
        </>
      )}

      {lightboxIdx !== null && (
        <ImageLightbox images={imageSrcs} currentIndex={lightboxIdx} onClose={() => setLightboxIdx(null)} onNavigate={setLightboxIdx} />
      )}
    </div>
  );
}
