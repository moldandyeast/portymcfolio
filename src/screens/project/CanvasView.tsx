import { useState, useRef, useEffect, useCallback } from "react";
import { ImageLightbox } from "../../components/ImageLightbox";

export interface CanvasItem {
  id: string;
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
  allFiles: MediaItem[];
  canvasItems: CanvasItem[];
  onCanvasChange: (items: CanvasItem[]) => void;
}

let idCounter = 0;
function newId(): string { return `ci-${Date.now()}-${idCounter++}`; }

export function CanvasView({ items, allFiles, canvasItems, onCanvasChange }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<string | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [interacting, setInteracting] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);

  // Local overlay positions during drag (not persisted until mouseup)
  const [localOffsets, setLocalOffsets] = useState<Map<string, { dx: number; dy: number }>>(new Map());
  const [localResize, setLocalResize] = useState<{ id: string; dw: number; dh: number } | null>(null);

  // Refs for interaction state (avoid stale closures)
  const canvasRef = useRef(canvasItems);
  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  canvasRef.current = canvasItems;
  zoomRef.current = zoom;
  panRef.current = pan;

  // Auto-populate (only once)
  const hasAutoPopulated = useRef(false);
  useEffect(() => {
    if (!hasAutoPopulated.current && canvasItems.length === 0 && items.length > 0) {
      hasAutoPopulated.current = true;
      const cols = Math.ceil(Math.sqrt(items.length));
      onCanvasChange(items.map((item, i) => ({
        id: newId(), type: "media", file: item.name,
        x: (i % cols) * 420, y: Math.floor(i / cols) * 320, w: 400, h: 300,
      })));
    }
  }, [canvasItems.length, items.length, onCanvasChange]);

  const getItemSrc = useCallback((file: string) => items.find((i) => i.name === file)?.src || "", [items]);
  const getItemType = useCallback((file: string) => items.find((i) => i.name === file), [items]);
  const imageSrcs = items.filter((i) => i.isImage).map((i) => i.src);
  const byId = useCallback((id: string) => canvasRef.current.find((c) => c.id === id), []);

  // Get effective position (base + local offset during drag)
  function getPos(ci: CanvasItem) {
    const off = localOffsets.get(ci.id);
    const res = localResize?.id === ci.id ? localResize : null;
    return {
      x: ci.x + (off?.dx || 0),
      y: ci.y + (off?.dy || 0),
      w: ci.w + (res?.dw || 0),
      h: ci.h + (res?.dh || 0),
    };
  }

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

  // Interaction handlers via refs to avoid re-registering
  const interactionRef = useRef<{
    type: "drag" | "resize" | "pan" | "marquee";
    startX: number; startY: number;
    ids?: string[];
    origPositions?: Map<string, { x: number; y: number }>;
    origSize?: { w: number; h: number };
    origPan?: { x: number; y: number };
    resizeId?: string;
  } | null>(null);

  const marqueeRef = useRef<{ startX: number; startY: number; curX: number; curY: number } | null>(null);
  const [marqueeRect, setMarqueeRect] = useState<{ left: number; top: number; width: number; height: number } | null>(null);

  function handleBgMouseDown(e: React.MouseEvent) {
    if (e.shiftKey) {
      // Shift+drag on background = marquee select
      setSelected(new Set());
      setEditing(null);
      interactionRef.current = { type: "marquee", startX: e.clientX, startY: e.clientY };
      marqueeRef.current = { startX: e.clientX, startY: e.clientY, curX: e.clientX, curY: e.clientY };
      setInteracting(true);
    } else {
      // Regular drag on background = pan
      setSelected(new Set());
      setEditing(null);
      interactionRef.current = { type: "pan", startX: e.clientX, startY: e.clientY, origPan: { ...pan } };
      setInteracting(true);
    }
  }

  function handleItemMouseDown(e: React.MouseEvent, id: string) {
    e.stopPropagation();
    if (editing === id) return;

    let newSel: Set<string>;
    if (e.shiftKey) {
      newSel = new Set(selected);
      if (newSel.has(id)) newSel.delete(id); else newSel.add(id);
    } else if (!selected.has(id)) {
      newSel = new Set([id]);
    } else {
      newSel = selected;
    }
    setSelected(newSel);

    const ids = Array.from(newSel);
    if (!ids.includes(id)) ids.push(id);
    const origPositions = new Map<string, { x: number; y: number }>();
    ids.forEach((i) => { const c = byId(i); if (c) origPositions.set(i, { x: c.x, y: c.y }); });
    interactionRef.current = { type: "drag", startX: e.clientX, startY: e.clientY, ids, origPositions };
    setInteracting(true);
  }

  function handleResizeMouseDown(e: React.MouseEvent, id: string) {
    e.stopPropagation();
    const ci = byId(id);
    if (!ci) return;
    interactionRef.current = { type: "resize", startX: e.clientX, startY: e.clientY, resizeId: id, origSize: { w: ci.w, h: ci.h } };
    setInteracting(true);
  }

  // Single global listener effect — only depends on `interacting` boolean
  useEffect(() => {
    if (!interacting) return;

    function handleMouseMove(e: MouseEvent) {
      const ir = interactionRef.current;
      if (!ir) return;
      const z = zoomRef.current;

      if (ir.type === "drag" && ir.ids && ir.origPositions) {
        const dx = (e.clientX - ir.startX) / z;
        const dy = (e.clientY - ir.startY) / z;
        const offsets = new Map<string, { dx: number; dy: number }>();
        ir.ids.forEach((id) => offsets.set(id, { dx, dy }));
        setLocalOffsets(offsets);
      }
      if (ir.type === "resize" && ir.resizeId && ir.origSize) {
        const dx = (e.clientX - ir.startX) / z;
        const dy = (e.clientY - ir.startY) / z;
        setLocalResize({ id: ir.resizeId, dw: dx, dh: dy });
      }
      if (ir.type === "pan" && ir.origPan) {
        setPan({ x: ir.origPan.x + (e.clientX - ir.startX), y: ir.origPan.y + (e.clientY - ir.startY) });
      }
      if (ir.type === "marquee") {
        marqueeRef.current = { ...marqueeRef.current!, curX: e.clientX, curY: e.clientY };
        const m = marqueeRef.current;
        setMarqueeRect({
          left: Math.min(m.startX, m.curX), top: Math.min(m.startY, m.curY),
          width: Math.abs(m.curX - m.startX), height: Math.abs(m.curY - m.startY),
        });
      }
    }

    function handleMouseUp(e: MouseEvent) {
      const ir = interactionRef.current;
      const z = zoomRef.current;
      if (ir?.type === "drag" && ir.ids && ir.origPositions) {
        const dx = (e.clientX - ir.startX) / z;
        const dy = (e.clientY - ir.startY) / z;
        const updated = canvasRef.current.map((ci) => {
          const orig = ir.origPositions!.get(ci.id);
          if (!orig) return ci;
          return { ...ci, x: orig.x + dx, y: orig.y + dy };
        });
        onCanvasChange(updated);
        setLocalOffsets(new Map());
      }
      if (ir?.type === "resize" && ir.resizeId && ir.origSize) {
        const dx = (e.clientX - ir.startX) / z;
        const dy = (e.clientY - ir.startY) / z;
        const updated = canvasRef.current.map((ci) => {
          if (ci.id !== ir.resizeId) return ci;
          return { ...ci, w: Math.max(60, ir.origSize!.w + dx), h: Math.max(30, ir.origSize!.h + dy) };
        });
        onCanvasChange(updated);
        setLocalResize(null);
      }
      if (ir?.type === "marquee" && marqueeRef.current) {
        const m = marqueeRef.current;
        const rect = containerRef.current?.getBoundingClientRect();
        if (rect && Math.abs(m.curX - m.startX) > 5) {
          const x1 = Math.min(m.startX, m.curX), y1 = Math.min(m.startY, m.curY);
          const x2 = Math.max(m.startX, m.curX), y2 = Math.max(m.startY, m.curY);
          const z = zoomRef.current;
          const p = panRef.current;
          const newSel = new Set<string>();
          canvasRef.current.forEach((ci) => {
            const sx = ci.x * z + p.x + rect.left;
            const sy = ci.y * z + p.y + rect.top;
            if (sx + ci.w * z > x1 && sx < x2 && sy + ci.h * z > y1 && sy < y2) newSel.add(ci.id);
          });
          setSelected(newSel);
        }
        setMarqueeRect(null);
        marqueeRef.current = null;
      }
      interactionRef.current = null;
      setInteracting(false);
    }

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => { window.removeEventListener("mousemove", handleMouseMove); window.removeEventListener("mouseup", handleMouseUp); };
  }, [interacting, onCanvasChange]);

  // Keyboard shortcuts
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (editing !== null) return;
      // Delete
      if ((e.key === "Delete" || e.key === "Backspace") && selected.size > 0) {
        onCanvasChange(canvasItems.filter((ci) => !selected.has(ci.id)));
        setSelected(new Set());
      }
      // Select all
      if ((e.metaKey || e.ctrlKey) && e.key === "a") {
        e.preventDefault();
        setSelected(new Set(canvasItems.map((ci) => ci.id)));
      }
      // Nudge
      const nudge = e.shiftKey ? 10 : 1;
      if (e.key === "ArrowLeft" && selected.size > 0) { e.preventDefault(); onCanvasChange(canvasItems.map((ci) => selected.has(ci.id) ? { ...ci, x: ci.x - nudge } : ci)); }
      if (e.key === "ArrowRight" && selected.size > 0) { e.preventDefault(); onCanvasChange(canvasItems.map((ci) => selected.has(ci.id) ? { ...ci, x: ci.x + nudge } : ci)); }
      if (e.key === "ArrowUp" && selected.size > 0) { e.preventDefault(); onCanvasChange(canvasItems.map((ci) => selected.has(ci.id) ? { ...ci, y: ci.y - nudge } : ci)); }
      if (e.key === "ArrowDown" && selected.size > 0) { e.preventDefault(); onCanvasChange(canvasItems.map((ci) => selected.has(ci.id) ? { ...ci, y: ci.y + nudge } : ci)); }
      // Duplicate
      if ((e.metaKey || e.ctrlKey) && e.key === "d" && selected.size > 0) {
        e.preventDefault();
        const dupes = canvasItems.filter((ci) => selected.has(ci.id)).map((ci) => ({ ...ci, id: newId(), x: ci.x + 20, y: ci.y + 20 }));
        const newIds = new Set(dupes.map((d) => d.id));
        onCanvasChange([...canvasItems, ...dupes]);
        setSelected(newIds);
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [selected, editing, canvasItems, onCanvasChange]);

  function addFileToCanvas(fileName: string) {
    // Don't add if already on canvas
    if (canvasItems.some((ci) => ci.file === fileName)) return;
    const rect = containerRef.current?.getBoundingClientRect();
    const cx = rect ? (rect.width / 2 - pan.x) / zoom : 200;
    const cy = rect ? (rect.height / 2 - pan.y) / zoom : 200;
    const id = newId();
    onCanvasChange([...canvasItems, { id, type: "media", file: fileName, x: cx - 200, y: cy - 150, w: 400, h: 300 }]);
    setSelected(new Set([id]));
  }

  function addText() {
    const rect = containerRef.current?.getBoundingClientRect();
    const cx = rect ? (rect.width / 2 - pan.x) / zoom : 200;
    const cy = rect ? (rect.height / 2 - pan.y) / zoom : 200;
    const id = newId();
    onCanvasChange([...canvasItems, { id, type: "text", text: "Text", x: cx - 100, y: cy - 20, w: 200, h: 40 }]);
    setSelected(new Set([id]));
    setEditing(id);
  }

  function fitAll() {
    if (canvasItems.length === 0) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    canvasItems.forEach((ci) => { minX = Math.min(minX, ci.x); minY = Math.min(minY, ci.y); maxX = Math.max(maxX, ci.x + ci.w); maxY = Math.max(maxY, ci.y + ci.h); });
    const pad = 60;
    const cw = maxX - minX + pad * 2;
    const ch = maxY - minY + pad * 2;
    const nz = Math.min(rect.width / cw, rect.height / ch, 2);
    const nx = (rect.width - (maxX - minX) * nz) / 2 - minX * nz;
    const ny = (rect.height - (maxY - minY) * nz) / 2 - minY * nz;
    setZoom(nz);
    setPan({ x: nx, y: ny });
  }

  const gridSize = 40 * zoom;
  const gridOffX = pan.x % gridSize;
  const gridOffY = pan.y % gridSize;

  return (
    <div ref={containerRef} className={`canvas-container ${interactionRef.current?.type === "pan" ? "panning" : ""}`} onWheel={handleWheel} onMouseDown={handleBgMouseDown}>
      <div className="canvas-toolbar">
        <button onClick={addText}>+ Text</button>
        <button onClick={fitAll}>Fit</button>
        <button onClick={() => setPanelOpen(!panelOpen)}>{panelOpen ? "Hide Files" : "Files"}</button>
      </div>

      {/* Dot grid — scales with zoom */}
      <div className="canvas-grid" style={{ backgroundSize: `${gridSize}px ${gridSize}px`, backgroundPosition: `${gridOffX}px ${gridOffY}px` }} />

      <div className="canvas-world" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: "0 0", willChange: "transform" }}>
        {canvasItems.map((ci) => {
          const isSel = selected.has(ci.id);
          const isEdit = editing === ci.id;
          const pos = getPos(ci);

          if (ci.type === "text") {
            return (
              <div key={ci.id} className={`canvas-item canvas-text ${isSel ? "selected" : ""}`}
                style={{ left: pos.x, top: pos.y, width: pos.w, minHeight: pos.h }}
                onMouseDown={(e) => handleItemMouseDown(e, ci.id)}
                onDoubleClick={(e) => { e.stopPropagation(); setEditing(ci.id); }}>
                {isEdit ? (
                  <textarea autoFocus className="canvas-text-input" value={ci.text || ""}
                    onChange={(e) => onCanvasChange(canvasItems.map((c) => c.id === ci.id ? { ...c, text: e.target.value } : c))}
                    onBlur={() => setEditing(null)}
                    onKeyDown={(e) => { if (e.key === "Escape") setEditing(null); }} />
                ) : (
                  <div className="canvas-text-display">{ci.text || "Text"}</div>
                )}
                {isSel && <div className="canvas-resize" onMouseDown={(e) => handleResizeMouseDown(e, ci.id)} />}
              </div>
            );
          }

          const src = getItemSrc(ci.file || "");
          const item = getItemType(ci.file || "");
          if (!src) return null;

          return (
            <div key={ci.id} className={`canvas-item ${isSel ? "selected" : ""}`}
              style={{ left: pos.x, top: pos.y, width: pos.w, height: pos.h }}
              onMouseDown={(e) => handleItemMouseDown(e, ci.id)}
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
              {isSel && <div className="canvas-resize" onMouseDown={(e) => handleResizeMouseDown(e, ci.id)} />}
            </div>
          );
        })}
      </div>

      {marqueeRect && marqueeRect.width > 5 && (
        <div className="canvas-marquee" style={marqueeRect} />
      )}

      {/* File panel */}
      {panelOpen && (
        <div className="canvas-file-panel">
          <div className="canvas-file-panel-header">Files</div>
          <div className="canvas-file-panel-list">
            {allFiles.map((f) => {
              const onCanvas = canvasItems.some((ci) => ci.file === f.name);
              return (
                <div key={f.name} className={`canvas-file-panel-item ${onCanvas ? "on-canvas" : ""}`}
                  onClick={() => !onCanvas && addFileToCanvas(f.name)}>
                  <div className="canvas-file-panel-thumb">
                    {f.isImage ? <img src={f.src} alt="" /> : <span style={{ fontSize: "1.2rem" }}>▶</span>}
                  </div>
                  <span className="canvas-file-panel-name">{f.name}</span>
                  {onCanvas && <span className="canvas-file-panel-badge">✓</span>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="canvas-zoom" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} style={{ cursor: "pointer" }} title="Click to reset">
        {Math.round(zoom * 100)}%
      </div>

      {lightboxIdx !== null && (
        <ImageLightbox images={imageSrcs} currentIndex={lightboxIdx} onClose={() => setLightboxIdx(null)} onNavigate={setLightboxIdx} />
      )}
    </div>
  );
}
