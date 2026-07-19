const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

export type UrlValidation =
  | { ok: true; url: string; origin: string; pathWithQuery: string }
  | { ok: false; error: string };

export function validateTargetUrl(raw: string): UrlValidation {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: "URL is required" };

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: "Invalid URL" };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, error: "Only http(s) URLs are supported" };
  }

  const host = parsed.hostname.toLowerCase();
  if (!LOOPBACK_HOSTS.has(host)) {
    return {
      ok: false,
      error: "Only localhost, 127.0.0.1, or ::1 targets are supported",
    };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, error: "Credentials in the URL are not allowed" };
  }

  parsed.hash = "";
  const pathWithQuery = `${parsed.pathname}${parsed.search}`;
  return { ok: true, url: parsed.href, origin: parsed.origin, pathWithQuery };
}

export function assertNever(x: never): never {
  throw new Error(`unhandled case: ${JSON.stringify(x)}`);
}
