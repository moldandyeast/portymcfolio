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
      openProject(project.folder_name, "edit");
      onClose();
    } catch (err) {
      console.error("Failed to create project:", err);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ width: 320, padding: 20 }} onClick={(e) => e.stopPropagation()}>
        <h3 style={{ fontSize: "0.923rem", fontWeight: 500, color: "var(--text)", marginBottom: 14 }}>New Project</h3>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleCreate();
            if (e.key === "Escape") onClose();
          }}
          placeholder="Project name"
          className="meta-input"
          style={{ width: "100%", marginBottom: 14 }}
        />
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={handleCreate}>Create</button>
        </div>
      </div>
    </div>
  );
}
