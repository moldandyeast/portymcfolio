import { useState, useRef, useEffect, useCallback } from "react";
import { ImageLightbox } from "../../components/ImageLightbox";

interface CanvasItem {
  file: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface MediaItem {
  name: string;
  src: string;
  isImage: boolean;
  isVideo: boolean;
}

interface Props {
  items: MediaItem[];
  canvasItems: CanvasItem[];
  onCanvasChange: (items: CanvasItem[]) => void;
}

export function CanvasView({ items, canvasItems, onCanvasChange }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState<{ idx: number; startX: number; startY: number; origX: number; origY: number } | null>(null);
  const [resizing, setResizing] = useState<{ idx: number; startX: number; startY: number; origW: number; origH: number } | null>(null);
  const [panning, setPanning] = useState<{ startX: number; startY: number; origPanX: number; origPanY: number } | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  // Auto-populate canvas if empty
  useEffect(() => {
    if (canvasItems.length === 0 && items.length > 0) {
      const cols = Math.ceil(Math.sqrt(items.length));
      const auto = items.map((item, i) => ({
        file: item.name,
        x: (i % cols) * 420,
        y: Math.floor(i / cols) * 320,
        w: 400,
        h: 300,
      }));
      onCanvasChange(auto);
    }
  }, [canvasItems.length, items, onCanvasChange]);

  const getItemSrc = useCallback((file: string) => {
    return items.find((i) => i.name === file)?.src || "";
  }, [items]);

  const getItemType = useCallback((file: string) => {
    return items.find((i) => i.name === file);
  }, [items]);

  const imageSrcs = items.filter((i) => i.isImage).map((i) => i.src);

  // Zoom
  function handleWheel(e: React.WheelEvent) {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    setZoom((z) => Math.min(Math.max(z * delta, 0.1), 5));
  }

  // Pan (middle click or space+drag on background)
  function handleBgMouseDown(e: React.MouseEvent) {
    if (e.button === 1 || e.altKey) {
      e.preventDefault();
      setPanning({ startX: e.clientX, startY: e.clientY, origPanX: pan.x, origPanY: pan.y });
    } else {
      setSelected(null);
    }
  }

  // Drag item
  function handleItemMouseDown(e: React.MouseEvent, idx: number) {
    e.stopPropagation();
    setSelected(idx);
    const item = canvasItems[idx];
    setDragging({ idx, startX: e.clientX, startY: e.clientY, origX: item.x, origY: item.y });
  }

  // Resize handle
  function handleResizeMouseDown(e: React.MouseEvent, idx: number) {
    e.stopPropagation();
    const item = canvasItems[idx];
    setResizing({ idx, startX: e.clientX, startY: e.clientY, origW: item.w, origH: item.h });
  }

  useEffect(() => {
    function handleMouseMove(e: MouseEvent) {
      if (dragging) {
        const dx = (e.clientX - dragging.startX) / zoom;
        const dy = (e.clientY - dragging.startY) / zoom;
        const updated = [...canvasItems];
        updated[dragging.idx] = { ...updated[dragging.idx], x: dragging.origX + dx, y: dragging.origY + dy };
        onCanvasChange(updated);
      }
      if (resizing) {
        const dx = (e.clientX - resizing.startX) / zoom;
        const dy = (e.clientY - resizing.startY) / zoom;
        const updated = [...canvasItems];
        const newW = Math.max(100, resizing.origW + dx);
        const newH = Math.max(60, resizing.origH + dy);
        updated[resizing.idx] = { ...updated[resizing.idx], w: newW, h: newH };
        onCanvasChange(updated);
      }
      if (panning) {
        const dx = e.clientX - panning.startX;
        const dy = e.clientY - panning.startY;
        setPan({ x: panning.origPanX + dx, y: panning.origPanY + dy });
      }
    }
    function handleMouseUp() {
      setDragging(null);
      setResizing(null);
      setPanning(null);
    }
    if (dragging || resizing || panning) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
      return () => {
        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("mouseup", handleMouseUp);
      };
    }
  }, [dragging, resizing, panning, canvasItems, onCanvasChange, zoom]);

  // Delete selected
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if ((e.key === "Delete" || e.key === "Backspace") && selected !== null) {
        const updated = canvasItems.filter((_, i) => i !== selected);
        onCanvasChange(updated);
        setSelected(null);
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [selected, canvasItems, onCanvasChange]);

  return (
    <div
      ref={containerRef}
      className="canvas-container"
      onWheel={handleWheel}
      onMouseDown={handleBgMouseDown}
    >
      <div
        className="canvas-world"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: "0 0",
        }}
      >
        {canvasItems.map((ci, idx) => {
          const src = getItemSrc(ci.file);
          const item = getItemType(ci.file);
          if (!src) return null;
          const isSelected = selected === idx;
          return (
            <div
              key={ci.file}
              className={`canvas-item ${isSelected ? "selected" : ""}`}
              style={{ left: ci.x, top: ci.y, width: ci.w, height: ci.h }}
              onMouseDown={(e) => handleItemMouseDown(e, idx)}
              onDoubleClick={() => {
                if (item?.isImage) {
                  setLightboxIdx(imageSrcs.indexOf(src));
                }
              }}
            >
              {item?.isImage ? (
                <img src={src} alt="" draggable={false} />
              ) : item?.isVideo ? (
                <>
                  <video src={src} muted preload="metadata" playsInline
                    style={{ pointerEvents: isSelected ? "auto" : "none" }}
                    controls={isSelected}
                  />
                  {!isSelected && (
                    <div className="canvas-play-overlay">▶</div>
                  )}
                </>
              ) : null}

              {/* Resize handle */}
              {isSelected && (
                <div
                  className="canvas-resize"
                  onMouseDown={(e) => handleResizeMouseDown(e, idx)}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Zoom indicator */}
      <div className="canvas-zoom">{Math.round(zoom * 100)}%</div>

      {lightboxIdx !== null && (
        <ImageLightbox images={imageSrcs} currentIndex={lightboxIdx} onClose={() => setLightboxIdx(null)} onNavigate={setLightboxIdx} />
      )}
    </div>
  );
}
