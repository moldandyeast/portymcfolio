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
    return (
      <div className="h-screen flex items-center justify-center text-text-muted">
        Loading...
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-bg">
      {/* Top bar */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-border">
        <div className="flex items-center gap-3">
          <button onClick={goHome} className="text-xs text-text-muted hover:text-text-secondary">
            ← Back
          </button>
          <span className="text-[13px] text-[#ccc]">{project?.title || currentProject}</span>
        </div>
        <div className="flex gap-2">
          <span className="text-[11px] px-2.5 py-1 bg-[#333] rounded text-white">Edit</span>
          <button
            onClick={() => openProject(currentProject, "view")}
            className="text-[11px] px-2.5 py-1 text-text-muted hover:text-text-secondary"
          >
            View
          </button>
        </div>
      </div>

      <FrontmatterBar frontmatter={frontmatter} onChange={handleFrontmatterChange} />

      <div className="flex flex-1 overflow-hidden">
        <MarkdownEditor value={body} onChange={handleBodyChange} />
        <FilePanel
          vaultPath={vaultPath}
          projectName={currentProject}
          featured={(frontmatter.featured as string[]) || []}
          onToggleFeatured={handleToggleFeatured}
        />
      </div>
    </div>
  );
}
