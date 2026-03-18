export interface FontPreset {
  id: string;
  name: string;
  mono: string;
  sans: string;
  category: "curated" | "system";
}

export const FONT_PRESETS: FontPreset[] = [
  { id: "poppins", name: "Poppins", mono: "'SF Mono', 'Menlo', monospace", sans: "'Poppins', sans-serif", category: "curated" },
  { id: "geist", name: "Geist", mono: "'Geist Mono', 'SF Mono', monospace", sans: "'Geist', sans-serif", category: "curated" },
  { id: "manrope", name: "Manrope", mono: "'SF Mono', 'Menlo', monospace", sans: "'Manrope', sans-serif", category: "curated" },
  { id: "inter", name: "Inter", mono: "'SF Mono', 'Menlo', monospace", sans: "'Inter', sans-serif", category: "curated" },
  { id: "iawriter", name: "iA Writer", mono: "'iA Writer Mono', 'SF Mono', monospace", sans: "'iA Writer Quattro', 'iA Writer Duo', sans-serif", category: "curated" },
  { id: "nunito", name: "Nunito", mono: "'SF Mono', 'Menlo', monospace", sans: "'Nunito', sans-serif", category: "curated" },
];

const FONTS_KEY = "designvault:fonts";

export interface FontConfig {
  presetId: string | null;
  customMono: string;
  customSans: string;
  baseSizePx: number;
}

export function loadFontConfig(): FontConfig {
  try {
    const raw = localStorage.getItem(FONTS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { presetId: "inter", customMono: "", customSans: "", baseSizePx: 13 };
}

export function saveFontConfig(config: FontConfig) {
  localStorage.setItem(FONTS_KEY, JSON.stringify(config));
}

export function applyFonts(config?: FontConfig) {
  const c = config || loadFontConfig();
  const root = document.documentElement;

  if (c.presetId === "custom") {
    if (c.customMono) root.style.setProperty("--font-mono", c.customMono);
    if (c.customSans) {
      root.style.setProperty("--font-sans", c.customSans);
      root.style.setProperty("--font-ui", c.customSans);
    }
  } else if (c.presetId) {
    const preset = FONT_PRESETS.find((p) => p.id === c.presetId);
    if (preset) {
      root.style.setProperty("--font-mono", preset.mono);
      root.style.setProperty("--font-sans", preset.sans);
      root.style.setProperty("--font-ui", preset.sans);
    }
  }

  if (c.baseSizePx) {
    root.style.setProperty("--font-size-base", `${c.baseSizePx}px`);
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
