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
  onRename?: (newTitle: string) => void;
}

export function FrontmatterBar({ frontmatter, onChange, onRename }: Props) {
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
        <input
          className="meta-input"
          value={title}
          onChange={(e) => onChange({ ...frontmatter, title: e.target.value })}
          onBlur={(e) => {
            const val = e.target.value.trim();
            if (!val) {
              // Revert to current title — can't be empty
              onChange({ ...frontmatter, title: title });
              return;
            }
            if (val !== title) {
              onChange({ ...frontmatter, title: val });
              onRename?.(val);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          }}
          placeholder="Project title"
        />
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

      {/* Hidden toggle */}
      <div className="meta-field" style={{ marginTop: "auto", paddingTop: 8 }}>
        <button
          className="meta-hidden-toggle"
          onClick={() => onChange({ ...frontmatter, hidden: !frontmatter.hidden })}
        >
          <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {frontmatter.hidden ? (
              <><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" x2="23" y1="1" y2="23"/></>
            ) : (
              <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></>
            )}
          </svg>
          <span>{frontmatter.hidden ? "Hidden from overview" : "Visible in overview"}</span>
        </button>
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

