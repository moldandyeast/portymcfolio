import { useState } from "react";
import { useAppStore } from "../../store";
import * as ipc from "../../ipc";

interface Props {
  onClose: () => void;
}

export function NewProjectDialog({ onClose }: Props) {
  const [name, setName] = useState("");
  const vaultPath = useAppStore((s) => s.vaultPath)!;
  const addProject = useAppStore((s) => s.addProject);
  const openProject = useAppStore((s) => s.openProject);

  async function handleCreate() {
    const trimmed = name.trim();
    if (!trimmed) return;
    try {
      const project = await ipc.createProject(vaultPath, trimmed);
      addProject(project);
      openProject(project.folder_name, "editor");
      onClose();
    } catch (err) {
      console.error("Failed to create project:", err);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center" onClick={onClose}>
      <div
        className="bg-surface border border-border rounded-lg p-6 w-80"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-sm font-medium text-text mb-4">New Project</h3>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleCreate();
            if (e.key === "Escape") onClose();
          }}
          placeholder="Project name"
          className="w-full px-3 py-2 bg-bg border border-border rounded text-sm text-text outline-none focus:border-accent"
        />
        <div className="flex gap-2 mt-4 justify-end">
          <button onClick={onClose} className="px-3 py-1.5 text-xs text-text-muted hover:text-text-secondary">
            Cancel
          </button>
          <button
            onClick={handleCreate}
            className="px-3 py-1.5 text-xs bg-accent text-bg rounded hover:opacity-90"
          >
            Create
          </button>
        </div>
      </div>
    </div>
  );
}
