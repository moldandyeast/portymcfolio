import { convertFileSrc } from "@tauri-apps/api/core";

// Use Tauri's asset protocol directly — no IPC roundtrip, no base64
export function getFileUrl(vaultPath: string, projectName: string, filename: string): string {
  return convertFileSrc(`${vaultPath}/${projectName}/${filename}`);
}

export function useFileUrl(vaultPath: string, projectName: string, filename: string | null): string | null {
  if (!filename) return null;
  return convertFileSrc(`${vaultPath}/${projectName}/${filename}`);
}
