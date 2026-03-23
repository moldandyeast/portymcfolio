import { convertFileSrc } from "@tauri-apps/api/core";

export const VIDEO_EXTS = new Set(["mp4", "mov", "webm"]);

// Single source of truth for resolving local file paths to webview-accessible URLs
export function resolveLocalSrc(filename: string, vaultPath: string, projectName: string): string {
  if (filename.startsWith("http") || filename.startsWith("data:") || filename.startsWith("asset:") || filename.startsWith("blob:")) {
    return filename;
  }
  // If it's already an absolute path, use it directly
  if (filename.startsWith("/")) {
    return convertFileSrc(filename);
  }
  return convertFileSrc(`${vaultPath}/${projectName}/${filename}`);
}

// Resolve image/video refs in markdown text (for rendering)
export function resolveMarkdownMedia(md: string, vaultPath: string, projectName: string): string {
  let out = md;

  // Video links [▶ file.mov](file.mov) → <video> tags (wrapped in div to avoid <p> wrapping by marked)
  out = out.replace(/\[▶\s*([^\]]+)\]\(([^)]+)\)/g, (_m, _t, src) => {
    const url = resolveLocalSrc(src, vaultPath, projectName);
    return `\n\n<div class="inline-video"><video src="${url}" controls preload="metadata" playsinline></video></div>\n\n`;
  });

  // File links [📎 file.pdf](file.pdf) → styled chips
  out = out.replace(/\[📎\s*([^\]]+)\]\(([^)]+)\)/g, (_m, text) =>
    `<span style="display:inline-flex;align-items:center;gap:4px;padding:4px 12px;background:var(--bg-raised);border-radius:6px;font-size:0.923rem;color:var(--text-secondary)">📎 ${text}</span>`
  );

  // Images ![alt](file.png) → resolve local paths
  out = out.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_m, alt, src) => {
    if (src.startsWith("http") || src.startsWith("data:") || src.startsWith("asset:") || src.startsWith("blob:")) return _m;
    const url = resolveLocalSrc(src, vaultPath, projectName);
    return `![${alt}](${url})`;
  });

  // Project links [text](../folder) → clickable spans
  out = out.replace(/\[([^\]]+)\]\(\.\.\/([^)]+)\)/g, (_m, text, folder) =>
    `<span class="project-link" data-folder="${folder}">${text}</span>`
  );

  return out;
}

// Strip resolved asset URLs back to filenames for saving
const ASSET_RE = /!\[([^\]]*)\]\(((?:asset:\/\/|https?:\/\/asset\.localhost)[^)]+)\)/g;

export function stripAssetUrls(md: string): string {
  return md.replace(ASSET_RE, (_m, alt, src) => {
    // The URL is asset://localhost/<encodeURIComponent(fullPath)>
    // Decode the last segment, then extract just the basename
    const parts = src.split("/");
    const decoded = decodeURIComponent(parts[parts.length - 1]);
    // decoded may be a full path like /Users/someone/.../file.png — extract just the filename
    const basename = decoded.split("/").pop() || decoded;
    return `![${alt}](${basename})`;
  });
}
