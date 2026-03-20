import { useEffect } from "react";
import { MediaImage, MediaVideo } from "../../components/Media";

interface MediaItem {
  name: string;
  src: string;
  isImage: boolean;
  isVideo: boolean;
}

interface Props {
  media: MediaItem[];
  carouselIdx: number;
  setCarouselIdx: (idx: number) => void;
}

export function CarouselView({ media, carouselIdx, setCarouselIdx }: Props) {
  const idx = Math.min(carouselIdx, media.length - 1);
  const item = media[idx];

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "ArrowLeft") { e.preventDefault(); setCarouselIdx(Math.max(0, idx - 1)); }
      if (e.key === "ArrowRight") { e.preventDefault(); setCarouselIdx(Math.min(media.length - 1, idx + 1)); }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [idx, media.length, setCarouselIdx]);

  if (!item) return null;

  return (
    <>
      <div className="gallery-carousel-main">
        {item.isImage ? (
          <MediaImage src={item.src} alt={item.name} />
        ) : (
          <MediaVideo key={item.src} src={item.src} controls autoPlay muted />
        )}
      </div>
      <div className="gallery-carousel-controls">
        <button onClick={() => setCarouselIdx(Math.max(0, idx - 1))} disabled={idx === 0}>‹</button>
        <span className="gallery-carousel-counter">{idx + 1} / {media.length}</span>
        <button onClick={() => setCarouselIdx(Math.min(media.length - 1, idx + 1))} disabled={idx === media.length - 1}>›</button>
      </div>
    </>
  );
}
