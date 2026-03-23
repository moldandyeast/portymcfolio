import { resolveLocalSrc } from "../utils/media";


export function useFileUrl(vaultPath: string, projectName: string, filename: string | null): string | null {
  if (!filename) return null;
  return resolveLocalSrc(filename, vaultPath, projectName);
}
