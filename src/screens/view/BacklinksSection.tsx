import { useMemo } from "react";
import { useAppStore } from "../../store";

interface Props {
  projectName: string;
}

export function BacklinksSection({ projectName }: Props) {
  const projects = useAppStore((s) => s.projects);
  const openProject = useAppStore((s) => s.openProject);

  const backlinks = useMemo(() =>
    projects.filter((p) => p.links.some((link) => link.replace("../", "") === projectName)),
    [projects, projectName]
  );

  if (backlinks.length === 0) return null;

  return (
    <div className="backlinks">
      <h4>Linked from</h4>
      <div className="pills">
        {backlinks.map((p) => (
          <button key={p.folder_name} className="pill" onClick={() => openProject(p.folder_name, "view")}>
            {p.title}
          </button>
        ))}
      </div>
    </div>
  );
}
