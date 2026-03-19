import { useState, useEffect } from "react";
import { parse } from "yaml";
import { marked } from "marked";
import { convertFileSrc } from "@tauri-apps/api/core";
import { useAppStore } from "../../store";
import * as ipc from "../../ipc";
import { MetadataLinks, MetadataDetails, MetadataDates } from "./MetadataBar";
import { BacklinksSection } from "./BacklinksSection";
import { LinkCard } from "./LinkCard";
import { ImageLightbox } from "../../components/ImageLightbox";
import { FileIcon } from "../../components/FileIcon";

const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "gif", "svg", "webp"]);
const VIDEO_EXTS = new Set(["mp4", "mov", "webm"]);

type ViewTab = "gallery" | "document";

function parseFrontmatter(content: string): { frontmatter: Record<string, unknown>; body: string } {
  const match = content.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) return { frontmatter: {}, body: content };
  try { return { frontmatter: parse(match[1]) || {}, body: match[2] }; }
  catch { return { frontmatter: {}, body: content }; }
}

function resolveUrl(filename: string, vaultPath: string, projectName: string): string {
  return convertFileSrc(`${vaultPath}/${projectName}/${filename}`);
}

function preprocessMarkdown(md: string, vaultPath: string, projectName: string): string {
  let out = md;

  // Video links → <video> tags
  out = out.replace(/\[▶\s*([^\]]+)\]\(([^)]+)\)/g, (_m, _text, src) => {
    if (src.startsWith("http")) return `<video src="${src}" controls style="width:100%;border-radius:8px;margin:16px 0;background:#111"></video>`;
    const url = resolveUrl(src, vaultPath, projectName);
    return `<video src="${url}" controls style="width:100%;border-radius:8px;margin:16px 0;background:#111"></video>`;
  });

  // File attachment links → styled chips
  out = out.replace(/\[📎\s*([^\]]+)\]\(([^)]+)\)/g, (_m, text) => {
    return `<span style="display:inline-flex;align-items:center;gap:4px;padding:4px 12px;background:#252525;border-radius:6px;font-size:12px;color:#aaa">📎 ${text}</span>`;
  });

  // Images → resolve local paths
  out = out.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_m, alt, src) => {
    if (src.startsWith("http") || src.startsWith("data:")) return _m;
    const url = resolveUrl(src, vaultPath, projectName);
    return `![${alt}](${url})`;
  });

  // Project links → clickable spans (before marked processes them)
  out = out.replace(/\[([^\]]+)\]\(\.\.\/([^)]+)\)/g, (_m, text, folder) => {
    return `<span class="project-link" data-folder="${folder}">${text}</span>`;
  });

  return out;
}

export function View() {
  const vaultPath = useAppStore((s) => s.vaultPath)!;
  const currentProject = useAppStore((s) => s.currentProject)!;
  const goHome = useAppStore((s) => s.goHome);
  const openProject = useAppStore((s) => s.openProject);
  const project = useAppStore((s) => s.projects.find((p) => p.folder_name === currentProject));

  const [body, setBody] = useState("");
  const [frontmatter, setFrontmatter] = useState<Record<string, unknown>>({});
  const [loaded, setLoaded] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [tab, setTab] = useState<ViewTab>("document");
  const [renderedHtml, setRenderedHtml] = useState("");

  useEffect(() => {
    ipc.readReadme(vaultPath, currentProject).then((content) => {
      const { frontmatter: fm, body: b } = parseFrontmatter(content);
      setFrontmatter(fm);
      setBody(b);
      setLoaded(true);
    }).catch(console.error);
  }, [vaultPath, currentProject]);

  // Render markdown
  useEffect(() => {
    if (!loaded) return;
    const processed = preprocessMarkdown(body, vaultPath, currentProject);
    const result = marked.parse(processed, { breaks: true });
    if (result instanceof Promise) {
      result.then(setRenderedHtml);
    } else {
      setRenderedHtml(result);
    }
  }, [body, loaded, vaultPath, currentProject]);

  // Project link clicks
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      const el = (e.target as HTMLElement).closest(".project-link") as HTMLElement | null;
      if (el?.dataset.folder) openProject(el.dataset.folder, "doc");
    }
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, [openProject]);

  if (!loaded) {
    return <div className="empty-state" style={{ height: "100vh" }}>Loading...</div>;
  }

  const status = (frontmatter.status as string) || "draft";
  const tags = (frontmatter.tags as string[]) || [];
  const featured = (frontmatter.featured as string[]) || [];
  const featuredUrls = (frontmatter.featuredUrls as string[]) || [];

  const galleryItems = featured.map((name) => {
    const ext = name.split(".").pop()?.toLowerCase() || "";
    return {
      name, ext,
      isImage: IMAGE_EXTS.has(ext),
      isVideo: VIDEO_EXTS.has(ext),
      src: resolveUrl(name, vaultPath, currentProject),
    };
  });
  const imageItems = galleryItems.filter((i) => i.isImage);
  const imageSrcs = imageItems.map((i) => i.src);
  const hasGallery = galleryItems.length > 0 || featuredUrls.length > 0;

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", background: "var(--bg)", overflow: "hidden" }}>
      <div className="topbar">
        <div className="topbar-left">
          <button className="back-btn" onClick={goHome}>← Back</button>
          <span className="title">{project?.title || currentProject}</span>
        </div>
        <div className="topbar-right">
          {hasGallery && (
            <div className="toggle-group">
              <button className={tab === "document" ? "active" : ""} onClick={() => setTab("document")}>Document</button>
              <button className={tab === "gallery" ? "active" : ""} onClick={() => setTab("gallery")}>Gallery</button>
            </div>
          )}
          <div className="toggle-group">
            <button onClick={() => openProject(currentProject, "edit")}>Edit</button>
            <button className="active">View</button>
          </div>
        </div>
      </div>

      <MetadataLinks urls={featuredUrls} />
            <MetadataDetails status={status} tags={tags} />
            <MetadataDates date={project?.date || null} updated={project?.updated || null} />

      <div style={{ flex: 1, overflowY: "auto" }}>
        {tab === "gallery" ? (
          <div style={{ padding: 24 }}>
            {galleryItems.length > 0 && (
              <div className={`gallery ${galleryItems.length === 1 ? "cols-1" : galleryItems.length === 2 ? "cols-2" : "cols-3"}`}>
                {galleryItems.map((item) => (
                  <div key={item.name} className="item">
                    {item.isImage ? (
                      <img src={item.src} alt={item.name} loading="lazy" onClick={() => setLightboxIdx(imageItems.indexOf(item))} />
                    ) : item.isVideo ? (
                      <video src={item.src} controls style={{ width: "100%", height: 240, background: "var(--bg)" }} />
                    ) : (
                      <div style={{ height: 240, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8 }}>
                        <FileIcon extension={item.ext} />
                        <span style={{ fontSize: "0.923rem", color: "var(--text-muted)" }}>{item.name}</span>
                      </div>
                    )}
                    <div className="caption">{item.name}</div>
                  </div>
                ))}
              </div>
            )}
            {featuredUrls.length > 0 && (
              <div style={{ marginTop: galleryItems.length > 0 ? 24 : 0 }}>
                {featuredUrls.map((url) => <LinkCard key={url} url={url} />)}
              </div>
            )}
          </div>
        ) : (
          <div className="view-content" dangerouslySetInnerHTML={{ __html: renderedHtml }} />
        )}
        {tab === "document" && (
          <div className="view-content"><BacklinksSection projectName={currentProject} /></div>
        )}
      </div>

      {lightboxIdx !== null && (
        <ImageLightbox images={imageSrcs} currentIndex={lightboxIdx} onClose={() => setLightboxIdx(null)} onNavigate={setLightboxIdx} />
      )}
    </div>
  );
}
