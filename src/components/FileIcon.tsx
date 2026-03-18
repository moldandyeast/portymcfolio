import { IconImage, IconFile, IconFileText, IconVideo, IconPen } from "./Icons";

const ICON_MAP: Record<string, React.ComponentType<{ size?: number; color?: string }>> = {
  png: IconImage, jpg: IconImage, jpeg: IconImage, gif: IconImage, svg: IconImage, webp: IconImage,
  fig: IconPen, sketch: IconPen, xd: IconPen,
  pdf: IconFileText,
  mp4: IconVideo, mov: IconVideo, webm: IconVideo,
};

export function FileIcon({ extension, size = 20 }: { extension: string; size?: number }) {
  const Icon = ICON_MAP[extension.toLowerCase()] || IconFile;
  return <Icon size={size} color="var(--text-muted)" />;
}
