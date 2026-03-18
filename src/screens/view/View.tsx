import { useState, useEffect } from "react";
import { parse } from "yaml";
import { useAppStore } from "../../store";
import * as ipc from "../../ipc";
import { MetadataBar } from "./MetadataBar";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { FeaturedGallery } from "./FeaturedGallery";
import { BacklinksSection } from "./BacklinksSection";
import { LinkCard } from "./LinkCard";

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
  const featuredUrls = (frontmatter.featuredUrls as string[]) || [];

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
        <div className="view-content">
          <FeaturedGallery featured={featured} vaultPath={vaultPath} projectName={currentProject} />

          {featuredUrls.length > 0 && (
            <div style={{ marginBottom: 24 }}>
              {featuredUrls.map((url) => (
                <LinkCard key={url} url={url} />
              ))}
            </div>
          )}

          <MarkdownRenderer markdown={body} vaultPath={vaultPath} projectName={currentProject} />
          <BacklinksSection projectName={currentProject} />
        </div>
      </div>
    </div>
  );
}
