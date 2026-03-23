import { useState, useRef, useEffect, useCallback } from "react";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { ImageLightbox } from "../../components/ImageLightbox";
import * as ipc from "../../ipc";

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
  vaultPath: string;
  projectName: string;
  onFilesAdded?: () => void;
}

let idCounter = 0;
function newId(): string { return `ci-${Date.now()}-${idCounter++}`; }

export function CanvasView({ items, allFiles, canvasItems, onCanvasChange, vaultPath, projectName, onFilesAdded }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<string | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);

  // Drag state as ref (no re-renders during drag)
  const dragRef = useRef<{
    type: "item" | "resize" | "pan" | "marquee";
    startX: number; startY: number;
    ids?: string[];
    origins?: Map<string, { x: number; y: number }>;
    origSize?: { w: number; h: number };
    resizeId?: string;
    origPan?: { x: number; y: number };
  } | null>(null);

  const [dragDelta, setDragDelta] = useState<{ dx: number; dy: number } | null>(null);
  const [resizeDelta, setResizeDelta] = useState<{ dw: number; dh: number } | null>(null);
  const [marqueeRect, setMarqueeRect] = useState<{ left: number; top: number; width: number; height: number } | null>(null);

  const getItemSrc = useCallback((file: string) => {
    return allFiles.find((i) => i.name === file)?.src || items.find((i) => i.name === file)?.src || "";
  }, [allFiles, items]);
  const getItemType = useCallback((file: string) => {
    return allFiles.find((i) => i.name === file) || items.find((i) => i.name === file);
  }, [allFiles, items]);
  const imageSrcs = allFiles.filter((i) => i.isImage).map((i) => i.src);

  // Refs for values used in drop handler (avoids re-subscribing on every change)
  const canvasItemsRef = useRef(canvasItems);
  const onCanvasChangeRef = useRef(onCanvasChange);
  const onFilesAddedRef = useRef(onFilesAdded);
  const panRef = useRef(pan);
  const zoomRef = useRef(zoom);
  canvasItemsRef.current = canvasItems;
  onCanvasChangeRef.current = onCanvasChange;
  onFilesAddedRef.current = onFilesAdded;
  panRef.current = pan;
  zoomRef.current = zoom;

  // Handle native file drops from Finder — subscribe once per project
  useEffect(() => {
    let cancelled = false;
    let unlisten: (() => void) | null = null;
    getCurrentWebviewWindow().onDragDropEvent(async (event) => {
      if (cancelled) return;
      if (event.payload.type === "drop" && event.payload.paths.length > 0) {
        try {
          const copied = await ipc.copyFilesToProject(vaultPath, projectName, event.payload.paths);
          if (cancelled) return;
          if (copied.length > 0) {
            const rect = containerRef.current?.getBoundingClientRect();
            const cx = rect ? (rect.width / 2 - panRef.current.x) / zoomRef.current : 200;
            const cy = rect ? (rect.height / 2 - panRef.current.y) / zoomRef.current : 200;
            const newItems: CanvasItem[] = copied.map((name, i) => ({
              id: newId(),
              type: "media" as const,
              file: name,
              x: cx - 200 + (i % 3) * 220,
              y: cy - 150 + Math.floor(i / 3) * 180,
              w: 400,
              h: 300,
            }));
            onCanvasChangeRef.current([...canvasItemsRef.current, ...newItems]);
            onFilesAddedRef.current?.();
          }
        } catch (err) {
          console.error("Failed to drop files onto canvas:", err);
        }
      }
    }).then((fn) => {
      if (cancelled) fn(); // Already cleaned up — immediately unsubscribe
      else unlisten = fn;
    });
    return () => { cancelled = true; unlisten?.(); };
  }, [vaultPath, projectName]);

  // Global pointer handlers
  function onPointerDownBg(e: React.PointerEvent) {
    if (e.button !== 0) return;
    setSelected(new Set());
    setEditing(null);
    if (e.shiftKey) {
      // Marquee
      dragRef.current = { type: "marquee", startX: e.clientX, startY: e.clientY };
    } else {
      // Pan
      dragRef.current = { type: "pan", startX: e.clientX, startY: e.clientY, origPan: { ...pan } };
    }
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }

  function onPointerMoveBg(e: React.PointerEvent) {
    const d = dragRef.current;
    if (!d) return;
    if (d.type === "pan" && d.origPan) {
      setPan({ x: d.origPan.x + (e.clientX - d.startX), y: d.origPan.y + (e.clientY - d.startY) });
    }
    if (d.type === "marquee") {
      const x1 = Math.min(d.startX, e.clientX), y1 = Math.min(d.startY, e.clientY);
      setMarqueeRect({ left: x1, top: y1, width: Math.abs(e.clientX - d.startX), height: Math.abs(e.clientY - d.startY) });
    }
  }

  function onPointerUpBg(e: React.PointerEvent) {
    const d = dragRef.current;
    if (d?.type === "marquee") {
      const rect = containerRef.current?.getBoundingClientRect();
      if (rect && Math.abs(e.clientX - d.startX) > 5) {
        const x1 = Math.min(d.startX, e.clientX), y1 = Math.min(d.startY, e.clientY);
        const x2 = Math.max(d.startX, e.clientX), y2 = Math.max(d.startY, e.clientY);
        const newSel = new Set<string>();
        canvasItems.forEach((ci) => {
          const sx = ci.x * zoom + pan.x + rect.left;
          const sy = ci.y * zoom + pan.y + rect.top;
          if (sx + ci.w * zoom > x1 && sx < x2 && sy + ci.h * zoom > y1 && sy < y2) newSel.add(ci.id);
        });
        setSelected(newSel);
      }
      setMarqueeRect(null);
    }
    dragRef.current = null;
  }

  // Item drag — uses pointer capture on the item itself
  function onPointerDownItem(e: React.PointerEvent, id: string) {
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
    const origins = new Map<string, { x: number; y: number }>();
    ids.forEach((i) => { const c = canvasItems.find((ci) => ci.id === i); if (c) origins.set(i, { x: c.x, y: c.y }); });

    dragRef.current = { type: "item", startX: e.clientX, startY: e.clientY, ids, origins };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }

  function onPointerMoveItem(e: React.PointerEvent) {
    const d = dragRef.current;
    if (!d || d.type !== "item") return;
    const dx = (e.clientX - d.startX) / zoom;
    const dy = (e.clientY - d.startY) / zoom;
    setDragDelta({ dx, dy });
  }

  function onPointerUpItem(e: React.PointerEvent) {
    const d = dragRef.current;
    if (!d || d.type !== "item" || !d.ids || !d.origins) { dragRef.current = null; return; }
    const dx = (e.clientX - d.startX) / zoom;
    const dy = (e.clientY - d.startY) / zoom;
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
      onCanvasChange(canvasItems.map((ci) => {
        const orig = d.origins!.get(ci.id);
        if (!orig) return ci;
        return { ...ci, x: orig.x + dx, y: orig.y + dy };
      }));
    }
    setDragDelta(null);
    dragRef.current = null;
  }

  // Resize
  function onPointerDownResize(e: React.PointerEvent, id: string) {
    e.stopPropagation();
    const ci = canvasItems.find((c) => c.id === id);
    if (!ci) return;
    dragRef.current = { type: "resize", startX: e.clientX, startY: e.clientY, resizeId: id, origSize: { w: ci.w, h: ci.h } };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }

  function onPointerMoveResize(e: React.PointerEvent) {
    const d = dragRef.current;
    if (!d || d.type !== "resize") return;
    setResizeDelta({ dw: (e.clientX - d.startX) / zoom, dh: (e.clientY - d.startY) / zoom });
  }

  function onPointerUpResize(e: React.PointerEvent) {
    const d = dragRef.current;
    if (!d || d.type !== "resize" || !d.resizeId || !d.origSize) { dragRef.current = null; return; }
    const dw = (e.clientX - d.startX) / zoom;
    const dh = (e.clientY - d.startY) / zoom;
    onCanvasChange(canvasItems.map((ci) =>
      ci.id === d.resizeId ? { ...ci, w: Math.max(60, d.origSize!.w + dw), h: Math.max(30, d.origSize!.h + dh) } : ci
    ));
    setResizeDelta(null);
    dragRef.current = null;
  }

  // Zoom at cursor
  function handleWheel(e: React.WheelEvent) {
    e.preventDefault();
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = e.clientX - rect.left, my = e.clientY - rect.top;
    const factor = e.deltaY > 0 ? 0.92 : 1.08;
    const nz = Math.min(Math.max(zoom * factor, 0.1), 5);
    setPan({ x: mx - (mx - pan.x) * (nz / zoom), y: my - (my - pan.y) * (nz / zoom) });
    setZoom(nz);
  }

  // Keyboard
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (editing !== null) return;
      if ((e.key === "Delete" || e.key === "Backspace") && selected.size > 0) {
        onCanvasChange(canvasItems.filter((ci) => !selected.has(ci.id)));
        setSelected(new Set());
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "a") { e.preventDefault(); setSelected(new Set(canvasItems.map((ci) => ci.id))); }
      if ((e.metaKey || e.ctrlKey) && e.key === "d" && selected.size > 0) {
        e.preventDefault();
        const dupes = canvasItems.filter((ci) => selected.has(ci.id)).map((ci) => ({ ...ci, id: newId(), x: ci.x + 20, y: ci.y + 20 }));
        onCanvasChange([...canvasItems, ...dupes]);
        setSelected(new Set(dupes.map((d) => d.id)));
      }
      const nudge = e.shiftKey ? 10 : 1;
      if (e.key === "ArrowLeft" && selected.size) { e.preventDefault(); onCanvasChange(canvasItems.map((ci) => selected.has(ci.id) ? { ...ci, x: ci.x - nudge } : ci)); }
      if (e.key === "ArrowRight" && selected.size) { e.preventDefault(); onCanvasChange(canvasItems.map((ci) => selected.has(ci.id) ? { ...ci, x: ci.x + nudge } : ci)); }
      if (e.key === "ArrowUp" && selected.size) { e.preventDefault(); onCanvasChange(canvasItems.map((ci) => selected.has(ci.id) ? { ...ci, y: ci.y - nudge } : ci)); }
      if (e.key === "ArrowDown" && selected.size) { e.preventDefault(); onCanvasChange(canvasItems.map((ci) => selected.has(ci.id) ? { ...ci, y: ci.y + nudge } : ci)); }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [selected, editing, canvasItems, onCanvasChange]);

  function addText() {
    const rect = containerRef.current?.getBoundingClientRect();
    const cx = rect ? (rect.width / 2 - pan.x) / zoom : 200;
    const cy = rect ? (rect.height / 2 - pan.y) / zoom : 200;
    const id = newId();
    onCanvasChange([...canvasItems, { id, type: "text", text: "Text", x: cx - 100, y: cy - 20, w: 200, h: 40 }]);
    setSelected(new Set([id]));
    setEditing(id);
  }

  function addFileToCanvas(fileName: string) {
    if (canvasItems.some((ci) => ci.file === fileName)) return;
    const rect = containerRef.current?.getBoundingClientRect();
    const cx = rect ? (rect.width / 2 - pan.x) / zoom : 200;
    const cy = rect ? (rect.height / 2 - pan.y) / zoom : 200;
    const id = newId();
    onCanvasChange([...canvasItems, { id, type: "media", file: fileName, x: cx - 200, y: cy - 150, w: 400, h: 300 }]);
    setSelected(new Set([id]));
  }

  function fitAll() {
    if (canvasItems.length === 0) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    canvasItems.forEach((ci) => { minX = Math.min(minX, ci.x); minY = Math.min(minY, ci.y); maxX = Math.max(maxX, ci.x + ci.w); maxY = Math.max(maxY, ci.y + ci.h); });
    const nz = Math.min(rect.width / (maxX - minX + 120), rect.height / (maxY - minY + 120), 2);
    setPan({ x: (rect.width - (maxX - minX) * nz) / 2 - minX * nz, y: (rect.height - (maxY - minY) * nz) / 2 - minY * nz });
    setZoom(nz);
  }

  // Compute render position
  function renderX(ci: CanvasItem) {
    if (dragDelta && dragRef.current?.origins?.has(ci.id)) {
      const orig = dragRef.current.origins.get(ci.id)!;
      return orig.x + dragDelta.dx;
    }
    return ci.x;
  }
  function renderY(ci: CanvasItem) {
    if (dragDelta && dragRef.current?.origins?.has(ci.id)) {
      const orig = dragRef.current.origins.get(ci.id)!;
      return orig.y + dragDelta.dy;
    }
    return ci.y;
  }
  function renderW(ci: CanvasItem) {
    if (resizeDelta && dragRef.current?.resizeId === ci.id && dragRef.current.origSize) {
      return Math.max(60, dragRef.current.origSize.w + resizeDelta.dw);
    }
    return ci.w;
  }
  function renderH(ci: CanvasItem) {
    if (resizeDelta && dragRef.current?.resizeId === ci.id && dragRef.current.origSize) {
      return Math.max(30, dragRef.current.origSize.h + resizeDelta.dh);
    }
    return ci.h;
  }

  const gridSize = 40 * zoom;

  return (
    <div ref={containerRef} className="canvas-container" onWheel={handleWheel}
      onPointerDown={onPointerDownBg} onPointerMove={onPointerMoveBg} onPointerUp={onPointerUpBg}>

      <div className="canvas-toolbar">
        <button onClick={addText}>+ Text</button>
        <button onClick={() => setPanelOpen(!panelOpen)}>{panelOpen ? "Hide Files" : "Files"}</button>
      </div>

      <div className="canvas-grid" style={{ backgroundSize: `${gridSize}px ${gridSize}px`, backgroundPosition: `${pan.x % gridSize}px ${pan.y % gridSize}px` }} />

      <div className="canvas-world" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: "0 0" }}>
        {canvasItems.map((ci) => {
          const isSel = selected.has(ci.id);
          const isEdit = editing === ci.id;
          const x = renderX(ci), y = renderY(ci), w = renderW(ci), h = renderH(ci);

          if (ci.type === "text") {
            return (
              <div key={ci.id} className={`canvas-item canvas-text ${isSel ? "selected" : ""}`}
                style={{ left: x, top: y, width: w, minHeight: h }}
                onPointerDown={(e) => onPointerDownItem(e, ci.id)}
                onPointerMove={onPointerMoveItem} onPointerUp={onPointerUpItem}
                onDoubleClick={(e) => { e.stopPropagation(); setEditing(ci.id); }}>
                {isEdit ? (
                  <textarea autoFocus className="canvas-text-input" value={ci.text || ""}
                    onChange={(e) => onCanvasChange(canvasItems.map((c) => c.id === ci.id ? { ...c, text: e.target.value } : c))}
                    onBlur={() => setEditing(null)}
                    onKeyDown={(e) => { if (e.key === "Escape") setEditing(null); }} />
                ) : (
                  <div className="canvas-text-display">{ci.text || "Text"}</div>
                )}
                {isSel && <div className="canvas-resize" onPointerDown={(e) => onPointerDownResize(e, ci.id)} onPointerMove={onPointerMoveResize} onPointerUp={onPointerUpResize} />}
              </div>
            );
          }

          const src = getItemSrc(ci.file || "");
          const item = getItemType(ci.file || "");
          if (!src) return null;

          return (
            <div key={ci.id} className={`canvas-item ${isSel ? "selected" : ""}`}
              style={{ left: x, top: y, width: w, height: h }}
              onPointerDown={(e) => onPointerDownItem(e, ci.id)}
              onPointerMove={onPointerMoveItem} onPointerUp={onPointerUpItem}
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
              {isSel && <div className="canvas-resize" onPointerDown={(e) => onPointerDownResize(e, ci.id)} onPointerMove={onPointerMoveResize} onPointerUp={onPointerUpResize} />}
            </div>
          );
        })}
      </div>

      {marqueeRect && marqueeRect.width > 5 && <div className="canvas-marquee" style={marqueeRect} />}

      {/* Empty state */}
      {canvasItems.length === 0 && !panelOpen && (
        <div className="canvas-empty" onClick={() => setPanelOpen(true)}>
          <div style={{ fontSize: "2rem", marginBottom: 8, opacity: 0.3 }}>+</div>
          <div>Click to add files to your canvas</div>
          <div style={{ fontSize: "0.769rem", marginTop: 4, color: "var(--text-muted)" }}>Or use the Files button above</div>
        </div>
      )}

      {/* File drawer */}
      {panelOpen && (
        <div className="canvas-drawer">
          <div className="canvas-drawer-header">
            <span>Project Files</span>
            <button onClick={() => setPanelOpen(false)} style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: "1rem" }}>×</button>
          </div>
          <div className="canvas-drawer-list">
            {allFiles.map((f) => {
              const onCanvas = canvasItems.some((ci) => ci.file === f.name);
              return (
                <div key={f.name} className={`canvas-drawer-item ${onCanvas ? "on-canvas" : ""}`}
                  onClick={() => { addFileToCanvas(f.name); }}>
                  <div className="canvas-drawer-thumb">
                    {f.isImage ? <img src={f.src} alt="" /> : <span style={{ fontSize: "1rem", color: "var(--text-muted)" }}>▶</span>}
                  </div>
                  <div className="canvas-drawer-info">
                    <span className="canvas-drawer-name">{f.name}</span>
                    {onCanvas ? (
                      <span style={{ fontSize: "0.615rem", color: "var(--text-muted)" }}>on canvas</span>
                    ) : (
                      <span style={{ fontSize: "0.615rem", color: "var(--accent)" }}>click to add</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="canvas-zoom">
        <button onClick={fitAll} title="Fit all">Fit</button>
        <button onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} title="Reset to 100%">{Math.round(zoom * 100)}%</button>
      </div>

      {lightboxIdx !== null && (
        <ImageLightbox images={imageSrcs} currentIndex={lightboxIdx} onClose={() => setLightboxIdx(null)} onNavigate={setLightboxIdx} />
      )}
    </div>
  );
}
