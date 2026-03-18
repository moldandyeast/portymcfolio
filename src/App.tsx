import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import "./App.css";
import * as ipc from "./ipc";
import { useAppStore } from "./store";
import type { Project } from "./types";
import { Overview } from "./screens/overview/Overview";
import { Editor } from "./screens/editor/Editor";
import { View } from "./screens/view/View";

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

  // Global keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Cmd+E: toggle edit/view
      if ((e.metaKey || e.ctrlKey) && e.key === "e" && currentProject) {
        e.preventDefault();
        const store = useAppStore.getState();
        if (store.screen === "editor") store.openProject(currentProject, "view");
        else if (store.screen === "view") store.openProject(currentProject, "editor");
      }
      // Escape: go back
      if (e.key === "Escape") {
        const store = useAppStore.getState();
        if (store.searchOpen) return; // let search handle its own escape
        if (store.screen !== "overview") store.goHome();
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [currentProject]);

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

  // Vault loaded — render screens
  if (screen === "editor" && currentProject) return <Editor />;
  if (screen === "view" && currentProject) return <View />;
  return <Overview />;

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
