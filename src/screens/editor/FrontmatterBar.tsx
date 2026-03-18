import { useState } from "react";
import { StatusBadge } from "../../components/StatusBadge";
import { TagPills } from "../../components/TagPills";
import { useAppStore } from "../../store";
import { LinkAutocomplete } from "./LinkAutocomplete";

interface Frontmatter {
  title?: string;
  status?: string;
  tags?: string[];
  links?: string[];
  urls?: string[];
  featured?: string[];
  [key: string]: unknown;
}

interface Props {
  frontmatter: Frontmatter;
  onChange: (fm: Frontmatter) => void;
}

export function FrontmatterBar({ frontmatter, onChange }: Props) {
  const projects = useAppStore((s) => s.projects);
  const [showLinkPicker, setShowLinkPicker] = useState(false);
  const [addingUrl, setAddingUrl] = useState(false);
  const [urlInput, setUrlInput] = useState("");

  const status = (frontmatter.status as string) || "draft";
  const tags = (frontmatter.tags as string[]) || [];
  const links = (frontmatter.links as string[]) || [];
  const urls = (frontmatter.urls as string[]) || [];

  function resolveTitle(link: string): string {
    const folderName = link.replace("../", "");
    const project = projects.find((p) => p.folder_name === folderName);
    return project?.title || folderName;
  }

  function isLinkBroken(link: string): boolean {
    const folderName = link.replace("../", "");
    return !projects.some((p) => p.folder_name === folderName);
  }

  function handleAddLink(folderName: string) {
    const linkPath = `../${folderName}`;
    if (!links.includes(linkPath)) {
      onChange({ ...frontmatter, links: [...links, linkPath] });
    }
    setShowLinkPicker(false);
  }

  function handleAddUrl() {
    const url = urlInput.trim();
    if (!url) return;
    // Auto-add https if missing
    const fullUrl = url.startsWith("http") ? url : `https://${url}`;
    if (!urls.includes(fullUrl)) {
      onChange({ ...frontmatter, urls: [...urls, fullUrl] });
    }
    setUrlInput("");
    setAddingUrl(false);
  }

  function handleRemoveUrl(url: string) {
    onChange({ ...frontmatter, urls: urls.filter((u) => u !== url) });
  }

  function displayUrl(url: string): string {
    try {
      const u = new URL(url);
      return u.hostname + (u.pathname !== "/" ? u.pathname : "");
    } catch {
      return url;
    }
  }

  return (
    <div className="frontmatter-bar">
      <div className="row">
        <span className="label">Status</span>
        <StatusBadge status={status} onChange={(s) => onChange({ ...frontmatter, status: s })} />
        <span className="label" style={{ marginLeft: 8 }}>Tags</span>
        <TagPills tags={tags} onChange={(t) => onChange({ ...frontmatter, tags: t })} />
      </div>

      <div className="row">
        <span className="label">Links</span>
        {links.map((link) => (
          <span key={link} className={`link-pill ${isLinkBroken(link) ? "link-pill--broken" : ""}`}>
            {resolveTitle(link)}
            <button onClick={() => onChange({ ...frontmatter, links: links.filter((l) => l !== link) })}>×</button>
          </span>
        ))}
        <button onClick={() => setShowLinkPicker(true)} className="btn-ghost" style={{ fontSize: 11 }}>
          [[ project
        </button>
      </div>

      <div className="row">
        <span className="label">URLs</span>
        {urls.map((url) => (
          <span key={url} className="link-pill" style={{ background: "#1e2a1e", color: "#6fcf97" }}>
            <a href={url} target="_blank" rel="noopener noreferrer" style={{ color: "inherit", textDecoration: "none" }}>
              {displayUrl(url)}
            </a>
            <button onClick={() => handleRemoveUrl(url)}>×</button>
          </span>
        ))}
        {addingUrl ? (
          <input
            autoFocus
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleAddUrl();
              if (e.key === "Escape") { setUrlInput(""); setAddingUrl(false); }
            }}
            onBlur={() => { if (!urlInput.trim()) setAddingUrl(false); }}
            placeholder="https://..."
            style={{
              background: "#1a1a1a",
              border: "1px solid #333",
              borderRadius: 6,
              padding: "3px 8px",
              fontSize: 11,
              color: "#eee",
              fontFamily: "inherit",
              outline: "none",
              width: 200,
            }}
          />
        ) : (
          <button onClick={() => setAddingUrl(true)} className="btn-ghost" style={{ fontSize: 11 }}>
            + url
          </button>
        )}
      </div>

      {showLinkPicker && (
        <LinkAutocomplete
          onSelect={(folderName) => handleAddLink(folderName)}
          onClose={() => setShowLinkPicker(false)}
        />
      )}
    </div>
  );
}
