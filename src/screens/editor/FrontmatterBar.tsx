import { StatusBadge } from "../../components/StatusBadge";
import { TagPills } from "../../components/TagPills";
import { useAppStore } from "../../store";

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

  return (
    <div className="px-5 py-3 bg-[#1e1e1e] border-b border-border">
      <div className="flex flex-wrap items-center gap-3 mb-2">
        <span className="text-[11px] text-text-muted">status</span>
        <StatusBadge
          status={status}
          onChange={(s) => onChange({ ...frontmatter, status: s })}
        />
        <span className="text-[11px] text-text-muted ml-3">tags</span>
        <TagPills
          tags={tags}
          onChange={(t) => onChange({ ...frontmatter, tags: t })}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] text-text-muted">links</span>
        {links.map((link) => (
          <span
            key={link}
            className={`text-[11px] px-2 py-0.5 rounded-[10px] ${
              isLinkBroken(link)
                ? "bg-[#2e1e1e] text-[#cf6f6f]"
                : "bg-[#252530] text-[#8888cf]"
            }`}
          >
            {resolveTitle(link)}
            <button
              onClick={() =>
                onChange({ ...frontmatter, links: links.filter((l) => l !== link) })
              }
              className="ml-1 opacity-60 hover:opacity-100"
            >
              ×
            </button>
          </span>
        ))}
        <button className="text-[11px] px-2 py-0.5 rounded-[10px] bg-[#2a2a2a] text-text-muted hover:text-text-secondary">
          [[ add link
        </button>
      </div>
    </div>
  );
}
