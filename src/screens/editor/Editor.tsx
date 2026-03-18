import { useState, useEffect, useRef, useCallback } from "react";
import { parse, stringify } from "yaml";
import { useAppStore } from "../../store";
import * as ipc from "../../ipc";
import { MarkdownEditor } from "./MarkdownEditor";
import { FrontmatterBar } from "./FrontmatterBar";
import { FilePanel } from "./FilePanel";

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

function serializeReadme(frontmatter: Record<string, unknown>, body: string): string {
  const yaml = stringify(frontmatter, { lineWidth: 0 }).trim();
  return `---\n${yaml}\n---\n${body}`;
}

export function Editor() {
  const vaultPath = useAppStore((s) => s.vaultPath)!;
  const currentProject = useAppStore((s) => s.currentProject)!;
  const goHome = useAppStore((s) => s.goHome);
  const openProject = useAppStore((s) => s.openProject);
  const project = useAppStore((s) => s.projects.find((p) => p.folder_name === currentProject));

  const [body, setBody] = useState("");
  const [frontmatter, setFrontmatter] = useState<Record<string, unknown>>({});
  const [loaded, setLoaded] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [metaOpen, setMetaOpen] = useState(true);

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fmRef = useRef(frontmatter);
  fmRef.current = frontmatter;

  useEffect(() => {
    ipc.readReadme(vaultPath, currentProject).then((content) => {
      const { frontmatter: fm, body: b } = parseFrontmatter(content);
      setFrontmatter(fm);
      setBody(b);
      setLoaded(true);
    }).catch(console.error);
  }, [vaultPath, currentProject]);

  const save = useCallback((fm: Record<string, unknown>, b: string) => {
    const content = serializeReadme(fm, b);
    ipc.writeReadme(vaultPath, currentProject, content).catch(console.error);
  }, [vaultPath, currentProject]);

  function handleBodyChange(newBody: string) {
    setBody(newBody);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => save(fmRef.current, newBody), 300);
  }

  function handleFrontmatterChange(fm: Record<string, unknown>) {
    setFrontmatter(fm);
    fmRef.current = fm;
    save(fm, body);
  }

  function handleToggleFeatured(filename: string) {
    const featured = (frontmatter.featured as string[]) || [];
    const next = featured.includes(filename)
      ? featured.filter((f) => f !== filename)
      : [...featured, filename];
    handleFrontmatterChange({ ...frontmatter, featured: next });
  }

  if (!loaded) {
    return <div className="empty-state" style={{ height: "100vh" }}>Loading...</div>;
  }

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", background: "#1a1a1a", overflow: "hidden" }}>
      {/* Top bar */}
      <div className="topbar">
        <div className="topbar-left">
          <button className="back-btn" onClick={goHome}>← Back</button>
          <span className="title">{project?.title || currentProject}</span>
        </div>
        <div className="topbar-right">
          <button
            className="btn-ghost"
            onClick={() => setMetaOpen(!metaOpen)}
            style={{ fontSize: 11 }}
            title={metaOpen ? "Hide metadata" : "Show metadata"}
          >
            {metaOpen ? "Hide Meta" : "Meta"}
          </button>
          <button
            className="btn-ghost"
            onClick={() => setPanelOpen(!panelOpen)}
            style={{ fontSize: 11 }}
            title={panelOpen ? "Hide assets" : "Show assets"}
          >
            {panelOpen ? "Hide Assets" : "Assets"}
          </button>
          <div className="toggle-group">
            <button className="active">Edit</button>
            <button onClick={() => openProject(currentProject, "view")}>View</button>
          </div>
        </div>
      </div>

      {/* Main area: optional meta sidebar + editor */}
      <div className="editor-layout">
        <div className="editor-main">
          {metaOpen && <FrontmatterBar frontmatter={frontmatter} onChange={handleFrontmatterChange} />}
          <div className="editor-pane">
            <MarkdownEditor
              value={body}
              onChange={handleBodyChange}
              vaultPath={vaultPath}
              projectName={currentProject}
            />
          </div>
        </div>

        {/* Bottom panel: files + urls */}
        {panelOpen && (
          <div className="editor-bottom">
            <FilePanel
              vaultPath={vaultPath}
              projectName={currentProject}
              featured={(frontmatter.featured as string[]) || []}
              urls={(frontmatter.urls as string[]) || []}
              featuredUrls={(frontmatter.featuredUrls as string[]) || []}
              onToggleFeatured={handleToggleFeatured}
              onUrlsChange={(urls) => handleFrontmatterChange({ ...frontmatter, urls })}
              onFeaturedUrlsChange={(featuredUrls) => handleFrontmatterChange({ ...frontmatter, featuredUrls })}
            />
          </div>
        )}
      </div>
    </div>
  );
}
