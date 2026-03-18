import { useState, useEffect } from "react";
import { parse } from "yaml";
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

function renderMarkdown(md: string, imageUrls: Map<string, string>): string {
  let html = md
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_m, alt, src) => {
      // Resolve from loaded data URLs or keep as-is for http
      const resolved = src.startsWith("http") ? src : (imageUrls.get(src) || "");
      if (!resolved) return `<em>[Image: ${alt || src}]</em>`;
      return `<img src="${resolved}" alt="${alt}" />`;
    })
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, text, href) => {
      if (href.startsWith("../")) {
        return `<span class="project-link" data-folder="${href.replace("../", "")}">${text}</span>`;
      }
      return `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`;
    })
    .replace(/^---$/gm, '<hr />')
    .replace(/^> (.+)$/gm, '<blockquote>$1</blockquote>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/\n\n+/g, '</p><p>')
    .replace(/\n/g, '<br />');
  html = html.replace(/((?:<li>.*?<\/li>\s*(?:<br \/>)?)+)/g, '<ul>$1</ul>');
  return `<p>${html}</p>`;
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

  // Load readme
  useEffect(() => {
    ipc.readReadme(vaultPath, currentProject).then((content) => {
      const { frontmatter: fm, body: b } = parseFrontmatter(content);
      setFrontmatter(fm);
      setBody(b);
      setLoaded(true);
    }).catch(console.error);
  }, [vaultPath, currentProject]);

  // Load file data URLs for featured files + images referenced in markdown
  useEffect(() => {
    if (!loaded) return;
    const featured = (frontmatter.featured as string[]) || [];

    // Extract image filenames from markdown body
    const mdImages: string[] = [];
    const imgRe = /!\[[^\]]*\]\(([^)]+)\)/g;
    let match;
    while ((match = imgRe.exec(body)) !== null) {
      const src = match[1];
      if (!src.startsWith("http")) mdImages.push(src);
    }

    const allFiles = [...new Set([...featured, ...mdImages])];
    if (allFiles.length === 0) return;

    Promise.all(
      allFiles.map(async (name) => {
        try {
          const url = await getFileUrl(vaultPath, currentProject, name);
          return [name, url] as [string, string];
        } catch {
          return null;
        }
      })
    ).then((results) => {
      const map = new Map<string, string>();
      results.forEach((r) => { if (r) map.set(r[0], r[1]); });
      setFileUrls(map);
    });
  }, [loaded, body, frontmatter, vaultPath, currentProject]);

  // Project link click handler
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
          <div className="view-content">
            <div dangerouslySetInnerHTML={{ __html: renderMarkdown(body, fileUrls) }} />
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
