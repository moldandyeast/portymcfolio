import { create } from 'zustand';
import type { GraphLayout, OverviewMode, Project, ProjectTab, Screen, SortDir, SortField, Theme } from './types';

const RECENT_VAULTS_KEY = 'porty:recentVaults';
const THEME_KEY = 'porty:theme';
const SHOW_HIDDEN_KEY = 'porty:showHidden';
const MAX_RECENT = 5;

function loadRecentVaults(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_VAULTS_KEY);
    if (raw) return JSON.parse(raw) as string[];
  } catch {
    // ignore
  }
  return [];
}

function saveRecentVaults(vaults: string[]): void {
  localStorage.setItem(RECENT_VAULTS_KEY, JSON.stringify(vaults));
}

export interface AppState {
  vaultPath: string | null;
  recentVaults: string[];
  projects: Project[];
  screen: Screen;
  currentProject: string | null;
  projectTab: ProjectTab;
  overviewMode: OverviewMode;
  graphLayout: GraphLayout;
  sortField: SortField;
  sortDir: SortDir;
  activeTags: string[];
  searchQuery: string;
  searchOpen: boolean;
  newProjectOpen: boolean;
  showHidden: boolean;
  theme: Theme;

  setVault: (path: string, projects: Project[]) => void;
  setScreen: (screen: Screen) => void;
  openProject: (folderName: string, tab?: ProjectTab) => void;
  setProjectTab: (tab: ProjectTab) => void;
  goHome: () => void;
  setOverviewMode: (mode: OverviewMode) => void;
  setGraphLayout: (layout: GraphLayout) => void;
  setSortField: (field: SortField) => void;
  toggleSortDir: () => void;
  toggleTag: (tag: string) => void;
  setSearchOpen: (open: boolean) => void;
  setNewProjectOpen: (open: boolean) => void;
  setSearchQuery: (query: string) => void;
  updateProject: (project: Project) => void;
  removeProject: (folderName: string) => void;
  addProject: (project: Project) => void;
  setTheme: (theme: Theme) => void;
  toggleShowHidden: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  vaultPath: null,
  recentVaults: loadRecentVaults(),
  projects: [],
  screen: 'overview',
  currentProject: null,
  projectTab: 'doc',
  overviewMode: 'list',
  graphLayout: 'force',
  sortField: 'updated',
  sortDir: 'desc',
  activeTags: [],
  searchQuery: '',
  searchOpen: false,
  newProjectOpen: false,
  showHidden: localStorage.getItem(SHOW_HIDDEN_KEY) === 'true',
  theme: (localStorage.getItem(THEME_KEY) as Theme) || 'dark',

  setVault: (path, projects) =>
    set((state) => {
      const filtered = state.recentVaults.filter((v) => v !== path);
      const updated = [path, ...filtered].slice(0, MAX_RECENT);
      saveRecentVaults(updated);
      return { vaultPath: path, projects, recentVaults: updated };
    }),

  setScreen: (screen) => set({ screen }),

  openProject: (folderName, tab) =>
    set({ currentProject: folderName, screen: 'project', projectTab: tab || 'doc' }),

  setProjectTab: (tab) => set({ projectTab: tab }),

  goHome: () =>
    set({ screen: 'overview', currentProject: null }),

  setOverviewMode: (mode) => set({ overviewMode: mode }),
  setGraphLayout: (layout) => set({ graphLayout: layout }),

  setSortField: (field) => set({ sortField: field }),
  toggleSortDir: () => set((s) => ({ sortDir: s.sortDir === "asc" ? "desc" : "asc" })),

  toggleTag: (tag) =>
    set((state) => {
      const idx = state.activeTags.indexOf(tag);
      if (idx >= 0) {
        return { activeTags: state.activeTags.filter((t) => t !== tag) };
      }
      return { activeTags: [...state.activeTags, tag] };
    }),

  setSearchOpen: (open) => set({ searchOpen: open }),
  setNewProjectOpen: (open) => set({ newProjectOpen: open }),

  setSearchQuery: (query) => set({ searchQuery: query }),

  updateProject: (project) =>
    set((state) => ({
      projects: state.projects.map((p) =>
        p.folder_name === project.folder_name ? project : p
      ),
    })),

  removeProject: (folderName) =>
    set((state) => ({
      projects: state.projects.filter((p) => p.folder_name !== folderName),
    })),

  addProject: (project) =>
    set((state) => ({
      projects: [...state.projects, project],
    })),

  setTheme: (theme) => {
    localStorage.setItem(THEME_KEY, theme);
    set({ theme });
  },

  toggleShowHidden: () => set((state) => {
    const next = !state.showHidden;
    localStorage.setItem(SHOW_HIDDEN_KEY, String(next));
    return { showHidden: next };
  }),
}));
