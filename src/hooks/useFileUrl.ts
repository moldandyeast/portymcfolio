import { useState, useEffect } from "react";
import * as ipc from "../ipc";

const cache = new Map<string, string>();

export function useFileUrl(vaultPath: string, projectName: string, filename: string | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  const key = filename ? `${vaultPath}/${projectName}/${filename}` : null;

  useEffect(() => {
    if (!key || !filename) { setUrl(null); return; }

    // Check cache
    const cached = cache.get(key);
    if (cached) { setUrl(cached); return; }

    ipc.readFileBase64(vaultPath, projectName, filename)
      .then((dataUrl) => {
        cache.set(key, dataUrl);
        setUrl(dataUrl);
      })
      .catch((err) => {
        console.error("Failed to load file:", filename, err);
        setUrl(null);
      });
  }, [key, vaultPath, projectName, filename]);

  return url;
}

// Non-hook version for batch loading
export async function getFileUrl(vaultPath: string, projectName: string, filename: string): Promise<string> {
  const key = `${vaultPath}/${projectName}/${filename}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const dataUrl = await ipc.readFileBase64(vaultPath, projectName, filename);
  cache.set(key, dataUrl);
  return dataUrl;
}
