import { useState, useEffect } from "react";
import { parse } from "yaml";
import { convertFileSrc } from "@tauri-apps/api/core";
import { useAppStore } from "../../store";
import * as ipc from "../../ipc";
import { MetadataBar } from "./MetadataBar";
import { BacklinksSection } from "./BacklinksSection";
import { LinkCard } from "./LinkCard";
import { ImageLightbox } from "../../components/ImageLightbox";
import { FileIcon } from "../../components/FileIcon";

const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "gif", "svg", "webp"]);
const VIDEO_EXTS = new Set(["mp4", "mov", "webm"]);

function parseFrontmatter(content: string): { frontmatter: Record<string, unknown>; body: string } {
  const match = content.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) return { frontmatter: {}, body: content };
  try {
    const fm = parse(match[1]) || {};
    return { frontmatter: fm, body: match[2] };
  } catch {
    return { frontmatter: {}, body: content };
  }
}

// Simple markdown to HTML — no heavy unified pipeline, just handle the basics
function renderMarkdown(md: string, vaultPath: string, projectName: string): string {
  let html = md
    // Headings
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    // Bold & italic
    .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    // Inline code
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    // Images — resolve relative paths
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_m, alt, src) => {
      const resolved = src.startsWith("http") ? src : convertFileSrc(`${vaultPath}/${projectName}/${src}`);
      return `<img src="${resolved}" alt="${alt}" />`;
    })
    // Links — project links vs external
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, text, href) => {
      if (href.startsWith("../")) {
        return `<span class="project-link" data-folder="${href.replace("../", "")}">${text}</span>`;
      }
      return `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`;
    })
    // Horizontal rules
    .replace(/^---$/gm, '<hr />')
    // Blockquotes
    .replace(/^> (.+)$/gm, '<blockquote>$1</blockquote>')
    // Unordered lists
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    // Line breaks into paragraphs
    .replace(/\n\n+/g, '</p><p>')
    .replace(/\n/g, '<br />');

  // Wrap consecutive <li> in <ul>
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

  useEffect(() => {
    ipc.readReadme(vaultPath, currentProject).then((content) => {
      const { frontmatter: fm, body: b } = parseFrontmatter(content);
      setFrontmatter(fm);
      setBody(b);
      setLoaded(true);
    }).catch(console.error);
  }, [vaultPath, currentProject]);

  // Handle project link clicks
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      const el = (e.target as HTMLElement).closest(".project-link") as HTMLElement | null;
      if (el) {
        const folder = el.dataset.folder;
        if (folder) openProject(folder, "view");
      }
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

  // Build gallery items from featured files
  const galleryItems = featured.map((name) => {
    const ext = name.split(".").pop()?.toLowerCase() || "";
    const isImage = IMAGE_EXTS.has(ext);
    const isVideo = VIDEO_EXTS.has(ext);
    const src = convertFileSrc(`${vaultPath}/${currentProject}/${name}`);
    return { name, ext, isImage, isVideo, src };
  });
  const imageItems = galleryItems.filter((i) => i.isImage);
  const imageSrcs = imageItems.map((i) => i.src);

  const renderedHtml = renderMarkdown(body, vaultPath, currentProject);

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", background: "#1a1a1a", overflow: "hidden" }}>
      <div className="topbar">
        <div className="topbar-left">
          <button className="back-btn" onClick={goHome}>← Back</button>
          <span className="title">{project?.title || currentProject}</span>
        </div>
        <div className="topbar-right">
          <div className="toggle-group">
            <button onClick={() => openProject(currentProject, "editor")}>Edit</button>
            <button className="active">View</button>
          </div>
        </div>
      </div>

      <MetadataBar status={status} tags={tags} date={project?.date || null} updated={project?.updated || null} links={links} urls={featuredUrls} />

      <div style={{ flex: 1, overflowY: "auto" }}>
        {/* Gallery — starred files */}
        {galleryItems.length > 0 && (
          <div style={{ padding: "20px 24px", borderBottom: "1px solid #222" }}>
            <div className={`gallery ${galleryItems.length === 1 ? "cols-1" : galleryItems.length === 2 ? "cols-2" : "cols-3"}`}>
              {galleryItems.map((item) => (
                <div key={item.name} className="item">
                  {item.isImage ? (
                    <img
                      src={item.src}
                      alt={item.name}
                      loading="lazy"
                      onClick={() => setLightboxIdx(imageItems.indexOf(item))}
                    />
                  ) : item.isVideo ? (
                    <video src={item.src} controls style={{ width: "100%", height: 200, background: "#111" }} />
                  ) : (
                    <div style={{ height: 200, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8 }}>
                      <FileIcon extension={item.ext} />
                    </div>
                  )}
                  <div className="caption">{item.name}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Starred URLs */}
        {featuredUrls.length > 0 && (
          <div style={{ padding: "16px 24px", borderBottom: "1px solid #222" }}>
            {featuredUrls.map((url) => (
              <LinkCard key={url} url={url} />
            ))}
          </div>
        )}

        {/* Rendered markdown */}
        <div className="view-content">
          <div dangerouslySetInnerHTML={{ __html: renderedHtml }} />
          <BacklinksSection projectName={currentProject} />
        </div>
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
