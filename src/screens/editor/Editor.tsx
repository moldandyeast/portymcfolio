import { useState, useEffect, useRef, useCallback } from "react";
import { parse, stringify } from "yaml";
import { useAppStore } from "../../store";
import * as ipc from "../../ipc";
import { MarkdownEditor } from "./MarkdownEditor";
import type { EditorHandle } from "./MarkdownEditor";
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

  const editorRef = useRef<EditorHandle>(null);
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

  const projectRef = useRef(project);
  projectRef.current = project;

  const save = useCallback((fm: Record<string, unknown>, b: string) => {
    const content = serializeReadme(fm, b);
    ipc.writeReadme(vaultPath, currentProject, content).catch(console.error);

    // Update store so search index stays current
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
    const next = featured.includes(filename)
      ? featured.filter((f) => f !== filename)
      : [...featured, filename];
    handleFrontmatterChange({ ...frontmatter, featured: next });
  }

  function handleInsertFile(filename: string) {
    console.log("handleInsertFile called:", filename, "editorRef:", !!editorRef.current);
    if (!editorRef.current) {
      console.error("Editor ref not available");
      return;
    }
    editorRef.current.insertFile(filename);
  }

  if (!loaded) {
    return <div className="empty-state" style={{ height: "100vh" }}>Loading...</div>;
  }

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", background: "var(--bg)", overflow: "hidden" }}>
      <div className="topbar">
        <div className="topbar-left">
          <button className="back-btn" onClick={goHome}>← Back</button>
          <span className="title">{project?.title || currentProject}</span>
        </div>
        <div className="topbar-right">
          <button className="btn-ghost" onClick={() => setMetaOpen(!metaOpen)} style={{ fontSize: "0.846rem" }}>
            {metaOpen ? "Hide Meta" : "Meta"}
          </button>
          <button className="btn-ghost" onClick={() => setPanelOpen(!panelOpen)} style={{ fontSize: "0.846rem" }}>
            {panelOpen ? "Hide Assets" : "Assets"}
          </button>
          <div className="toggle-group">
            <button className="active">Edit</button>
            <button onClick={() => openProject(currentProject, "doc")}>View</button>
          </div>
        </div>
      </div>

      <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>
        {metaOpen && <FrontmatterBar frontmatter={frontmatter} onChange={handleFrontmatterChange} />}
        <MarkdownEditor
          ref={editorRef}
          value={body}
          onChange={handleBodyChange}
          vaultPath={vaultPath}
          projectName={currentProject}
        />
        {panelOpen && (
          <FilePanel
            vaultPath={vaultPath}
            projectName={currentProject}
            featured={(frontmatter.featured as string[]) || []}
            urls={(frontmatter.urls as string[]) || []}
            featuredUrls={(frontmatter.featuredUrls as string[]) || []}
            urlLabels={(frontmatter.urlLabels as Record<string, string>) || {}}
            onToggleFeatured={handleToggleFeatured}
            onUrlsChange={(urls) => handleFrontmatterChange({ ...frontmatter, urls })}
            onFeaturedUrlsChange={(featuredUrls) => handleFrontmatterChange({ ...frontmatter, featuredUrls })}
            onUrlLabelsChange={(labels) => handleFrontmatterChange({ ...frontmatter, urlLabels: labels })}
            onInsertFile={handleInsertFile}
          />
        )}
      </div>
    </div>
  );
}
