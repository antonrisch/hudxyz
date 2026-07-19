/**
 * Normalize a path+query for same-origin gateway navigation.
 * Rejects absolute URLs, protocol-relative (`//…`), and backslash tricks.
 */
export function normalizeGatewayPath(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return "/";

  if (trimmed.startsWith("//") || trimmed.startsWith("\\\\")) return null;
  if (trimmed.includes("\\")) return null;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) return null;

  const withSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;

  try {
    const url = new URL(withSlash, "http://studio.invalid");
    if (url.origin !== "http://studio.invalid") return null;
    if (url.username || url.password) return null;
    return `${url.pathname}${url.search}` || "/";
  } catch {
    return null;
  }
}
