import { useAppStore } from "../../store";

interface Props {
  projectName: string;
}

export function BacklinksSection({ projectName }: Props) {
  const projects = useAppStore((s) => s.projects);
  const openProject = useAppStore((s) => s.openProject);

  const backlinks = projects.filter((p) =>
    p.links.some((link) => {
      const target = link.replace("../", "");
      return target === projectName;
    })
  );

  if (backlinks.length === 0) return null;

  return (
    <div className="mt-8 pt-6 border-t border-border">
      <h4 className="text-xs text-text-muted uppercase tracking-wide mb-3 font-mono">Linked from</h4>
      <div className="flex flex-wrap gap-2">
        {backlinks.map((p) => (
          <button
            key={p.folder_name}
            onClick={() => openProject(p.folder_name, "view")}
            className="text-[12px] px-3 py-1 rounded-full bg-[#252530] text-[#8888cf] hover:bg-[#303040] transition-colors"
          >
            {p.title}
          </button>
        ))}
      </div>
    </div>
  );
}
