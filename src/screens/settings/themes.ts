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
    id: "solarized",
    name: "Solarized",
    mode: "light",
    accent: "#268bd2",
    colors: {
      "--bg": "#fdf6e3", "--bg-surface": "#eee8d5", "--bg-raised": "#e8e1cb",
      "--border": "#d6ccb1", "--border-light": "#c9bfa0", "--hover": "#eee8d5",
      "--text": "#073642", "--text-secondary": "#586e75", "--text-muted": "#93a1a1",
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
