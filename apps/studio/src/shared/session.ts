import { ALL_CAPABILITIES, type Capability, defaultGatewayProtocolRange } from "./protocol.js";
import {
  createLaunchDescriptor,
  encodeLaunchFragment,
  type LaunchDescriptor,
} from "./launch-descriptor.js";
import { DEFAULT_GATEWAY_PORT, HANDSHAKE_TTL_MS } from "./constants.js";

export type StudioSession = {
  readonly sessionId: string;
  readonly token: string;
  readonly targetOrigin: string;
  readonly initialPath: string;
  readonly gatewayHost: string;
  readonly gatewayOrigin: string;
  readonly gatewayPort: number;
  readonly uiOrigin: string;
  readonly capabilities: readonly Capability[];
  readonly protocol: { readonly min: number; readonly max: number };
  readonly startedAt: number;
  readonly expiresAt: number;
  readonly gatewayVersion: string;
};

function randomHex(bytes: number): string {
  const buf = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(buf);
  return Array.from(buf, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function createSessionToken(): string {
  // DNS-label safe; used as `{token}.localhost`.
  return randomHex(16);
}

export function createSessionId(): string {
  return randomHex(8);
}

export function gatewayHostForToken(token: string): string {
  return `${token}.localhost`;
}

export function createStudioSession(input: {
  targetOrigin: string;
  initialPath: string;
  gatewayPort?: number;
  uiOrigin: string;
  gatewayVersion: string;
  token?: string;
  sessionId?: string;
  now?: number;
  ttlMs?: number;
}): StudioSession {
  const now = input.now ?? Date.now();
  const token = input.token ?? createSessionToken();
  const sessionId = input.sessionId ?? createSessionId();
  const gatewayPort = input.gatewayPort ?? DEFAULT_GATEWAY_PORT;
  const gatewayHost = gatewayHostForToken(token);
  const gatewayOrigin = `http://${gatewayHost}:${gatewayPort}`;

  return {
    sessionId,
    token,
    targetOrigin: input.targetOrigin,
    initialPath: input.initialPath.startsWith("/") ? input.initialPath : `/${input.initialPath}`,
    gatewayHost,
    gatewayOrigin,
    gatewayPort,
    uiOrigin: input.uiOrigin.replace(/\/$/, ""),
    capabilities: [...ALL_CAPABILITIES],
    protocol: defaultGatewayProtocolRange(),
    startedAt: now,
    expiresAt: now + (input.ttlMs ?? HANDSHAKE_TTL_MS),
    gatewayVersion: input.gatewayVersion,
  };
}

export function sessionToDescriptor(session: StudioSession): LaunchDescriptor {
  return createLaunchDescriptor({
    sessionId: session.sessionId,
    token: session.token,
    targetOrigin: session.targetOrigin,
    initialPath: session.initialPath,
    gatewayOrigin: session.gatewayOrigin,
    uiOrigin: session.uiOrigin,
    gatewayVersion: session.gatewayVersion,
    capabilities: [...session.capabilities],
    now: session.startedAt,
    ttlMs: session.expiresAt - session.startedAt,
  });
}

export function buildStudioLaunchUrl(session: StudioSession): string {
  const descriptor = sessionToDescriptor(session);
  const fragment = encodeLaunchFragment(descriptor);
  return `${session.uiOrigin}/#${fragment}`;
}

/** Public config served at `/.hudxyz/config.json` — never includes the token. */
export function publicSessionConfig(session: StudioSession): Record<string, unknown> {
  return {
    sessionId: session.sessionId,
    targetOrigin: session.targetOrigin,
    initialPath: session.initialPath,
    gatewayOrigin: session.gatewayOrigin,
    uiOrigin: session.uiOrigin,
    capabilities: session.capabilities,
    protocol: session.protocol,
    expiresAt: session.expiresAt,
    gatewayVersion: session.gatewayVersion,
  };
}
