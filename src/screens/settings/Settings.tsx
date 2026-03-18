import { useState, useEffect, useCallback } from "react";
import { useAppStore } from "../../store";
import { PRESETS, deriveAccentColors } from "./themes";
import type { ThemePreset } from "./themes";

const CUSTOM_COLORS_KEY = "designvault:customColors";
const PRESET_KEY = "designvault:preset";
const ACCENT_KEY = "designvault:accent";

interface ColorVar { key: string; label: string }
const ADVANCED_GROUPS = [
  { label: "Base", vars: [
    { key: "--bg", label: "Background" }, { key: "--bg-surface", label: "Surface" },
    { key: "--bg-raised", label: "Raised" }, { key: "--border", label: "Border" },
    { key: "--border-light", label: "Border Light" }, { key: "--hover", label: "Hover" },
  ] as ColorVar[] },
  { label: "Text", vars: [
    { key: "--text", label: "Primary" }, { key: "--text-secondary", label: "Secondary" },
    { key: "--text-muted", label: "Muted" },
  ] as ColorVar[] },
  { label: "Status", vars: [
    { key: "--status-draft-fg", label: "Draft" }, { key: "--status-draft-bg", label: "Draft BG" },
    { key: "--status-review-fg", label: "Review" }, { key: "--status-review-bg", label: "Review BG" },
    { key: "--status-shipped-fg", label: "Shipped" }, { key: "--status-shipped-bg", label: "Shipped BG" },
  ] as ColorVar[] },
];

function loadCustom(): Record<string, string> {
  try { const r = localStorage.getItem(CUSTOM_COLORS_KEY); if (r) return JSON.parse(r); } catch {} return {};
}
function saveCustom(c: Record<string, string>) { localStorage.setItem(CUSTOM_COLORS_KEY, JSON.stringify(c)); }

function applyColors(colors: Record<string, string>) {
  const root = document.documentElement;
  Object.entries(colors).forEach(([k, v]) => root.style.setProperty(k, v));
}

function clearAllOverrides() {
  const root = document.documentElement;
  const allKeys = new Set<string>();
  ADVANCED_GROUPS.forEach((g) => g.vars.forEach((v) => allKeys.add(v.key)));
  ["--accent", "--accent-bg", "--link-pill-bg", "--link-pill-fg",
   "--status-progress-fg", "--status-progress-bg",
   "--bg", "--bg-surface", "--bg-raised", "--border", "--border-light", "--hover",
   "--text", "--text-secondary", "--text-muted"].forEach((k) => allKeys.add(k));
  allKeys.forEach((k) => root.style.removeProperty(k));
}

export function applyCustomColors() {
  const presetId = localStorage.getItem(PRESET_KEY);
  const accent = localStorage.getItem(ACCENT_KEY);
  const custom = loadCustom();

  if (presetId) {
    const preset = PRESETS.find((p) => p.id === presetId);
    if (preset) applyColors(preset.colors);
  }
  if (accent && presetId) {
    const preset = PRESETS.find((p) => p.id === presetId);
    if (preset) applyColors(deriveAccentColors(accent, preset.mode));
  }
  if (Object.keys(custom).length > 0) applyColors(custom);
}

function getResolved(key: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(key).trim() || "#888888";
}

export function Settings() {
  const goHome = useAppStore((s) => s.goHome);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);

  const [activePreset, setActivePreset] = useState<string>(localStorage.getItem(PRESET_KEY) || "midnight");
  const [accent, setAccent] = useState<string>(localStorage.getItem(ACCENT_KEY) || "#4a9eff");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [customColors, setCustomColors] = useState<Record<string, string>>(loadCustom());
  const [resolvedColors, setResolvedColors] = useState<Record<string, string>>({});

  const loadResolved = useCallback(() => {
    const r: Record<string, string> = {};
    ADVANCED_GROUPS.forEach((g) => g.vars.forEach((v) => {
      r[v.key] = customColors[v.key] || getResolved(v.key);
    }));
    setResolvedColors(r);
  }, [customColors]);

  useEffect(() => { const t = setTimeout(loadResolved, 60); return () => clearTimeout(t); }, [theme, activePreset, loadResolved]);

  function handlePreset(preset: ThemePreset) {
    setActivePreset(preset.id);
    localStorage.setItem(PRESET_KEY, preset.id);
    setTheme(preset.mode);

    clearAllOverrides();
    applyColors(preset.colors);

    // Update accent to match preset
    setAccent(preset.accent);
    localStorage.setItem(ACCENT_KEY, preset.accent);
    applyColors(deriveAccentColors(preset.accent, preset.mode));

    // Clear custom overrides when switching preset
    setCustomColors({});
    saveCustom({});
    setTimeout(loadResolved, 60);
  }

  function handleAccentChange(color: string) {
    setAccent(color);
    localStorage.setItem(ACCENT_KEY, color);
    const preset = PRESETS.find((p) => p.id === activePreset);
    const mode = preset?.mode || (theme === "light" ? "light" : "dark");
    applyColors(deriveAccentColors(color, mode));
  }

  function handleAdvancedChange(key: string, value: string) {
    const next = { ...customColors, [key]: value };
    setCustomColors(next);
    saveCustom(next);
    document.documentElement.style.setProperty(key, value);
    setResolvedColors((prev) => ({ ...prev, [key]: value }));
  }

  function handleResetAdvanced() {
    setCustomColors({});
    saveCustom({});
    clearAllOverrides();
    const preset = PRESETS.find((p) => p.id === activePreset);
    if (preset) {
      applyColors(preset.colors);
      applyColors(deriveAccentColors(accent, preset.mode));
    }
    setTimeout(loadResolved, 60);
  }

  const currentPreset = PRESETS.find((p) => p.id === activePreset);

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <div className="topbar">
        <div className="topbar-left">
          <button className="back-btn" onClick={goHome}>← Back</button>
          <span className="title">Settings</span>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: 24 }}>
        <div className="settings-section">

          {/* Theme Presets */}
          <h3 className="settings-heading">Theme</h3>
          <div className="preset-grid">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                className={`preset-card ${activePreset === preset.id ? "active" : ""}`}
                onClick={() => handlePreset(preset)}
              >
                <div className="preset-preview" style={{
                  background: preset.colors["--bg"],
                  borderColor: preset.colors["--border-light"],
                }}>
                  <div className="preset-dot" style={{ background: preset.accent }} />
                  <div className="preset-line" style={{ background: preset.colors["--text"] }} />
                  <div className="preset-line short" style={{ background: preset.colors["--text-muted"] }} />
                </div>
                <span className="preset-name">{preset.name}</span>
                <span className="preset-mode">{preset.mode}</span>
              </button>
            ))}
          </div>

          {/* Accent Color */}
          <div style={{ marginTop: 28 }}>
            <h3 className="settings-heading">Accent Color</h3>
            <div className="settings-row">
              <div className="settings-label">
                <span className="settings-label-title">Accent</span>
                <span className="settings-label-desc">Used for buttons, links, and highlights</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <input
                  type="color"
                  value={accent}
                  onChange={(e) => handleAccentChange(e.target.value)}
                  className="color-input"
                  style={{ width: 36, height: 36 }}
                />
                <span style={{ fontSize: 11, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>{accent}</span>
              </div>
            </div>
          </div>

          {/* Advanced */}
          <div style={{ marginTop: 28 }}>
            <button
              className="btn-ghost"
              onClick={() => setShowAdvanced(!showAdvanced)}
              style={{ fontSize: 12, padding: 0, display: "flex", alignItems: "center", gap: 6 }}
            >
              <span style={{ transition: "transform 0.15s", transform: showAdvanced ? "rotate(90deg)" : "rotate(0)" }}>▸</span>
              Advanced Customization
            </button>

            {showAdvanced && (
              <div style={{ marginTop: 16 }}>
                {Object.keys(customColors).length > 0 && (
                  <button className="btn btn-secondary" onClick={handleResetAdvanced} style={{ marginBottom: 16 }}>
                    Reset to {currentPreset?.name || "default"}
                  </button>
                )}
                {ADVANCED_GROUPS.map((group) => (
                  <div key={group.label} style={{ marginBottom: 20 }}>
                    <h3 className="settings-heading" style={{ marginBottom: 8, border: "none", paddingBottom: 0 }}>{group.label}</h3>
                    <div className="color-grid">
                      {group.vars.map((v) => (
                        <div key={v.key} className="color-swatch">
                          <input
                            type="color"
                            value={resolvedColors[v.key] || "#888888"}
                            onChange={(e) => handleAdvancedChange(v.key, e.target.value)}
                            className="color-input"
                          />
                          <div className="color-info">
                            <span className="color-label">{v.label}</span>
                            <span className="color-value">{resolvedColors[v.key] || ""}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
