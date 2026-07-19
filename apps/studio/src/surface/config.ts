import { SURFACE_CONFIG_PATH } from "../shared/constants.js";
import { normalizeGatewayPath } from "../shared/path.js";
import type { Capability } from "../shared/protocol.js";

export type SurfaceConfig = {
  sessionId: string;
  targetOrigin: string;
  initialPath: string;
  gatewayOrigin: string;
  uiOrigin: string;
  capabilities: Capability[];
  protocol: { min: number; max: number };
  expiresAt: number;
  gatewayVersion: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function fetchSurfaceConfig(): Promise<SurfaceConfig> {
  const res = await fetch(SURFACE_CONFIG_PATH, { cache: "no-store" });
  if (!res.ok) throw new Error(`config ${res.status}`);
  const raw: unknown = await res.json();
  if (!isRecord(raw)) throw new Error("invalid config");
  if (typeof raw.sessionId !== "string") throw new Error("invalid sessionId");
  if (typeof raw.targetOrigin !== "string") throw new Error("invalid targetOrigin");
  if (typeof raw.initialPath !== "string") throw new Error("invalid initialPath");
  if (typeof raw.gatewayOrigin !== "string") throw new Error("invalid gatewayOrigin");
  if (typeof raw.uiOrigin !== "string") throw new Error("invalid uiOrigin");
  if (!isRecord(raw.protocol)) throw new Error("invalid protocol");
  if (typeof raw.protocol.min !== "number" || typeof raw.protocol.max !== "number") {
    throw new Error("invalid protocol");
  }
  if (typeof raw.expiresAt !== "number") throw new Error("invalid expiresAt");
  if (typeof raw.gatewayVersion !== "string") throw new Error("invalid gatewayVersion");
  if (!Array.isArray(raw.capabilities)) throw new Error("invalid capabilities");

  const initialPath =
    normalizeGatewayPath(typeof raw.initialPath === "string" ? raw.initialPath : "/") ?? "/";

  return {
    sessionId: raw.sessionId,
    targetOrigin: raw.targetOrigin,
    initialPath,
    gatewayOrigin: raw.gatewayOrigin,
    uiOrigin: raw.uiOrigin.replace(/\/$/, ""),
    capabilities: raw.capabilities as Capability[],
    protocol: { min: raw.protocol.min, max: raw.protocol.max },
    expiresAt: raw.expiresAt,
    gatewayVersion: raw.gatewayVersion,
  };
}

/** Session token is encoded in `{token}.localhost`. */
export function tokenFromHostname(hostname: string): string | null {
  const bare = hostname.toLowerCase().replace(/\.$/, "");
  const match = /^([a-f0-9]{16,})\.localhost$/.exec(bare);
  return match?.[1] ?? null;
}

export function toDisplayUrl(targetOrigin: string, pathWithQuery: string): string {
  const path = pathWithQuery.startsWith("/") ? pathWithQuery : `/${pathWithQuery}`;
  return `${targetOrigin.replace(/\/$/, "")}${path}`;
}

/** @deprecated Prefer `normalizeGatewayPath` from shared/path — kept for call-site clarity. */
export { normalizeGatewayPath as normalizePathWithQuery } from "../shared/path.js";
