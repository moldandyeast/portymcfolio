/**
 * Returns the hostname (and non-root pathname) of a URL, or the raw string on failure.
 * Used for displaying URLs in a compact form across the app.
 */
export function displayUrl(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname + (parsed.pathname !== "/" ? parsed.pathname : "");
  } catch {
    return url;
  }
}
