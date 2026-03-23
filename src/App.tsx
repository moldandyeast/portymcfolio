import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import "./App.css";
import * as ipc from "./ipc";
import { useAppStore } from "./store";
import { buildSearchIndex, updateSearchProject } from "./search";
import type { Project } from "./types";
import { Overview } from "./screens/overview/Overview";
import { ProjectScreen } from "./screens/project/ProjectScreen";
import { SearchModal } from "./screens/overview/SearchModal";
import { Settings } from "./screens/settings/Settings";
import { applyCustomColors } from "./screens/settings/Settings";
import { applyFonts } from "./screens/settings/fonts";

function App() {
  const vaultPath = useAppStore((s) => s.vaultPath);
  const screen = useAppStore((s) => s.screen);
  const currentProject = useAppStore((s) => s.currentProject);
  const setVault = useAppStore((s) => s.setVault);
  const updateProject = useAppStore((s) => s.updateProject);
  const recentVaults = useAppStore((s) => s.recentVaults);

  // Apply theme + custom colors
  const theme = useAppStore((s) => s.theme);
  useEffect(() => { applyCustomColors(); applyFonts(); }, []);
  useEffect(() => {
    const resolved = theme === "system"
      ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
      : theme;
    document.documentElement.setAttribute("data-theme", resolved);

    if (theme === "system") {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      const handler = (e: MediaQueryListEvent) => {
        document.documentElement.setAttribute("data-theme", e.matches ? "dark" : "light");
      };
      mq.addEventListener("change", handler);
      return () => mq.removeEventListener("change", handler);
    }
  }, [theme]);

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
      // Cmd+K: universal search
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        useAppStore.getState().setSearchOpen(true);
      }
      // Cmd+N: new project
      if ((e.metaKey || e.ctrlKey) && e.key === "n") {
        e.preventDefault();
        useAppStore.getState().goHome();
        useAppStore.getState().setNewProjectOpen(true);
      }
      // Cmd+1-5: project tabs
      if ((e.metaKey || e.ctrlKey) && currentProject) {
        const tabMap: Record<string, string> = { "1": "doc", "2": "canvas", "3": "carousel", "4": "grid", "5": "links", "0": "edit" };
        if (tabMap[e.key]) {
          e.preventDefault();
          useAppStore.getState().setProjectTab(tabMap[e.key] as any);
          if (useAppStore.getState().screen !== "project") useAppStore.getState().openProject(currentProject, tabMap[e.key] as any);
        }
      }
      // Cmd+9: go to overview
      if ((e.metaKey || e.ctrlKey) && e.key === "9") {
        e.preventDefault();
        useAppStore.getState().goHome();
      }
      // Escape: go back
      if (e.key === "Escape") {
        const store = useAppStore.getState();
        if (store.searchOpen) { store.setSearchOpen(false); return; }
        if (store.screen !== "overview") store.goHome();
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [currentProject]);

  // Listen for watcher events + update search index
  useEffect(() => {
    const unlisten = listen<Project>("vault:project-updated", (event) => {
      updateProject(event.payload);
      updateSearchProject(event.payload); // incremental index update
    });
    return () => {
      unlisten.then((fn) => fn());
    };
  }, [updateProject]);

  // Build search index when projects load, subscribe to store for continuous indexing
  useEffect(() => {
    const projects = useAppStore.getState().projects;
    if (projects.length > 0) buildSearchIndex(projects);

    return useAppStore.subscribe((state, prev) => {
      if (state.projects !== prev.projects) {
        buildSearchIndex(state.projects);
      }
    });
  }, []);

  const searchOpen = useAppStore((s) => s.searchOpen);
  const setSearchOpen = useAppStore((s) => s.setSearchOpen);

  // No vault selected — welcome screen
  if (!vaultPath) {
    return (
      <div className="welcome">
        <h1>Porty McFolio</h1>
        <p>Select a folder to use as your vault.</p>
        <button className="btn btn-primary" style={{ padding: "8px 24px", fontSize: 13 }} onClick={handleSelectVault}>
          Select Vault
        </button>
        {recentVaults.length > 0 && (
          <div className="recent">
            <h4>Recent vaults</h4>
            {recentVaults.map((v) => (
              <button key={v} onClick={() => handleOpenVault(v)}>
                {v.split("/").slice(-2).join("/")}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Vault loaded — render screens
  let content;
  if (screen === "settings") content = <Settings />;
  else if (screen === "project" && currentProject) content = <ProjectScreen />;
  else content = <Overview />;

  return (
    <>
      {content}
      {searchOpen && <SearchModal onClose={() => setSearchOpen(false)} />}
    </>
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
