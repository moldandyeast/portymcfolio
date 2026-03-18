import { useState, useEffect } from "react";
import { parse } from "yaml";
import { useAppStore } from "../../store";
import * as ipc from "../../ipc";
import { MetadataBar } from "./MetadataBar";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { FeaturedGallery } from "./FeaturedGallery";
import { BacklinksSection } from "./BacklinksSection";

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

export function View() {
  const vaultPath = useAppStore((s) => s.vaultPath)!;
  const currentProject = useAppStore((s) => s.currentProject)!;
  const goHome = useAppStore((s) => s.goHome);
  const openProject = useAppStore((s) => s.openProject);
  const project = useAppStore((s) => s.projects.find((p) => p.folder_name === currentProject));

  const [body, setBody] = useState("");
  const [frontmatter, setFrontmatter] = useState<Record<string, unknown>>({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    ipc.readReadme(vaultPath, currentProject).then((content) => {
      const { frontmatter: fm, body: b } = parseFrontmatter(content);
      setFrontmatter(fm);
      setBody(b);
      setLoaded(true);
    }).catch(console.error);
  }, [vaultPath, currentProject]);

  if (!loaded) {
    return (
      <div className="h-screen flex items-center justify-center text-text-muted">Loading...</div>
    );
  }

  const status = (frontmatter.status as string) || "draft";
  const tags = (frontmatter.tags as string[]) || [];
  const links = (frontmatter.links as string[]) || [];
  const featured = (frontmatter.featured as string[]) || [];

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
          <button
            onClick={() => openProject(currentProject, "editor")}
            className="text-[11px] px-2.5 py-1 text-text-muted hover:text-text-secondary"
          >
            Edit
          </button>
          <span className="text-[11px] px-2.5 py-1 bg-[#333] rounded text-white">View</span>
        </div>
      </div>

      {/* Metadata */}
      <MetadataBar
        status={status}
        tags={tags}
        date={project?.date || null}
        updated={project?.updated || null}
        links={links}
      />

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-[720px] mx-auto px-12 py-8" style={{ fontFamily: "var(--font-sans)" }}>
          <FeaturedGallery
            featured={featured}
            vaultPath={vaultPath}
            projectName={currentProject}
          />

          <div className="text-base leading-[1.75] text-[#bbb] [&_h1]:text-[28px] [&_h1]:font-semibold [&_h1]:text-[#f0f0f0] [&_h1]:mb-4 [&_h1]:tracking-tight [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-[#ddd] [&_h2]:mt-8 [&_h2]:mb-3 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:text-[#ccc] [&_h3]:mt-6 [&_h3]:mb-2 [&_p]:mb-4 [&_ul]:pl-5 [&_ul]:mb-4 [&_ol]:pl-5 [&_ol]:mb-4 [&_li]:mb-1 [&_code]:bg-[#252525] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-[13px] [&_code]:font-mono [&_pre]:bg-[#1e1e1e] [&_pre]:p-4 [&_pre]:rounded-lg [&_pre]:overflow-x-auto [&_pre]:mb-4 [&_blockquote]:border-l-2 [&_blockquote]:border-[#333] [&_blockquote]:pl-4 [&_blockquote]:text-text-secondary [&_blockquote]:my-4 [&_hr]:border-border [&_hr]:my-8">
            <MarkdownRenderer
              markdown={body}
              vaultPath={vaultPath}
              projectName={currentProject}
            />
          </div>

          <BacklinksSection projectName={currentProject} />
        </div>
      </div>
    </div>
  );
}
