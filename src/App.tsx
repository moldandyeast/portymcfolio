import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import "./App.css";
import * as ipc from "./ipc";
import { useAppStore } from "./store";
import type { Project } from "./types";

function App() {
  const vaultPath = useAppStore((s) => s.vaultPath);
  const screen = useAppStore((s) => s.screen);
  const currentProject = useAppStore((s) => s.currentProject);
  const setVault = useAppStore((s) => s.setVault);
  const updateProject = useAppStore((s) => s.updateProject);
  const recentVaults = useAppStore((s) => s.recentVaults);

  // On mount: try to restore last vault
  useEffect(() => {
    const lastVault = recentVaults[0];
    if (lastVault) {
      ipc.listProjects(lastVault).then((index) => {
        setVault(index.vault_path, index.projects);
        ipc.subscribeWatcher(index.vault_path).catch(console.error);
      }).catch(console.error);
    }
    // Run only on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Listen for watcher events
  useEffect(() => {
    const unlisten = listen<Project>("vault:project-updated", (event) => {
      updateProject(event.payload);
    });
    return () => {
      unlisten.then((fn) => fn());
    };
  }, [updateProject]);

  // No vault selected — welcome screen
  if (!vaultPath) {
    return (
      <div className="h-screen bg-bg text-text font-mono flex flex-col items-center justify-center gap-6">
        <h1 className="text-2xl font-bold">DesignVault</h1>
        <p className="text-text-muted">Select a folder to use as your vault.</p>
        <button
          onClick={handleSelectVault}
          className="px-6 py-2 bg-accent text-bg rounded hover:opacity-90 transition-opacity"
        >
          Select Vault
        </button>
        {recentVaults.length > 0 && (
          <div className="mt-4 text-sm text-text-muted">
            <p className="mb-2">Recent vaults:</p>
            <ul className="space-y-1">
              {recentVaults.map((v) => (
                <li key={v}>
                  <button
                    onClick={() => handleOpenVault(v)}
                    className="underline hover:text-text transition-colors"
                  >
                    {v}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  // Vault loaded — render screen placeholders
  return (
    <div className="h-screen bg-bg text-text font-mono flex flex-col">
      {screen === "overview" && (
        <div className="flex-1 flex items-center justify-center">
          <p className="text-text-muted">Overview screen placeholder</p>
        </div>
      )}
      {screen === "editor" && (
        <div className="flex-1 flex items-center justify-center">
          <p className="text-text-muted">
            Editor screen placeholder — {currentProject}
          </p>
        </div>
      )}
      {screen === "view" && (
        <div className="flex-1 flex items-center justify-center">
          <p className="text-text-muted">
            View screen placeholder — {currentProject}
          </p>
        </div>
      )}
    </div>
  );

  async function handleSelectVault() {
    try {
      const path = await ipc.selectVault();
      const index = await ipc.listProjects(path);
      setVault(index.vault_path, index.projects);
      await ipc.subscribeWatcher(index.vault_path);
    } catch (err) {
      console.error("Failed to select vault:", err);
    }
  }

  async function handleOpenVault(path: string) {
    try {
      const index = await ipc.listProjects(path);
      setVault(index.vault_path, index.projects);
      await ipc.subscribeWatcher(index.vault_path);
    } catch (err) {
      console.error("Failed to open vault:", err);
    }
  }
}

export default App;
