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
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [editing, setEditing] = useState<number | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  // Interaction state
  const [dragState, setDragState] = useState<{ indices: number[]; startX: number; startY: number; origins: { x: number; y: number }[] } | null>(null);
  const [resizeState, setResizeState] = useState<{ idx: number; startX: number; startY: number; origW: number; origH: number } | null>(null);
  const [panState, setPanState] = useState<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const [marquee, setMarquee] = useState<{ startX: number; startY: number; curX: number; curY: number } | null>(null);

  // Auto-populate
  useEffect(() => {
    if (canvasItems.length === 0 && items.length > 0) {
      const cols = Math.ceil(Math.sqrt(items.length));
      const auto: CanvasItem[] = items.map((item, i) => ({
        type: "media", file: item.name,
        x: (i % cols) * 420, y: Math.floor(i / cols) * 320, w: 400, h: 300,
      }));
      onCanvasChange(auto);
    }
  }, [canvasItems.length, items, onCanvasChange]);

  const getItemSrc = useCallback((file: string) => items.find((i) => i.name === file)?.src || "", [items]);
  const getItemType = useCallback((file: string) => items.find((i) => i.name === file), [items]);
  const imageSrcs = items.filter((i) => i.isImage).map((i) => i.src);

  // Convert screen coords to canvas coords

  // Zoom at cursor
  function handleWheel(e: React.WheelEvent) {
    e.preventDefault();
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = e.deltaY > 0 ? 0.92 : 1.08;
    const nz = Math.min(Math.max(zoom * factor, 0.1), 5);
    setPan({ x: mx - (mx - pan.x) * (nz / zoom), y: my - (my - pan.y) * (nz / zoom) });
    setZoom(nz);
  }

  // Background mouse down — pan or marquee select
  function handleBgMouseDown(e: React.MouseEvent) {
    if (e.button === 1 || e.altKey || e.metaKey) {
      setPanState({ startX: e.clientX, startY: e.clientY, origX: pan.x, origY: pan.y });
    } else {
      // Start marquee selection
      setSelected(new Set());
      setEditing(null);
      setMarquee({ startX: e.clientX, startY: e.clientY, curX: e.clientX, curY: e.clientY });
    }
  }

  // Item mouse down — select + start drag
  function handleItemMouseDown(e: React.MouseEvent, idx: number) {
    e.stopPropagation();
    if (editing === idx) return;

    let newSelected: Set<number>;
    if (e.shiftKey) {
      newSelected = new Set(selected);
      if (newSelected.has(idx)) newSelected.delete(idx); else newSelected.add(idx);
    } else if (!selected.has(idx)) {
      newSelected = new Set([idx]);
    } else {
      newSelected = selected;
    }
    setSelected(newSelected);

    // Start drag for all selected
    const indices = Array.from(newSelected);
    if (!indices.includes(idx)) indices.push(idx);
    const origins = indices.map((i) => ({ x: canvasItems[i].x, y: canvasItems[i].y }));
    setDragState({ indices, startX: e.clientX, startY: e.clientY, origins });
  }

  function handleResizeMouseDown(e: React.MouseEvent, idx: number) {
    e.stopPropagation();
    setResizeState({ idx, startX: e.clientX, startY: e.clientY, origW: canvasItems[idx].w, origH: canvasItems[idx].h });
  }

  function addText() {
    const rect = containerRef.current?.getBoundingClientRect();
    const cx = rect ? (rect.width / 2 - pan.x) / zoom : 200;
    const cy = rect ? (rect.height / 2 - pan.y) / zoom : 200;
    const updated = [...canvasItems, { type: "text" as const, text: "Text", x: cx - 100, y: cy - 20, w: 200, h: 40 }];
    onCanvasChange(updated);
    setSelected(new Set([updated.length - 1]));
    setEditing(updated.length - 1);
  }

  // Global mouse move/up
  useEffect(() => {
    function handleMouseMove(e: MouseEvent) {
      if (dragState) {
        const dx = (e.clientX - dragState.startX) / zoom;
        const dy = (e.clientY - dragState.startY) / zoom;
        const updated = [...canvasItems];
        dragState.indices.forEach((i, j) => {
          updated[i] = { ...updated[i], x: dragState.origins[j].x + dx, y: dragState.origins[j].y + dy };
        });
        onCanvasChange(updated);
      }
      if (resizeState) {
        const dx = (e.clientX - resizeState.startX) / zoom;
        const dy = (e.clientY - resizeState.startY) / zoom;
        const updated = [...canvasItems];
        updated[resizeState.idx] = { ...updated[resizeState.idx], w: Math.max(60, resizeState.origW + dx), h: Math.max(30, resizeState.origH + dy) };
        onCanvasChange(updated);
      }
      if (panState) {
        setPan({ x: panState.origX + (e.clientX - panState.startX), y: panState.origY + (e.clientY - panState.startY) });
      }
      if (marquee) {
        setMarquee({ ...marquee, curX: e.clientX, curY: e.clientY });
      }
    }
    function handleMouseUp() {
      // Resolve marquee selection
      if (marquee) {
        const rect = containerRef.current?.getBoundingClientRect();
        if (rect) {
          const x1 = Math.min(marquee.startX, marquee.curX);
          const y1 = Math.min(marquee.startY, marquee.curY);
          const x2 = Math.max(marquee.startX, marquee.curX);
          const y2 = Math.max(marquee.startY, marquee.curY);
          // Only select if dragged more than 5px
          if (x2 - x1 > 5 || y2 - y1 > 5) {
            const newSel = new Set<number>();
            canvasItems.forEach((ci, i) => {
              // Convert item bounds to screen coords
              const sx = ci.x * zoom + pan.x + rect.left;
              const sy = ci.y * zoom + pan.y + rect.top;
              const sw = ci.w * zoom;
              const sh = ci.h * zoom;
              // Check overlap
              if (sx + sw > x1 && sx < x2 && sy + sh > y1 && sy < y2) newSel.add(i);
            });
            setSelected(newSel);
          }
        }
        setMarquee(null);
      }
      setDragState(null);
      setResizeState(null);
      setPanState(null);
    }
    if (dragState || resizeState || panState || marquee) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
      return () => { window.removeEventListener("mousemove", handleMouseMove); window.removeEventListener("mouseup", handleMouseUp); };
    }
  }, [dragState, resizeState, panState, marquee, canvasItems, onCanvasChange, zoom, pan]);

  // Delete selected
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (editing !== null) return;
      if ((e.key === "Delete" || e.key === "Backspace") && selected.size > 0) {
        onCanvasChange(canvasItems.filter((_, i) => !selected.has(i)));
        setSelected(new Set());
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [selected, editing, canvasItems, onCanvasChange]);

  // Marquee rect in screen space
  const marqueeRect = marquee ? {
    left: Math.min(marquee.startX, marquee.curX),
    top: Math.min(marquee.startY, marquee.curY),
    width: Math.abs(marquee.curX - marquee.startX),
    height: Math.abs(marquee.curY - marquee.startY),
  } : null;

  return (
    <div ref={containerRef} className="canvas-container" onWheel={handleWheel} onMouseDown={handleBgMouseDown}>
      <button className="canvas-add-text" onClick={addText}>+ Text</button>

      <div className="canvas-world" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: "0 0" }}>
        {/* Dot grid */}
        <div className="canvas-grid" style={{ backgroundPosition: `${-pan.x / zoom % 40}px ${-pan.y / zoom % 40}px` }} />

        {canvasItems.map((ci, idx) => {
          const isSel = selected.has(idx);
          const isEdit = editing === idx;

          if (ci.type === "text") {
            return (
              <div key={`t-${idx}`} className={`canvas-item canvas-text ${isSel ? "selected" : ""}`}
                style={{ left: ci.x, top: ci.y, width: ci.w, minHeight: ci.h }}
                onMouseDown={(e) => handleItemMouseDown(e, idx)}
                onDoubleClick={(e) => { e.stopPropagation(); setEditing(idx); }}>
                {isEdit ? (
                  <textarea autoFocus className="canvas-text-input" value={ci.text || ""}
                    onChange={(e) => { const u = [...canvasItems]; u[idx] = { ...u[idx], text: e.target.value }; onCanvasChange(u); }}
                    onBlur={() => setEditing(null)}
                    onKeyDown={(e) => { if (e.key === "Escape") setEditing(null); }} />
                ) : (
                  <div className="canvas-text-display">{ci.text || "Text"}</div>
                )}
                {isSel && <div className="canvas-resize" onMouseDown={(e) => handleResizeMouseDown(e, idx)} />}
              </div>
            );
          }

          const src = getItemSrc(ci.file || "");
          const item = getItemType(ci.file || "");
          if (!src) return null;

          return (
            <div key={ci.file} className={`canvas-item ${isSel ? "selected" : ""}`}
              style={{ left: ci.x, top: ci.y, width: ci.w, height: ci.h }}
              onMouseDown={(e) => handleItemMouseDown(e, idx)}
              onDoubleClick={() => { if (item?.isImage) setLightboxIdx(imageSrcs.indexOf(src)); }}>
              {item?.isImage ? (
                <img src={src} alt="" draggable={false} />
              ) : item?.isVideo ? (
                <>
                  <video src={src} muted preload="metadata" playsInline
                    style={{ pointerEvents: isSel && selected.size === 1 ? "auto" : "none" }}
                    controls={isSel && selected.size === 1} />
                  {!(isSel && selected.size === 1) && <div className="canvas-play-overlay">▶</div>}
                </>
              ) : null}
              {isSel && <div className="canvas-resize" onMouseDown={(e) => handleResizeMouseDown(e, idx)} />}
            </div>
          );
        })}
      </div>

      {/* Marquee selection box */}
      {marqueeRect && marqueeRect.width > 5 && (
        <div className="canvas-marquee" style={{ left: marqueeRect.left, top: marqueeRect.top, width: marqueeRect.width, height: marqueeRect.height }} />
      )}

      <div className="canvas-zoom">{Math.round(zoom * 100)}%</div>

      {lightboxIdx !== null && (
        <ImageLightbox images={imageSrcs} currentIndex={lightboxIdx} onClose={() => setLightboxIdx(null)} onNavigate={setLightboxIdx} />
      )}
    </div>
  );
}
