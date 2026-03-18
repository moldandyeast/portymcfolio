import { useState, useRef } from "react";
import { StatusBadge } from "../../components/StatusBadge";
import { TagPills } from "../../components/TagPills";
import { DatePicker } from "../../components/DatePicker";
import { useAppStore } from "../../store";
import { LinkAutocomplete } from "./LinkAutocomplete";

interface Frontmatter {
  title?: string;
  date?: string;
  status?: string;
  tags?: string[];
  links?: string[];
  [key: string]: unknown;
}

interface Props {
  frontmatter: Frontmatter;
  onChange: (fm: Frontmatter) => void;
}

export function FrontmatterBar({ frontmatter, onChange }: Props) {
  const projects = useAppStore((s) => s.projects);
  const [showLinkPicker, setShowLinkPicker] = useState(false);

  const linkBtnRef = useRef<HTMLButtonElement>(null);
  const title = (frontmatter.title as string) || "";
  const date = (frontmatter.date as string) || "";
  const status = (frontmatter.status as string) || "draft";
  const clients = (frontmatter.clients as string[]) || [];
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


  return (
    <div className="meta-sidebar">
      {/* Title */}
      <div className="meta-field">
        <label className="meta-label">Title</label>
        <div className="input-clearable">
          <input
            className="meta-input"
            value={title}
            onChange={(e) => onChange({ ...frontmatter, title: e.target.value })}
            placeholder="Project title"
          />
          {title && <button className="input-clear" onClick={() => onChange({ ...frontmatter, title: "" })}>×</button>}
        </div>
      </div>

      {/* Date */}
      <div className="meta-field">
        <label className="meta-label">Date</label>
        <DatePicker
          value={date}
          onChange={(v) => onChange({ ...frontmatter, date: v })}
        />
      </div>

      {/* Status */}
      <div className="meta-field">
        <label className="meta-label">Status</label>
        <StatusBadge status={status} onChange={(s) => onChange({ ...frontmatter, status: s })} />
      </div>

      {/* Clients */}
      <div className="meta-field">
        <label className="meta-label">Client</label>
        <TagPills
          tags={clients}
          onChange={(newClients) => {
            // Sync: remove old client tags, add new ones
            const oldSet = new Set(clients);
            const newSet = new Set(newClients);
            let newTags = tags.filter((t) => !oldSet.has(t) || newSet.has(t));
            newClients.forEach((c) => { if (!newTags.includes(c)) newTags.push(c); });
            onChange({ ...frontmatter, clients: newClients, tags: newTags });
          }}
        />
      </div>

      {/* Tags */}
      <div className="meta-field">
        <label className="meta-label">Tags</label>
        <TagPills tags={tags} onChange={(t) => onChange({ ...frontmatter, tags: t })} />
      </div>

      {/* Links */}
      <div className="meta-field">
        <label className="meta-label">Links</label>
        <div className="chip-list">
          {links.map((link) => (
            <span key={link} className="chip" style={isLinkBroken(link)
              ? { background: "var(--status-neutral-bg)", color: "var(--status-draft-fg)" }
              : { background: "var(--link-pill-bg)", color: "var(--link-pill-fg)" }
            }>
              {resolveTitle(link)}
              <button className="chip-remove" onClick={() => onChange({ ...frontmatter, links: links.filter((l) => l !== link) })}>×</button>
            </span>
          ))}
          <button ref={linkBtnRef} className="chip chip-add" onClick={() => setShowLinkPicker(true)}>+ link</button>
        </div>
      </div>

      {showLinkPicker && (
        <LinkAutocomplete
          onSelect={(folderName) => handleAddLink(folderName)}
          onClose={() => setShowLinkPicker(false)}
          anchorRef={linkBtnRef}
        />
      )}
    </div>
  );
}

