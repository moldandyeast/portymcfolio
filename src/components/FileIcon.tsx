import { Image, File, FileText, Video, Pen } from "geist-icons";

const ICON_MAP: Record<string, React.ComponentType<{ size?: number; color?: string }>> = {
  png: Image, jpg: Image, jpeg: Image, gif: Image, svg: Image, webp: Image,
  fig: Pen, sketch: Pen, xd: Pen,
  pdf: FileText,
  mp4: Video, mov: Video, webm: Video,
};

export function FileIcon({ extension, size = 20 }: { extension: string; size?: number }) {
  const Icon = ICON_MAP[extension.toLowerCase()] || File;
  return <Icon size={size} color="var(--text-muted)" />;
}
