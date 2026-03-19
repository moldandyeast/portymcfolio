import { useState, useEffect, useRef, useCallback } from "react";
import { parse, stringify } from "yaml";
import { useAppStore } from "../../store";
import * as ipc from "../../ipc";
import { IconArrowLeft, IconSidebarLeft, IconSidebarRight } from "../../components/Icons";

// Editor components
import { MarkdownEditor } from "../editor/MarkdownEditor";
import type { EditorHandle } from "../editor/MarkdownEditor";
import { FrontmatterBar } from "../editor/FrontmatterBar";
import { FilePanel } from "../editor/FilePanel";

// View components
import { MetadataBar } from "../view/MetadataBar";
import { BacklinksSection } from "../view/BacklinksSection";
import { LinkCard } from "../view/LinkCard";
import { ImageLightbox } from "../../components/ImageLightbox";
import { FileIcon } from "../../components/FileIcon";

import { marked } from "marked";
import { convertFileSrc } from "@tauri-apps/api/core";

const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "gif", "svg", "webp"]);
const VIDEO_EXTS = new Set(["mp4", "mov", "webm"]);

function parseFrontmatter(content: string): { frontmatter: Record<string, unknown>; body: string } {
  const match = content.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) return { frontmatter: {}, body: content };
  try { return { frontmatter: parse(match[1]) || {}, body: match[2] }; }
  catch { return { frontmatter: {}, body: content }; }
}

function serializeReadme(fm: Record<string, unknown>, body: string): string {
  return `---\n${stringify(fm, { lineWidth: 0 }).trim()}\n---\n${body}`;
}

function preprocessMarkdown(md: string, vaultPath: string, projectName: string): string {
  let out = md;
  out = out.replace(/\[▶\s*([^\]]+)\]\(([^)]+)\)/g, (_m, _t, src) => {
    const url = src.startsWith("http") ? src : convertFileSrc(`${vaultPath}/${projectName}/${src}`);
    return `<video src="${url}" controls style="width:100%;border-radius:8px;margin:16px 0;background:var(--bg)"></video>`;
  });
  out = out.replace(/\[📎\s*([^\]]+)\]\(([^)]+)\)/g, (_m, text) =>
    `<span style="display:inline-flex;align-items:center;gap:4px;padding:4px 12px;background:var(--bg-raised);border-radius:6px;font-size:0.923rem;color:var(--text-secondary)">📎 ${text}</span>`
  );
  out = out.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_m, alt, src) => {
    if (src.startsWith("http") || src.startsWith("data:")) return _m;
    return `![${alt}](${convertFileSrc(`${vaultPath}/${projectName}/${src}`)})`;
  });
  out = out.replace(/\[([^\]]+)\]\(\.\.\/([^)]+)\)/g, (_m, text, folder) =>
    `<span class="project-link" data-folder="${folder}">${text}</span>`
  );
  return out;
}

export function ProjectScreen() {
  const vaultPath = useAppStore((s) => s.vaultPath)!;
  const currentProject = useAppStore((s) => s.currentProject)!;
  const projectTab = useAppStore((s) => s.projectTab);
  const setProjectTab = useAppStore((s) => s.setProjectTab);
  const goHome = useAppStore((s) => s.goHome);
  const project = useAppStore((s) => s.projects.find((p) => p.folder_name === currentProject));

  const [body, setBody] = useState("");
  const [frontmatter, setFrontmatter] = useState<Record<string, unknown>>({});
  const [loaded, setLoaded] = useState(false);
  const [metaOpen, setMetaOpen] = useState(true);
  const [panelOpen, setPanelOpen] = useState(true);
  const [renderedHtml, setRenderedHtml] = useState("");
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const editorRef = useRef<EditorHandle>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fmRef = useRef(frontmatter);
  const projectRef = useRef(project);
  fmRef.current = frontmatter;
  projectRef.current = project;

  // Load README
  useEffect(() => {
    ipc.readReadme(vaultPath, currentProject).then((content) => {
      const { frontmatter: fm, body: b } = parseFrontmatter(content);
      setFrontmatter(fm);
      setBody(b);
      setLoaded(true);
    }).catch(console.error);
  }, [vaultPath, currentProject]);

  // Render markdown for doc tab
  useEffect(() => {
    if (!loaded || projectTab !== "doc") return;
    const processed = preprocessMarkdown(body, vaultPath, currentProject);
    const result = marked.parse(processed, { breaks: true });
    if (result instanceof Promise) result.then(setRenderedHtml);
    else setRenderedHtml(result);
  }, [body, loaded, vaultPath, currentProject, projectTab]);

  // Project link clicks
  useEffect(() => {
    const openProject = useAppStore.getState().openProject;
    function handleClick(e: MouseEvent) {
      const el = (e.target as HTMLElement).closest(".project-link") as HTMLElement | null;
      if (el?.dataset.folder) openProject(el.dataset.folder, "doc");
    }
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, []);

  const save = useCallback((fm: Record<string, unknown>, b: string) => {
    ipc.writeReadme(vaultPath, currentProject, serializeReadme(fm, b)).catch(console.error);
    const p = projectRef.current;
    if (p) {
      useAppStore.getState().updateProject({
        ...p,
        title: (fm.title as string) || p.title,
        status: (fm.status as string) || p.status,
        tags: (fm.tags as string[]) || p.tags,
        links: (fm.links as string[]) || p.links,
        featured: (fm.featured as string[]) || p.featured,
        body: b,
        first_line: b.split("\n").find((l) => l.trim()) || "",
      });
    }
  }, [vaultPath, currentProject]);

  function handleBodyChange(newBody: string) {
    setBody(newBody);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => save(fmRef.current, newBody), 1000);
  }

  function handleFrontmatterChange(fm: Record<string, unknown>) {
    setFrontmatter(fm);
    fmRef.current = fm;
    save(fm, body);
  }

  function handleToggleFeatured(filename: string) {
    const featured = (frontmatter.featured as string[]) || [];
    const next = featured.includes(filename) ? featured.filter((f) => f !== filename) : [...featured, filename];
    handleFrontmatterChange({ ...frontmatter, featured: next });
  }

  function handleInsertFile(filename: string) {
    if (!editorRef.current) return;
    editorRef.current.insertFile(filename);
  }

  async function handleRename(newTitle: string) {
    // Convert title to folder name: lowercase, spaces to hyphens
    const newFolderName = newTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (!newFolderName || newFolderName === currentProject) return;
    try {
      const updated = await ipc.renameProject(vaultPath, currentProject, newFolderName);
      useAppStore.getState().removeProject(currentProject);
      useAppStore.getState().addProject(updated);
      useAppStore.getState().openProject(newFolderName, projectTab);
    } catch (err) {
      console.error("Failed to rename project:", err);
    }
  }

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
    return { name, ext, isImage: IMAGE_EXTS.has(ext), isVideo: VIDEO_EXTS.has(ext), src: convertFileSrc(`${vaultPath}/${currentProject}/${name}`) };
  });
  const imageItems = galleryItems.filter((i) => i.isImage);
  const imageSrcs = imageItems.map((i) => i.src);

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", background: "var(--bg)", overflow: "hidden" }}>
      {/* Top bar */}
      <div className="topbar">
        <div className="topbar-left">
          <button className="back-btn" onClick={goHome}><IconArrowLeft size={14} /></button>
          <span className="title">{project?.title || currentProject}</span>
        </div>
        <div className="topbar-right">
          {/* Three tabs */}
          <div className="toggle-group">
            <button className={projectTab === "doc" ? "active" : ""} onClick={() => setProjectTab("doc")}>Doc</button>
            <button className={projectTab === "gallery" ? "active" : ""} onClick={() => setProjectTab("gallery")}>Gallery</button>
            <button className={projectTab === "edit" ? "active" : ""} onClick={() => setProjectTab("edit")}>Edit</button>
          </div>

          {/* (sidebar toggles are now inside the panels) */}
        </div>
      </div>

      {/* Tab content */}
      {projectTab === "doc" && (
        <>
          <MetadataBar status={status} tags={tags} date={project?.date || null} updated={project?.updated || null} links={links} urls={featuredUrls} />
          <div style={{ flex: 1, overflowY: "auto" }}>
            <div className="view-content" dangerouslySetInnerHTML={{ __html: renderedHtml }} />
            <div className="view-content"><BacklinksSection projectName={currentProject} /></div>
          </div>
        </>
      )}

      {projectTab === "gallery" && (
        <div style={{ flex: 1, overflowY: "auto", padding: 24 }}>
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
                      <FileIcon extension={item.ext} size={32} />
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
          {galleryItems.length === 0 && featuredUrls.length === 0 && (
            <div className="empty-state">No starred files or URLs. Star items in the Edit tab.</div>
          )}
        </div>
      )}

      {projectTab === "edit" && (
        <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>
          {/* Left: Metadata */}
          {metaOpen ? (
            <div className="collapsible-panel left">
              <div className="collapsible-header" onClick={() => setMetaOpen(false)}>
                <span className="collapsible-title">Metadata</span>
                <IconSidebarLeft size={12} />
              </div>
              <div className="collapsible-body">
                <FrontmatterBar frontmatter={frontmatter} onChange={handleFrontmatterChange} onRename={handleRename} />
              </div>
            </div>
          ) : (
            <button className="collapsed-strip left" onClick={() => setMetaOpen(true)}>
              <IconSidebarLeft size={12} />
              <span>Metadata</span>
            </button>
          )}

          {/* Center: Editor */}
          <MarkdownEditor
            ref={editorRef}
            value={body}
            onChange={handleBodyChange}
            vaultPath={vaultPath}
            projectName={currentProject}
          />

          {/* Right: Content Browser */}
          {panelOpen ? (
            <div className="collapsible-panel right">
              <div className="collapsible-header" onClick={() => setPanelOpen(false)}>
                <span className="collapsible-title">Content</span>
                <IconSidebarRight size={12} />
              </div>
              <div className="collapsible-body">
                <FilePanel
                  vaultPath={vaultPath}
                  projectName={currentProject}
                  featured={featured}
                  urls={(frontmatter.urls as string[]) || []}
                  featuredUrls={featuredUrls}
                  onToggleFeatured={handleToggleFeatured}
                  onUrlsChange={(urls) => handleFrontmatterChange({ ...frontmatter, urls })}
                  onFeaturedUrlsChange={(fu) => handleFrontmatterChange({ ...frontmatter, featuredUrls: fu })}
                  onInsertFile={handleInsertFile}
                />
              </div>
            </div>
          ) : (
            <button className="collapsed-strip right" onClick={() => setPanelOpen(true)}>
              <IconSidebarRight size={12} />
              <span>Content</span>
            </button>
          )}
        </div>
      )}

      {lightboxIdx !== null && (
        <ImageLightbox images={imageSrcs} currentIndex={lightboxIdx} onClose={() => setLightboxIdx(null)} onNavigate={setLightboxIdx} />
      )}
    </div>
  );
}
