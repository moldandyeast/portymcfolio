import { useState, useEffect, useCallback } from "react";
import { useAppStore } from "../../store";

const CUSTOM_COLORS_KEY = "designvault:customColors";

interface ColorGroup {
  label: string;
  vars: { key: string; label: string }[];
}

const COLOR_GROUPS: ColorGroup[] = [
  {
    label: "Base",
    vars: [
      { key: "--bg", label: "Background" },
      { key: "--bg-surface", label: "Surface" },
      { key: "--bg-raised", label: "Raised" },
      { key: "--border", label: "Border" },
      { key: "--border-light", label: "Border Light" },
      { key: "--hover", label: "Hover" },
    ],
  },
  {
    label: "Text",
    vars: [
      { key: "--text", label: "Primary" },
      { key: "--text-secondary", label: "Secondary" },
      { key: "--text-muted", label: "Muted" },
    ],
  },
  {
    label: "Accent",
    vars: [
      { key: "--accent", label: "Accent" },
      { key: "--link-pill-bg", label: "Link Pill BG" },
      { key: "--link-pill-fg", label: "Link Pill Text" },
    ],
  },
  {
    label: "Status",
    vars: [
      { key: "--status-draft-fg", label: "Draft" },
      { key: "--status-draft-bg", label: "Draft BG" },
      { key: "--status-progress-fg", label: "In Progress" },
      { key: "--status-progress-bg", label: "In Progress BG" },
      { key: "--status-review-fg", label: "Review" },
      { key: "--status-review-bg", label: "Review BG" },
      { key: "--status-shipped-fg", label: "Shipped" },
      { key: "--status-shipped-bg", label: "Shipped BG" },
    ],
  },
  {
    label: "Tags",
    vars: [
      { key: "--tag-0-fg", label: "Tag 1" },
      { key: "--tag-0-bg", label: "Tag 1 BG" },
      { key: "--tag-1-fg", label: "Tag 2" },
      { key: "--tag-1-bg", label: "Tag 2 BG" },
      { key: "--tag-2-fg", label: "Tag 3" },
      { key: "--tag-2-bg", label: "Tag 3 BG" },
      { key: "--tag-3-fg", label: "Tag 4" },
      { key: "--tag-3-bg", label: "Tag 4 BG" },
      { key: "--tag-4-fg", label: "Tag 5" },
      { key: "--tag-4-bg", label: "Tag 5 BG" },
      { key: "--tag-5-fg", label: "Tag 6" },
      { key: "--tag-5-bg", label: "Tag 6 BG" },
    ],
  },
];

function loadCustomColors(): Record<string, string> {
  try {
    const raw = localStorage.getItem(CUSTOM_COLORS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return {};
}

function saveCustomColors(colors: Record<string, string>) {
  localStorage.setItem(CUSTOM_COLORS_KEY, JSON.stringify(colors));
}

export function applyCustomColors() {
  const colors = loadCustomColors();
  const root = document.documentElement;
  Object.entries(colors).forEach(([key, value]) => {
    root.style.setProperty(key, value);
  });
}

export function clearCustomColors() {
  localStorage.removeItem(CUSTOM_COLORS_KEY);
  const root = document.documentElement;
  COLOR_GROUPS.forEach((g) => g.vars.forEach((v) => root.style.removeProperty(v.key)));
}

function getResolvedColor(key: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(key).trim();
}

function ColorSwatch({ varKey, label, value, onChange }: {
  varKey: string;
  label: string;
  value: string;
  onChange: (key: string, value: string) => void;
}) {
  return (
    <div className="color-swatch">
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(varKey, e.target.value)}
        className="color-input"
      />
      <div className="color-info">
        <span className="color-label">{label}</span>
        <span className="color-value">{value}</span>
      </div>
    </div>
  );
}

export function Settings() {
  const goHome = useAppStore((s) => s.goHome);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const [customColors, setCustomColors] = useState<Record<string, string>>(loadCustomColors());
  const [resolvedColors, setResolvedColors] = useState<Record<string, string>>({});

  // Load resolved colors on mount and theme change
  const loadResolved = useCallback(() => {
    const resolved: Record<string, string> = {};
    COLOR_GROUPS.forEach((g) =>
      g.vars.forEach((v) => {
        resolved[v.key] = customColors[v.key] || getResolvedColor(v.key) || "#888888";
      })
    );
    setResolvedColors(resolved);
  }, [customColors]);

  useEffect(() => {
    // Small delay to let theme CSS apply first
    const t = setTimeout(loadResolved, 50);
    return () => clearTimeout(t);
  }, [theme, loadResolved]);

  function handleColorChange(key: string, value: string) {
    const next = { ...customColors, [key]: value };
    setCustomColors(next);
    saveCustomColors(next);
    document.documentElement.style.setProperty(key, value);
    setResolvedColors((prev) => ({ ...prev, [key]: value }));
  }

  function handleReset() {
    clearCustomColors();
    setCustomColors({});
    setTimeout(loadResolved, 50);
  }

  function handleResetGroup(group: ColorGroup) {
    const next = { ...customColors };
    group.vars.forEach((v) => {
      delete next[v.key];
      document.documentElement.style.removeProperty(v.key);
    });
    setCustomColors(next);
    saveCustomColors(next);
    setTimeout(loadResolved, 50);
  }

  const hasCustom = Object.keys(customColors).length > 0;

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <div className="topbar">
        <div className="topbar-left">
          <button className="back-btn" onClick={goHome}>← Back</button>
          <span className="title">Settings</span>
        </div>
        {hasCustom && (
          <div className="topbar-right">
            <button className="btn btn-secondary" onClick={handleReset}>Reset All Colors</button>
          </div>
        )}
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: 24 }}>
        <div className="settings-section">
          {/* Theme Mode */}
          <h3 className="settings-heading">Theme</h3>
          <div className="settings-row">
            <div className="settings-label">
              <span className="settings-label-title">Mode</span>
              <span className="settings-label-desc">Light, dark, or match system</span>
            </div>
            <div className="theme-switcher">
              <button className={`theme-option ${theme === "light" ? "active" : ""}`} onClick={() => setTheme("light")}>
                <span className="theme-icon">☀</span> Light
              </button>
              <button className={`theme-option ${theme === "dark" ? "active" : ""}`} onClick={() => setTheme("dark")}>
                <span className="theme-icon">☾</span> Dark
              </button>
              <button className={`theme-option ${theme === "system" ? "active" : ""}`} onClick={() => setTheme("system")}>
                <span className="theme-icon">◐</span> System
              </button>
            </div>
          </div>

          {/* Color Groups */}
          {COLOR_GROUPS.map((group) => (
            <div key={group.label} style={{ marginTop: 32 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h3 className="settings-heading" style={{ margin: 0, border: "none", paddingBottom: 0 }}>{group.label}</h3>
                {group.vars.some((v) => customColors[v.key]) && (
                  <button className="btn-ghost" style={{ fontSize: 10 }} onClick={() => handleResetGroup(group)}>
                    Reset
                  </button>
                )}
              </div>
              <div className="color-grid">
                {group.vars.map((v) => (
                  <ColorSwatch
                    key={v.key}
                    varKey={v.key}
                    label={v.label}
                    value={resolvedColors[v.key] || "#888888"}
                    onChange={handleColorChange}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
