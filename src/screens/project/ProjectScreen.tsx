import { useState, useEffect, useRef, useCallback } from "react";
import { parse, stringify } from "yaml";
import { useAppStore } from "../../store";
import * as ipc from "../../ipc";
import { IconArrowLeft, IconSidebarLeft, IconSidebarRight, IconFolder } from "../../components/Icons";

// Editor components
import { MarkdownEditor } from "../editor/MarkdownEditor";
import type { EditorHandle } from "../editor/MarkdownEditor";
import { FrontmatterBar } from "../editor/FrontmatterBar";
import { FilePanel } from "../editor/FilePanel";

// View components
import { MetadataLinks, MetadataDetails, MetadataDates } from "../view/MetadataBar";
import { BacklinksSection } from "../view/BacklinksSection";
import { CanvasView } from "./CanvasView";
import { CarouselView } from "./CarouselView";
import { MediaImage, MediaVideo } from "../../components/Media";

import { marked } from "marked";
import DOMPurify from 'dompurify';

// DOMPurify config: allow video elements in rendered markdown
const PURIFY_CONFIG = {
  ADD_TAGS: ['video'],
  ADD_ATTR: ['controls', 'preload', 'playsinline', 'autoplay', 'muted', 'loop'],
};

// WebKit's DOMParser (used internally by DOMPurify) strips asset:// URLs
// because the custom scheme isn't registered in the isolated parsing document.
// Work around by swapping to a safe https placeholder before sanitizing, then restoring.
const ASSET_PLACEHOLDER = 'https://tauri-asset.localhost/';
const ASSET_PLACEHOLDER_RE = /https:\/\/tauri-asset\.localhost\//g;

function sanitizeHtml(html: string): string {
  const swapped = html.replace(/asset:\/\/localhost\//g, ASSET_PLACEHOLDER);
  const clean = DOMPurify.sanitize(swapped, PURIFY_CONFIG);
  return clean.replace(ASSET_PLACEHOLDER_RE, 'asset://localhost/');
}
import { resolveLocalSrc, resolveMarkdownMedia, VIDEO_EXTS } from "../../utils/media";
import { displayUrl } from "../../utils/url";

const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "gif", "svg", "webp"]);

function parseFrontmatter(content: string): { frontmatter: Record<string, unknown>; body: string } {
  const match = content.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) return { frontmatter: {}, body: content };
  try { return { frontmatter: parse(match[1]) || {}, body: match[2] }; }
  catch { return { frontmatter: {}, body: content }; }
}

function serializeReadme(fm: Record<string, unknown>, body: string): string {
  return `---\n${stringify(fm, { lineWidth: 0 }).trim()}\n---\n${body}`;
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
  const [carouselIdx, setCarouselIdx] = useState(0);

  const editorRef = useRef<EditorHandle>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fmRef = useRef(frontmatter);
  const bodyRef = useRef(body);
  const projectRef = useRef(project);
  fmRef.current = frontmatter;
  bodyRef.current = body;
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
    const processed = resolveMarkdownMedia(body, vaultPath, currentProject);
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

  const saveRef = useRef<(fm: Record<string, unknown>, b: string) => void>(null!);

  const save = useCallback((fm: Record<string, unknown>, b: string) => {
    // Auto-set updated timestamp
    const now = new Date().toISOString().slice(0, 10);
    const fmWithUpdated = { ...fm, updated: now };

    ipc.writeReadme(vaultPath, currentProject, serializeReadme(fmWithUpdated, b)).catch(console.error);
    const p = projectRef.current;
    if (p) {
      useAppStore.getState().updateProject({
        ...p,
        title: (fm.title as string) || p.title,
        status: (fm.status as string) || p.status,
        tags: (fm.tags as string[]) || p.tags,
        links: (fm.links as string[]) || p.links,
        featured: (fm.featured as string[]) || p.featured,
        updated: now,
        body: b,
        first_line: b.split("\n").find((l) => l.trim()) || "",
      });
    }
  }, [vaultPath, currentProject]);
  saveRef.current = save;

  function handleBodyChange(newBody: string) {
    setBody(newBody);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => save(fmRef.current, newBody), 1000);
  }

  // Flush any pending save on unmount so edits aren't lost
  useEffect(() => () => {
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveRef.current(fmRef.current, bodyRef.current);
    }
  }, []);

  function handleFrontmatterChange(fm: Record<string, unknown>) {
    setFrontmatter(fm);
    fmRef.current = fm;
    save(fm, bodyRef.current);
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
    // Flush any pending save before renaming the folder
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
      save(fmRef.current, bodyRef.current);
    }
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
  const featured = (frontmatter.featured as string[]) || [];
  const featuredUrls = (frontmatter.featuredUrls as string[]) || [];

  const galleryItems = featured.map((name) => {
    const ext = name.split(".").pop()?.toLowerCase() || "";
    return { name, ext, isImage: IMAGE_EXTS.has(ext), isVideo: VIDEO_EXTS.has(ext), src: resolveLocalSrc(name, vaultPath, currentProject) };
  });

  // All media files in the project (for canvas file panel)
  const allProjectFiles = (project?.files || [])
    .filter((f) => IMAGE_EXTS.has(f.extension.toLowerCase()) || VIDEO_EXTS.has(f.extension.toLowerCase()))
    .map((f) => ({
      name: f.name, ext: f.extension,
      isImage: IMAGE_EXTS.has(f.extension.toLowerCase()),
      isVideo: VIDEO_EXTS.has(f.extension.toLowerCase()),
      src: resolveLocalSrc(f.name, vaultPath, currentProject),
    }));

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", background: "var(--bg)", overflow: "hidden" }}>
      {/* Top bar */}
      <div className="topbar">
        <div className="topbar-left">
          <button className="back-btn" onClick={goHome}><IconArrowLeft size={14} /></button>
          <span className="title">{project?.title || currentProject}</span>
          <button className="btn-ghost" onClick={() => ipc.openInFinder(`${vaultPath}/${currentProject}`)} title="Open in Finder">
            <IconFolder size={14} />
          </button>
        </div>
        <div style={{ position: "absolute", left: "50%", transform: "translateX(-50%)" }}>
          <button className="search-trigger" onClick={() => useAppStore.getState().setSearchOpen(true)} style={{ width: 240 }}>
            Search <kbd>⌘K</kbd>
          </button>
        </div>
        <div className="topbar-right">
          <div className="toggle-group">
            <button className={projectTab === "doc" ? "active" : ""} onClick={() => setProjectTab("doc")}>Doc</button>
            <button className={projectTab === "canvas" ? "active" : ""} onClick={() => setProjectTab("canvas")}>Canvas</button>
            <button className={projectTab === "carousel" ? "active" : ""} onClick={() => setProjectTab("carousel")}>Carousel</button>
            <button className={projectTab === "grid" ? "active" : ""} onClick={() => setProjectTab("grid")}>Grid</button>
            <button className={projectTab === "links" ? "active" : ""} onClick={() => setProjectTab("links")}>Links</button>
          </div>
          <button className={`btn ${projectTab === "edit" ? "btn-primary" : "btn-secondary"}`} onClick={() => setProjectTab("edit")}>Edit</button>
        </div>
      </div>

      {/* Tab content */}
      {projectTab === "doc" && (
        <div style={{ flex: 1, overflowY: "auto" }}>
          <div className="view-content" dangerouslySetInnerHTML={{ __html: sanitizeHtml(renderedHtml) }} />
          <div className="view-content">
            <MetadataLinks urls={(frontmatter.urls as string[]) || []} />
            <MetadataDetails status={status} tags={tags} clients={(frontmatter.clients as string[]) || []} />
            <BacklinksSection projectName={currentProject} />
            <MetadataDates date={project?.date || null} updated={project?.updated || null} />
          </div>
        </div>
      )}

      {projectTab === "canvas" && (
        <CanvasView
          items={galleryItems}
          allFiles={allProjectFiles}
          canvasItems={(frontmatter.canvasItems as any[]) || []}
          onCanvasChange={(ci) => handleFrontmatterChange({ ...frontmatter, canvasItems: ci })}
          vaultPath={vaultPath}
          projectName={currentProject}
          onFilesAdded={async () => {
            try {
              const files = await ipc.getFileList(vaultPath, currentProject);
              const p = projectRef.current;
              if (p) useAppStore.getState().updateProject({ ...p, files });
            } catch {}
          }}
        />
      )}

      {projectTab === "grid" && (
        <div style={{ flex: 1, overflowY: "auto" }}>
          <div className="gallery-grid">
            {galleryItems.filter((i) => i.isImage || i.isVideo).map((item) => (
              <div key={item.name} className="gallery-grid-item">
                {item.isImage ? (
                  <MediaImage src={item.src} alt={item.name} />
                ) : (
                  <MediaVideo src={item.src} controls />
                )}
                <div className="gallery-caption">
                  <span>{item.name}</span>
                  <button className="gallery-copy" onClick={() => {
                    ipc.copyFileToClipboard(vaultPath, currentProject, item.name);
                  }} title="Copy file">
                    <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>
                    </svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
          {galleryItems.length === 0 && <div className="empty-state">No starred files. Star items in the Edit tab.</div>}
        </div>
      )}

      {projectTab === "carousel" && (() => {
        const media = galleryItems.filter((i) => i.isImage || i.isVideo);
        if (media.length === 0) return <div className="empty-state">No starred files.</div>;
        return (
          <CarouselView media={media} carouselIdx={carouselIdx} setCarouselIdx={setCarouselIdx} />
        );
      })()}

      {projectTab === "links" && (() => {
        const urlLabels = (frontmatter.urlLabels as Record<string, string>) || {};
        return (
          <div style={{ flex: 1, overflowY: "auto", padding: 24 }}>
            {featuredUrls.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 4, maxWidth: 720, margin: "0 auto" }}>
                {featuredUrls.map((url) => {
                  const label = urlLabels[url] || "";
                  return (
                    <div key={url} className="link-row" onClick={() => ipc.openInFinder(url)}>
                      <div className="link-row-info">
                        {label && <div className="link-row-title">{label}</div>}
                        <div className="link-row-url">{displayUrl(url)}</div>
                      </div>
                      <button className="link-row-btn" onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(url); }} title="Copy URL">
                        <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>
                        </svg>
                      </button>
                      <button className="link-row-btn" onClick={(e) => { e.stopPropagation(); ipc.openInFinder(url); }} title="Open">
                        <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" x2="21" y1="14" y2="3"/>
                        </svg>
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="empty-state">No starred URLs. Add URLs in the Edit tab and star them.</div>
            )}
          </div>
        );
      })()}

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
                  urlLabels={(frontmatter.urlLabels as Record<string, string>) || {}}
                  onToggleFeatured={handleToggleFeatured}
                  onUrlsChange={(urls) => handleFrontmatterChange({ ...frontmatter, urls })}
                  onFeaturedUrlsChange={(fu) => handleFrontmatterChange({ ...frontmatter, featuredUrls: fu })}
                  onUrlLabelsChange={(labels) => handleFrontmatterChange({ ...frontmatter, urlLabels: labels })}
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

    </div>
  );
}
