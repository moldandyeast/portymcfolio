import { useState, memo } from "react";
import { FileIcon } from "./FileIcon";

interface MediaImageProps {
  src: string;
  alt?: string;
  className?: string;
  style?: React.CSSProperties;
  onClick?: () => void;
  draggable?: boolean;
}

export const MediaImage = memo(function MediaImage({ src, alt = "", className, style, onClick, draggable = false }: MediaImageProps) {
  const [state, setState] = useState<"loading" | "loaded" | "error">("loading");

  if (state === "error") {
    return (
      <div className="media-error" style={style}>
        <FileIcon extension={alt.split(".").pop() || "unknown"} size={24} />
        <span>{alt || "Image failed"}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      style={{ ...style, opacity: state === "loading" ? 0.5 : 1, transition: "opacity 0.2s" }}
      loading="lazy"
      draggable={draggable}
      onClick={onClick}
      onLoad={() => setState("loaded")}
      onError={() => setState("error")}
    />
  );
});

interface MediaVideoProps {
  src: string;
  className?: string;
  style?: React.CSSProperties;
  controls?: boolean;
  autoPlay?: boolean;
  muted?: boolean;
  loop?: boolean;
  playsInline?: boolean;
}

export const MediaVideo = memo(function MediaVideo({ src, className, style, controls = false, autoPlay = false, muted = true, loop = false, playsInline = true }: MediaVideoProps) {
  const [state, setState] = useState<"loading" | "loaded" | "error">("loading");

  if (state === "error") {
    return (
      <div className="media-error" style={style}>
        <FileIcon extension="mp4" size={24} />
        <span>Video failed</span>
      </div>
    );
  }

  return (
    <video
      src={src}
      className={className}
      style={style}
      controls={controls}
      autoPlay={autoPlay}
      muted={muted}
      loop={loop}
      playsInline={playsInline}
      preload="metadata"
      onLoadedMetadata={() => setState("loaded")}
      onError={() => setState("error")}
    />
  );
});
