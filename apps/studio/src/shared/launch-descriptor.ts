import {
  ALL_CAPABILITIES,
  type Capability,
  defaultGatewayProtocolRange,
  isCapability,
} from "./protocol.js";
import { HANDSHAKE_TTL_MS } from "./constants.js";

export const DESCRIPTOR_MAJOR = 1 as const;

export interface LaunchDescriptorV1 {
  v: 1;
  sessionId: string;
  token: string;
  targetOrigin: string;
  initialPath: string;
  gatewayOrigin: string;
  uiOrigin: string;
  capabilities: Capability[];
  protocol: { min: number; max: number };
  expiresAt: number;
  gatewayVersion: string;
}

export type LaunchDescriptor = LaunchDescriptorV1;

export type DescriptorParseResult =
  | { ok: true; descriptor: LaunchDescriptor }
  | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function createLaunchDescriptor(input: {
  sessionId: string;
  token: string;
  targetOrigin: string;
  initialPath: string;
  gatewayOrigin: string;
  uiOrigin: string;
  gatewayVersion: string;
  capabilities?: Capability[];
  now?: number;
  ttlMs?: number;
}): LaunchDescriptorV1 {
  const now = input.now ?? Date.now();
  return {
    v: 1,
    sessionId: input.sessionId,
    token: input.token,
    targetOrigin: input.targetOrigin,
    initialPath: input.initialPath,
    gatewayOrigin: input.gatewayOrigin,
    uiOrigin: input.uiOrigin,
    capabilities: input.capabilities ?? [...ALL_CAPABILITIES],
    protocol: defaultGatewayProtocolRange(),
    expiresAt: now + (input.ttlMs ?? HANDSHAKE_TTL_MS),
    gatewayVersion: input.gatewayVersion,
  };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  const b64 = globalThis.btoa(binary);
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(encoded: string): Uint8Array {
  const padded = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
  const binary = globalThis.atob(padded + pad);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export function encodeLaunchFragment(descriptor: LaunchDescriptor): string {
  const json = JSON.stringify(descriptor);
  const bytes = new TextEncoder().encode(json);
  return `d=${bytesToBase64Url(bytes)}`;
}

export function decodeLaunchFragment(fragment: string): DescriptorParseResult {
  const raw = fragment.startsWith("#") ? fragment.slice(1) : fragment;
  const params = new URLSearchParams(raw);
  const encoded = params.get("d");
  if (!encoded) return { ok: false, error: "Missing launch descriptor" };

  try {
    const bytes = base64UrlToBytes(encoded);
    const json = new TextDecoder().decode(bytes);
    const parsed: unknown = JSON.parse(json);
    return migrateDescriptor(parsed);
  } catch {
    return { ok: false, error: "Invalid launch descriptor" };
  }
}

export function migrateDescriptor(raw: unknown): DescriptorParseResult {
  if (!isRecord(raw) || typeof raw.v !== "number") {
    return { ok: false, error: "Invalid launch descriptor version" };
  }

  switch (raw.v) {
    case 1:
      return parseV1(raw);
    default:
      return {
        ok: false,
        error: `Descriptor v${raw.v} is newer than this UI; refresh the tab`,
      };
  }
}

function parseV1(raw: Record<string, unknown>): DescriptorParseResult {
  if (typeof raw.sessionId !== "string" || !raw.sessionId) {
    return { ok: false, error: "Invalid sessionId" };
  }
  if (typeof raw.token !== "string" || raw.token.length < 16) {
    return { ok: false, error: "Invalid token" };
  }
  if (typeof raw.targetOrigin !== "string") return { ok: false, error: "Invalid targetOrigin" };
  if (typeof raw.initialPath !== "string") return { ok: false, error: "Invalid initialPath" };
  if (typeof raw.gatewayOrigin !== "string") return { ok: false, error: "Invalid gatewayOrigin" };
  if (typeof raw.uiOrigin !== "string") return { ok: false, error: "Invalid uiOrigin" };
  if (typeof raw.expiresAt !== "number") return { ok: false, error: "Invalid expiresAt" };
  if (typeof raw.gatewayVersion !== "string") {
    return { ok: false, error: "Invalid gatewayVersion" };
  }
  if (!isRecord(raw.protocol)) return { ok: false, error: "Invalid protocol range" };
  if (typeof raw.protocol.min !== "number" || typeof raw.protocol.max !== "number") {
    return { ok: false, error: "Invalid protocol range" };
  }
  if (!Array.isArray(raw.capabilities) || !raw.capabilities.every(isCapability)) {
    return { ok: false, error: "Invalid capabilities" };
  }

  return {
    ok: true,
    descriptor: {
      v: 1,
      sessionId: raw.sessionId,
      token: raw.token,
      targetOrigin: raw.targetOrigin,
      initialPath: raw.initialPath,
      gatewayOrigin: raw.gatewayOrigin,
      uiOrigin: raw.uiOrigin,
      capabilities: raw.capabilities,
      protocol: { min: raw.protocol.min, max: raw.protocol.max },
      expiresAt: raw.expiresAt,
      gatewayVersion: raw.gatewayVersion,
    },
  };
}

export function isDescriptorExpired(descriptor: LaunchDescriptor, now = Date.now()): boolean {
  return now > descriptor.expiresAt;
}

/**
 * Coarse fields only for logs / analytics.
 * Never include token, target URL/path, gateway origin, or ui origin.
 */
export function redactDescriptor(descriptor: LaunchDescriptor): Record<string, unknown> {
  return {
    v: descriptor.v,
    protocolMax: descriptor.protocol.max,
    gatewayVersion: descriptor.gatewayVersion,
    capabilityCount: descriptor.capabilities.length,
  };
}
