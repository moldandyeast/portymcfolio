import { useAppStore } from "../../store";

export function Settings() {
  const goHome = useAppStore((s) => s.goHome);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);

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
          <h3 className="settings-heading">Appearance</h3>

          <div className="settings-row">
            <div className="settings-label">
              <span className="settings-label-title">Theme</span>
              <span className="settings-label-desc">Choose light or dark mode, or match your system</span>
            </div>
            <div className="theme-switcher">
              <button
                className={`theme-option ${theme === "light" ? "active" : ""}`}
                onClick={() => setTheme("light")}
              >
                <span className="theme-icon">☀</span>
                Light
              </button>
              <button
                className={`theme-option ${theme === "dark" ? "active" : ""}`}
                onClick={() => setTheme("dark")}
              >
                <span className="theme-icon">☾</span>
                Dark
              </button>
              <button
                className={`theme-option ${theme === "system" ? "active" : ""}`}
                onClick={() => setTheme("system")}
              >
                <span className="theme-icon">◐</span>
                System
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
