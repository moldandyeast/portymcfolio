const ICONS: Record<string, string> = {
  png: "🖼", jpg: "🖼", jpeg: "🖼", gif: "🖼", svg: "🖼", webp: "🖼",
  fig: "◎", sketch: "◎", xd: "◎",
  pdf: "📄",
  mp4: "▶", mov: "▶", webm: "▶",
};

export function FileIcon({ extension, size = 20 }: { extension: string; size?: number }) {
  const icon = ICONS[extension.toLowerCase()] || "📁";
  return <span style={{ fontSize: size, lineHeight: 1 }}>{icon}</span>;
}
