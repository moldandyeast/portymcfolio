import { useState, useEffect } from "react";
import { parse } from "yaml";
import { marked } from "marked";
import { useAppStore } from "../../store";
import * as ipc from "../../ipc";
import { getFileUrl } from "../../hooks/useFileUrl";
import { MetadataBar } from "./MetadataBar";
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

async function renderMarkdown(md: string, fileUrls: Map<string, string>): Promise<string> {
  // Pre-process: resolve local file references
  let processed = md;

  // Convert video links [▶ file.mov](file.mov) to <video> tags
  processed = processed.replace(/\[▶\s*([^\]]+)\]\(([^)]+)\)/g, (_m, _text, src) => {
    const url = fileUrls.get(src) || "";
    if (url) return `<video src="${url}" controls style="width:100%;border-radius:8px;margin:16px 0;background:#111"></video>`;
    return `<em>[Video: ${src}]</em>`;
  });

  // Convert file links [📎 file.pdf](file.pdf) to styled links
  processed = processed.replace(/\[📎\s*([^\]]+)\]\(([^)]+)\)/g, (_m, text, _src) => {
    return `<span style="display:inline-flex;align-items:center;gap:4px;padding:4px 12px;background:#252525;border-radius:6px;font-size:12px;color:#aaa">📎 ${text}</span>`;
  });

  // Resolve image paths to data URLs
  processed = processed.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_m, alt, src) => {
    if (src.startsWith("http") || src.startsWith("data:")) return _m;
    const url = fileUrls.get(src);
    if (url) return `![${alt}](${url})`;
    return `![${alt || src}](${src})`;
  });

  // Convert project links to clickable spans
  processed = processed.replace(/\[([^\]]+)\]\(\.\.\/([^)]+)\)/g, (_m, text, folder) => {
    return `<span class="project-link" data-folder="${folder}">${text}</span>`;
  });

  // Use marked for proper markdown rendering
  const html = await marked.parse(processed, { breaks: true });
  return html;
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
  const [fileUrls, setFileUrls] = useState<Map<string, string>>(new Map());
  const [renderedHtml, setRenderedHtml] = useState("");

  // Load readme
  useEffect(() => {
    ipc.readReadme(vaultPath, currentProject).then((content) => {
      const { frontmatter: fm, body: b } = parseFrontmatter(content);
      setFrontmatter(fm);
      setBody(b);
      setLoaded(true);
    }).catch(console.error);
  }, [vaultPath, currentProject]);

  // Load file data URLs
  useEffect(() => {
    if (!loaded) return;
    const featured = (frontmatter.featured as string[]) || [];

    // Extract all file references from body
    const refs: string[] = [];
    const imgRe = /!\[[^\]]*\]\(([^)]+)\)/g;
    const vidRe = /\[▶\s*[^\]]+\]\(([^)]+)\)/g;
    const fileRe = /\[📎\s*[^\]]+\]\(([^)]+)\)/g;
    let m;
    for (const re of [imgRe, vidRe, fileRe]) {
      while ((m = re.exec(body)) !== null) {
        if (!m[1].startsWith("http")) refs.push(m[1]);
      }
    }

    const allFiles = [...new Set([...featured, ...refs])];
    if (allFiles.length === 0) { setFileUrls(new Map()); return; }

    Promise.all(
      allFiles.map(async (name) => {
        try { return [name, await getFileUrl(vaultPath, currentProject, name)] as [string, string]; }
        catch { return null; }
      })
    ).then((results) => {
      const map = new Map<string, string>();
      results.forEach((r) => { if (r) map.set(r[0], r[1]); });
      setFileUrls(map);
    });
  }, [loaded, body, frontmatter, vaultPath, currentProject]);

  // Render markdown when body or fileUrls change
  useEffect(() => {
    if (!body && !loaded) return;
    renderMarkdown(body, fileUrls).then(setRenderedHtml);
  }, [body, fileUrls, loaded]);

  // Project link clicks
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      const el = (e.target as HTMLElement).closest(".project-link") as HTMLElement | null;
      if (el?.dataset.folder) openProject(el.dataset.folder, "view");
    }
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, [openProject]);

  if (!loaded) {
    return <div className="empty-state" style={{ height: "100vh" }}>Loading...</div>;
  }

  const status = (frontmatter.status as string) || "draft";
  const tags = (frontmatter.tags as string[]) || [];
  const links = (frontmatter.links as string[]) || [];
  const featured = (frontmatter.featured as string[]) || [];
  const featuredUrls = (frontmatter.featuredUrls as string[]) || [];

  const galleryItems = featured.map((name) => {
    const ext = name.split(".").pop()?.toLowerCase() || "";
    return { name, ext, isImage: IMAGE_EXTS.has(ext), isVideo: VIDEO_EXTS.has(ext), src: fileUrls.get(name) || "" };
  });
  const imageItems = galleryItems.filter((i) => i.isImage && i.src);
  const imageSrcs = imageItems.map((i) => i.src);
  const hasGallery = galleryItems.length > 0 || featuredUrls.length > 0;

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", background: "#1a1a1a", overflow: "hidden" }}>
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
            <button onClick={() => openProject(currentProject, "editor")}>Edit</button>
            <button className="active">View</button>
          </div>
        </div>
      </div>

      <MetadataBar status={status} tags={tags} date={project?.date || null} updated={project?.updated || null} links={links} urls={featuredUrls} />

      <div style={{ flex: 1, overflowY: "auto" }}>
        {tab === "gallery" ? (
          <div style={{ padding: 24 }}>
            {galleryItems.length > 0 && (
              <div className={`gallery ${galleryItems.length === 1 ? "cols-1" : galleryItems.length === 2 ? "cols-2" : "cols-3"}`}>
                {galleryItems.map((item) => (
                  <div key={item.name} className="item">
                    {item.isImage && item.src ? (
                      <img src={item.src} alt={item.name} onClick={() => setLightboxIdx(imageItems.indexOf(item))} />
                    ) : item.isVideo && item.src ? (
                      <video src={item.src} controls style={{ width: "100%", height: 240, background: "#111" }} />
                    ) : (
                      <div style={{ height: 240, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8 }}>
                        <FileIcon extension={item.ext} />
                        <span style={{ fontSize: 12, color: "#888" }}>{item.name}</span>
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
          <div className="view-content">
            <BacklinksSection projectName={currentProject} />
          </div>
        )}
      </div>

      {lightboxIdx !== null && (
        <ImageLightbox
          images={imageSrcs}
          currentIndex={lightboxIdx}
          onClose={() => setLightboxIdx(null)}
          onNavigate={setLightboxIdx}
        />
      )}
    </div>
  );
}
