export interface ThemePreset {
  id: string;
  name: string;
  mode: "dark" | "light";
  accent: string;
  colors: Record<string, string>;
}

export const PRESETS: ThemePreset[] = [
  {
    id: "midnight",
    name: "Midnight",
    mode: "dark",
    accent: "#4a9eff",
    colors: {
      "--bg": "#1a1a1a", "--bg-surface": "#222", "--bg-raised": "#2a2a2a",
      "--border": "#2a2a2a", "--border-light": "#333", "--hover": "#252525",
      "--text": "#e0e0e0", "--text-secondary": "#888", "--text-muted": "#555",
    },
  },
  {
    id: "nord",
    name: "Nord",
    mode: "dark",
    accent: "#88c0d0",
    colors: {
      "--bg": "#2e3440", "--bg-surface": "#3b4252", "--bg-raised": "#434c5e",
      "--border": "#3b4252", "--border-light": "#4c566a", "--hover": "#434c5e",
      "--text": "#eceff4", "--text-secondary": "#d8dee9", "--text-muted": "#7b88a1",
    },
  },
  {
    id: "rose",
    name: "Rosé Pine",
    mode: "dark",
    accent: "#c4a7e7",
    colors: {
      "--bg": "#191724", "--bg-surface": "#1f1d2e", "--bg-raised": "#26233a",
      "--border": "#26233a", "--border-light": "#393552", "--hover": "#2a2837",
      "--text": "#e0def4", "--text-secondary": "#908caa", "--text-muted": "#6e6a86",
    },
  },
  {
    id: "github-dark",
    name: "GitHub Dark",
    mode: "dark",
    accent: "#58a6ff",
    colors: {
      "--bg": "#0d1117", "--bg-surface": "#161b22", "--bg-raised": "#21262d",
      "--border": "#21262d", "--border-light": "#30363d", "--hover": "#1c2128",
      "--text": "#c9d1d9", "--text-secondary": "#8b949e", "--text-muted": "#484f58",
    },
  },
  {
    id: "paper",
    name: "Paper",
    mode: "light",
    accent: "#2563eb",
    colors: {
      "--bg": "#f8f8f8", "--bg-surface": "#fff", "--bg-raised": "#f0f0f0",
      "--border": "#e0e0e0", "--border-light": "#d0d0d0", "--hover": "#f0f0f0",
      "--text": "#1a1a1a", "--text-secondary": "#666", "--text-muted": "#999",
    },
  },
  {
    id: "solarized-light",
    name: "Solarized",
    mode: "light",
    accent: "#268bd2",
    colors: {
      "--bg": "#fdf6e3", "--bg-surface": "#eee8d5", "--bg-raised": "#e8e1cb",
      "--border": "#d6ccb1", "--border-light": "#c9bfa0", "--hover": "#eee8d5",
      "--text": "#073642", "--text-secondary": "#586e75", "--text-muted": "#93a1a1",
    },
  },
  {
    id: "ink",
    name: "Ink",
    mode: "light",
    accent: "#111",
    colors: {
      "--bg": "#f5f5f0", "--bg-surface": "#fefefe", "--bg-raised": "#eeeee8",
      "--border": "#ddddd5", "--border-light": "#ccccc4", "--hover": "#eeeee8",
      "--text": "#111", "--text-secondary": "#555", "--text-muted": "#999",
    },
  },
];

// Derive accent-related colors from a hex accent color
export function deriveAccentColors(accent: string, mode: "dark" | "light"): Record<string, string> {
  const r = parseInt(accent.slice(1, 3), 16);
  const g = parseInt(accent.slice(3, 5), 16);
  const b = parseInt(accent.slice(5, 7), 16);

  if (mode === "dark") {
    return {
      "--accent": accent,
      "--accent-bg": `rgba(${r},${g},${b},0.1)`,
      "--link-pill-bg": `rgba(${r},${g},${b},0.12)`,
      "--link-pill-fg": accent,
      "--status-progress-fg": accent,
      "--status-progress-bg": `rgba(${r},${g},${b},0.15)`,
    };
  }
  return {
    "--accent": accent,
    "--accent-bg": `rgba(${r},${g},${b},0.08)`,
    "--link-pill-bg": `rgba(${r},${g},${b},0.1)`,
    "--link-pill-fg": accent,
    "--status-progress-fg": accent,
    "--status-progress-bg": `rgba(${r},${g},${b},0.12)`,
  };
}
