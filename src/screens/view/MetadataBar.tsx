import { StatusBadge } from "../../components/StatusBadge";
import { TagPills } from "../../components/TagPills";
import { useAppStore } from "../../store";

interface Props {
  status: string;
  tags: string[];
  date: string | null;
  updated: string | null;
  links: string[];
}

export function MetadataBar({ status, tags, date, updated, links }: Props) {
  const projects = useAppStore((s) => s.projects);
  const openProject = useAppStore((s) => s.openProject);

  function formatDate(d: string | null): string {
    if (!d) return "";
    try {
      return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    } catch { return d; }
  }

  return (
    <div className="px-12 py-3 border-b border-[#222] flex items-center gap-4 flex-wrap font-mono">
      <StatusBadge status={status} />
      <TagPills tags={tags} readOnly />
      <span className="text-[11px] text-text-muted">
        {formatDate(date)}
        {updated && updated !== date && ` → ${formatDate(updated)}`}
      </span>
      {links.map((link) => {
        const folderName = link.replace("../", "");
        const target = projects.find((p) => p.folder_name === folderName);
        return (
          <button
            key={link}
            onClick={() => target && openProject(folderName, "view")}
            className={`text-[11px] px-2 py-0.5 rounded-full ${
              target
                ? "bg-[#252530] text-[#8888cf] hover:bg-[#303040] cursor-pointer"
                : "bg-[#2e1e1e] text-[#cf6f6f] cursor-default"
            }`}
          >
            {target?.title || folderName}
          </button>
        );
      })}
    </div>
  );
}
