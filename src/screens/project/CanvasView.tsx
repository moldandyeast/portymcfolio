import { useState, useRef, useEffect, useCallback } from "react";
import { ImageLightbox } from "../../components/ImageLightbox";

export interface CanvasItem {
  type: "media" | "text";
  file?: string;
  text?: string;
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
  const [editing, setEditing] = useState<number | null>(null);

  // Auto-populate canvas if empty
  useEffect(() => {
    if (canvasItems.length === 0 && items.length > 0) {
      const cols = Math.ceil(Math.sqrt(items.length));
      const auto: CanvasItem[] = items.map((item, i) => ({
        type: "media",
        file: item.name,
        x: (i % cols) * 420,
        y: Math.floor(i / cols) * 320,
        w: 400,
        h: 300,
      }));
      onCanvasChange(auto);
    }
  }, [canvasItems.length, items, onCanvasChange]);

  const getItemSrc = useCallback((file: string) => items.find((i) => i.name === file)?.src || "", [items]);
  const getItemType = useCallback((file: string) => items.find((i) => i.name === file), [items]);
  const imageSrcs = items.filter((i) => i.isImage).map((i) => i.src);

  function handleWheel(e: React.WheelEvent) {
    e.preventDefault();
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    // Cursor position in canvas space
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const factor = e.deltaY > 0 ? 0.9 : 1.1;
    const newZoom = Math.min(Math.max(zoom * factor, 0.1), 5);
    // Adjust pan so the point under the cursor stays fixed
    const newPanX = mouseX - (mouseX - pan.x) * (newZoom / zoom);
    const newPanY = mouseY - (mouseY - pan.y) * (newZoom / zoom);
    setZoom(newZoom);
    setPan({ x: newPanX, y: newPanY });
  }

  function handleBgMouseDown(e: React.MouseEvent) {
    if (e.button === 1 || e.altKey) {
      e.preventDefault();
      setPanning({ startX: e.clientX, startY: e.clientY, origPanX: pan.x, origPanY: pan.y });
    } else {
      setSelected(null);
      setEditing(null);
    }
  }

  function handleItemMouseDown(e: React.MouseEvent, idx: number) {
    e.stopPropagation();
    if (editing === idx) return; // don't drag while editing text
    setSelected(idx);
    const item = canvasItems[idx];
    setDragging({ idx, startX: e.clientX, startY: e.clientY, origX: item.x, origY: item.y });
  }

  function handleResizeMouseDown(e: React.MouseEvent, idx: number) {
    e.stopPropagation();
    const item = canvasItems[idx];
    setResizing({ idx, startX: e.clientX, startY: e.clientY, origW: item.w, origH: item.h });
  }

  function addText() {
    const rect = containerRef.current?.getBoundingClientRect();
    const centerX = rect ? (rect.width / 2 - pan.x) / zoom : 200;
    const centerY = rect ? (rect.height / 2 - pan.y) / zoom : 200;
    const newItem: CanvasItem = { type: "text", text: "Text", x: centerX - 100, y: centerY - 20, w: 200, h: 40 };
    const updated = [...canvasItems, newItem];
    onCanvasChange(updated);
    setSelected(updated.length - 1);
    setEditing(updated.length - 1);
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
        updated[resizing.idx] = { ...updated[resizing.idx], w: Math.max(60, resizing.origW + dx), h: Math.max(30, resizing.origH + dy) };
        onCanvasChange(updated);
      }
      if (panning) {
        setPan({ x: panning.origPanX + (e.clientX - panning.startX), y: panning.origPanY + (e.clientY - panning.startY) });
      }
    }
    function handleMouseUp() { setDragging(null); setResizing(null); setPanning(null); }
    if (dragging || resizing || panning) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
      return () => { window.removeEventListener("mousemove", handleMouseMove); window.removeEventListener("mouseup", handleMouseUp); };
    }
  }, [dragging, resizing, panning, canvasItems, onCanvasChange, zoom]);

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (editing !== null) return; // don't delete while typing
      if ((e.key === "Delete" || e.key === "Backspace") && selected !== null) {
        onCanvasChange(canvasItems.filter((_, i) => i !== selected));
        setSelected(null);
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [selected, editing, canvasItems, onCanvasChange]);

  return (
    <div ref={containerRef} className="canvas-container" onWheel={handleWheel} onMouseDown={handleBgMouseDown}>
      {/* Add text button */}
      <button className="canvas-add-text" onClick={addText}>+ Text</button>

      <div className="canvas-world" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: "0 0" }}>
        {canvasItems.map((ci, idx) => {
          const isSelected = selected === idx;
          const isEditing = editing === idx;

          if (ci.type === "text") {
            return (
              <div
                key={`text-${idx}`}
                className={`canvas-item canvas-text ${isSelected ? "selected" : ""}`}
                style={{ left: ci.x, top: ci.y, width: ci.w, minHeight: ci.h }}
                onMouseDown={(e) => handleItemMouseDown(e, idx)}
                onDoubleClick={(e) => { e.stopPropagation(); setEditing(idx); }}
              >
                {isEditing ? (
                  <textarea
                    autoFocus
                    className="canvas-text-input"
                    value={ci.text || ""}
                    onChange={(e) => {
                      const updated = [...canvasItems];
                      updated[idx] = { ...updated[idx], text: e.target.value };
                      onCanvasChange(updated);
                    }}
                    onBlur={() => setEditing(null)}
                    onKeyDown={(e) => { if (e.key === "Escape") setEditing(null); }}
                  />
                ) : (
                  <div className="canvas-text-display">{ci.text || "Text"}</div>
                )}
                {isSelected && <div className="canvas-resize" onMouseDown={(e) => handleResizeMouseDown(e, idx)} />}
              </div>
            );
          }

          // Media item
          const src = getItemSrc(ci.file || "");
          const item = getItemType(ci.file || "");
          if (!src) return null;

          return (
            <div
              key={ci.file}
              className={`canvas-item ${isSelected ? "selected" : ""}`}
              style={{ left: ci.x, top: ci.y, width: ci.w, height: ci.h }}
              onMouseDown={(e) => handleItemMouseDown(e, idx)}
              onDoubleClick={() => {
                if (item?.isImage) setLightboxIdx(imageSrcs.indexOf(src));
              }}
            >
              {item?.isImage ? (
                <img src={src} alt="" draggable={false} />
              ) : item?.isVideo ? (
                <>
                  <video src={src} muted preload="metadata" playsInline
                    style={{ pointerEvents: isSelected ? "auto" : "none" }}
                    controls={isSelected} />
                  {!isSelected && <div className="canvas-play-overlay">▶</div>}
                </>
              ) : null}
              {isSelected && <div className="canvas-resize" onMouseDown={(e) => handleResizeMouseDown(e, idx)} />}
            </div>
          );
        })}
      </div>

      <div className="canvas-zoom">{Math.round(zoom * 100)}%</div>

      {lightboxIdx !== null && (
        <ImageLightbox images={imageSrcs} currentIndex={lightboxIdx} onClose={() => setLightboxIdx(null)} onNavigate={setLightboxIdx} />
      )}
    </div>
  );
}
