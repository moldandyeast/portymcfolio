import { useState } from "react";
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

  const title = (frontmatter.title as string) || "";
  const date = (frontmatter.date as string) || "";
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

  // Collect extra/custom fields
  const knownKeys = new Set(["title", "date", "updated", "status", "tags", "links", "featured", "urls", "featuredUrls"]);
  const extraFields = Object.entries(frontmatter).filter(([k]) => !knownKeys.has(k));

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
          <button className="chip chip-add" onClick={() => setShowLinkPicker(true)}>+ link</button>
        </div>
      </div>

      {/* Extra fields */}
      {extraFields.map(([key, value]) => (
        <div className="meta-field" key={key}>
          <label className="meta-label">{key}</label>
          <input
            className="meta-input"
            value={typeof value === "string" ? value : JSON.stringify(value)}
            onChange={(e) => onChange({ ...frontmatter, [key]: e.target.value })}
          />
        </div>
      ))}

      {/* Add custom field */}
      <AddCustomField onAdd={(key, value) => onChange({ ...frontmatter, [key]: value })} />

      {showLinkPicker && (
        <LinkAutocomplete
          onSelect={(folderName) => handleAddLink(folderName)}
          onClose={() => setShowLinkPicker(false)}
        />
      )}
    </div>
  );
}

function AddCustomField({ onAdd }: { onAdd: (key: string, value: string) => void }) {
  const [adding, setAdding] = useState(false);
  const [key, setKey] = useState("");
  const [value, setValue] = useState("");

  if (!adding) {
    return (
      <button
        onClick={() => setAdding(true)}
        className="btn-ghost"
        style={{ fontSize: "0.846rem", marginTop: 8, padding: "4px 0", color: "var(--text-muted)" }}
      >
        + custom field
      </button>
    );
  }

  return (
    <div className="meta-field" style={{ marginTop: 8 }}>
      <input
        autoFocus
        className="meta-input"
        value={key}
        onChange={(e) => setKey(e.target.value)}
        placeholder="field name"
        style={{ marginBottom: 4 }}
      />
      <input
        className="meta-input"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="value"
        onKeyDown={(e) => {
          if (e.key === "Enter" && key.trim()) {
            onAdd(key.trim(), value);
            setKey(""); setValue(""); setAdding(false);
          }
          if (e.key === "Escape") { setKey(""); setValue(""); setAdding(false); }
        }}
      />
    </div>
  );
}
