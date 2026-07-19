/**
 * Client-side mirror of Rust `validate_target_url`.
 * Host still re-validates; this is for chrome UX only.
 */
export function validateTargetUrl(
  raw: string,
): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: "Enter a URL" };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed.includes("://") ? trimmed : `http://${trimmed}`);
  } catch {
    return { ok: false, error: "Invalid URL" };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, error: "Only http(s) URLs are allowed" };
  }

  if (!parsed.hostname) {
    return { ok: false, error: "URL must include a host" };
  }

  return { ok: true, url: parsed.toString() };
}
