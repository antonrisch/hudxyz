import { createReadStream, existsSync, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { pipeline } from "node:stream/promises";

import { RESERVED_PATH_PREFIX } from "../shared/constants.js";

export type StaticRoot = { dir: string };

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".woff2": "font/woff2",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
};

function contentTypeFor(filePath: string): string {
  return CONTENT_TYPES[path.extname(filePath).toLowerCase()] ?? "application/octet-stream";
}

/**
 * Map `/.hudxyz/<rest>` → `<webDist>/<rest>` (e.g. surface.html, assets/*).
 * Returns true if a response was written.
 */
export async function serveStaticUnderReserved(
  req: IncomingMessage,
  res: ServerResponse,
  root: StaticRoot,
): Promise<boolean> {
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  if (!url.pathname.startsWith(`${RESERVED_PATH_PREFIX}/`)) return false;

  const rest = url.pathname.slice(RESERVED_PATH_PREFIX.length + 1);
  if (!rest || rest.includes("\0")) return false;

  // Prevent path traversal.
  const resolved = path.resolve(root.dir, rest);
  const rel = path.relative(root.dir, resolved);
  if (rel.startsWith("..") || path.isAbsolute(rel)) return false;

  if (!existsSync(resolved) || !statSync(resolved).isFile()) return false;

  res.statusCode = 200;
  res.setHeader("Content-Type", contentTypeFor(resolved));
  res.setHeader("Cache-Control", "no-store");
  await pipeline(createReadStream(resolved), res);
  return true;
}
