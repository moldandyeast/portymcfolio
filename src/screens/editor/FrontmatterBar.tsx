import { useState, useRef } from "react";
import { StatusBadge } from "../../components/StatusBadge";
import { TagPills } from "../../components/TagPills";
import { useAppStore } from "../../store";
import { LinkAutocomplete } from "./LinkAutocomplete";

interface Frontmatter {
  title?: string;
  status?: string;
  tags?: string[];
  links?: string[];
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
  const addLinkRef = useRef<HTMLButtonElement>(null);

  const status = (frontmatter.status as string) || "draft";
  const tags = (frontmatter.tags as string[]) || [];
  const links = (frontmatter.links as string[]) || [];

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

  function getPickerPosition() {
    if (!addLinkRef.current) return { top: 0, left: 0 };
    const rect = addLinkRef.current.getBoundingClientRect();
    return { top: rect.bottom + 4, left: rect.left };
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
        <button
          ref={addLinkRef}
          onClick={() => setShowLinkPicker(true)}
          className="btn-ghost"
          style={{ fontSize: 11 }}
        >
          [[ add link
        </button>
      </div>
      {showLinkPicker && (
        <LinkAutocomplete
          onSelect={(folderName) => handleAddLink(folderName)}
          onClose={() => setShowLinkPicker(false)}
          position={getPickerPosition()}
        />
      )}
    </div>
  );
}
