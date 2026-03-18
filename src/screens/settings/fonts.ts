export interface FontPreset {
  id: string;
  name: string;
  mono: string;
  sans: string;
  category: "curated" | "system";
}

export const FONT_PRESETS: FontPreset[] = [
  // Curated options
  { id: "sf", name: "SF Mono / System", mono: "'SF Mono', 'Menlo', monospace", sans: "-apple-system, 'Helvetica Neue', sans-serif", category: "curated" },
  { id: "jetbrains", name: "JetBrains Mono", mono: "'JetBrains Mono', 'Fira Code', monospace", sans: "'Inter', -apple-system, sans-serif", category: "curated" },
  { id: "fira", name: "Fira Code / Fira Sans", mono: "'Fira Code', monospace", sans: "'Fira Sans', -apple-system, sans-serif", category: "curated" },
  { id: "ibm", name: "IBM Plex", mono: "'IBM Plex Mono', monospace", sans: "'IBM Plex Sans', -apple-system, sans-serif", category: "curated" },
  { id: "source", name: "Source Code Pro", mono: "'Source Code Pro', monospace", sans: "'Source Sans 3', -apple-system, sans-serif", category: "curated" },
  { id: "commit", name: "Commit Mono / Satoshi", mono: "'Commit Mono', 'SF Mono', monospace", sans: "'Satoshi', -apple-system, sans-serif", category: "curated" },
  { id: "geist", name: "Geist", mono: "'Geist Mono', 'SF Mono', monospace", sans: "'Geist', -apple-system, sans-serif", category: "curated" },
];

const FONTS_KEY = "designvault:fonts";

export interface FontConfig {
  presetId: string | null;
  customMono: string;
  customSans: string;
}

export function loadFontConfig(): FontConfig {
  try {
    const raw = localStorage.getItem(FONTS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { presetId: "sf", customMono: "", customSans: "" };
}

export function saveFontConfig(config: FontConfig) {
  localStorage.setItem(FONTS_KEY, JSON.stringify(config));
}

export function applyFonts(config?: FontConfig) {
  const c = config || loadFontConfig();
  const root = document.documentElement;

  if (c.presetId === "custom") {
    if (c.customMono) root.style.setProperty("--font-mono", c.customMono);
    if (c.customSans) root.style.setProperty("--font-sans", c.customSans);
  } else if (c.presetId) {
    const preset = FONT_PRESETS.find((p) => p.id === c.presetId);
    if (preset) {
      root.style.setProperty("--font-mono", preset.mono);
      root.style.setProperty("--font-sans", preset.sans);
    }
  }
}

// Detect system fonts available (common ones to suggest)
export const SYSTEM_MONO_FONTS = [
  "SF Mono", "Menlo", "Monaco", "Consolas", "JetBrains Mono", "Fira Code",
  "Source Code Pro", "IBM Plex Mono", "Cascadia Code", "Inconsolata",
  "Roboto Mono", "Ubuntu Mono", "Commit Mono", "Geist Mono", "Hack",
  "Input Mono", "Dank Mono", "Operator Mono", "Berkeley Mono",
];

export const SYSTEM_SANS_FONTS = [
  "-apple-system", "Helvetica Neue", "Inter", "Satoshi", "Geist",
  "IBM Plex Sans", "Source Sans 3", "Fira Sans", "Roboto", "Open Sans",
  "Lato", "Nunito", "Work Sans", "DM Sans", "Plus Jakarta Sans",
  "General Sans", "Switzer", "Cabinet Grotesk",
];

// Check if a font is available on the system
export function isFontAvailable(fontName: string): boolean {
  if (fontName.startsWith("-apple-system")) return true;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  const testStr = "abcdefghijklmnopqrstuvwxyz0123456789";
  ctx.font = `16px monospace`;
  const fallbackWidth = ctx.measureText(testStr).width;
  ctx.font = `16px '${fontName}', monospace`;
  const testWidth = ctx.measureText(testStr).width;
  return testWidth !== fallbackWidth;
}
