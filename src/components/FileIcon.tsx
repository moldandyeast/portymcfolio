const ICONS: Record<string, string> = {
  png: "🖼", jpg: "🖼", jpeg: "🖼", gif: "🖼", svg: "🖼", webp: "🖼",
  fig: "◎", sketch: "◎", xd: "◎",
  pdf: "📄",
  mp4: "▶", mov: "▶", webm: "▶",
};

export function FileIcon({ extension }: { extension: string }) {
  const icon = ICONS[extension.toLowerCase()] || "📁";
  return <span className="text-xl leading-none">{icon}</span>;
}
