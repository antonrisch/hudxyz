import type { DeviceIntent, KeyPhase } from "./device.js";
import { GATEWAY_PROTOCOL, UI_PROTOCOL_MAX, UI_PROTOCOL_MIN } from "./constants.js";

export const HUD_TAG = "hud.studio" as const;

export type Capability =
  | "input.key"
  | "session.reload"
  | "session.navigate"
  | "session.focus"
  | "session.ping";

export const ALL_CAPABILITIES: readonly Capability[] = [
  "input.key",
  "session.reload",
  "session.navigate",
  "session.focus",
  "session.ping",
] as const;

export type PreviewStatus =
  | "connecting"
  | "ready"
  | "loading"
  | "target-unavailable"
  | "origin-escape"
  | "permission-denied"
  | "gateway-unavailable"
  | "incompatible"
  | "error";

export type RejectReason =
  | "bad-token"
  | "bad-origin"
  | "expired"
  | "already-bound"
  | "version-unsupported"
  | "invalid-message";

export interface Envelope {
  tag: typeof HUD_TAG;
  v: number;
  sid: string;
  seq: number;
}

/** Hosted UI → local surface (over MessagePort after handshake). */
export type StudioToSurface =
  | (Envelope & {
      kind: "studio.connect";
      token: string;
      ui: { protocolMin: number; protocolMax: number; build: string };
      want: Capability[];
    })
  | (Envelope & {
      kind: "input.key";
      phase: KeyPhase;
      intent: DeviceIntent;
    })
  | (Envelope & { kind: "session.reload" })
  | (Envelope & { kind: "session.navigate"; pathWithQuery: string })
  | (Envelope & { kind: "session.focus" })
  | (Envelope & { kind: "session.ping"; t: number });

/** Local surface → hosted UI. */
export type SurfaceToStudio =
  | (Envelope & {
      kind: "surface.ready";
      protocol: number;
      granted: Capability[];
      displayUrl: string;
    })
  | (Envelope & {
      kind: "surface.reject";
      reason: RejectReason;
      need?: { protocol: { min: number; max: number }; minCli?: string };
      message?: string;
    })
  | (Envelope & {
      kind: "preview.status";
      status: PreviewStatus;
      message?: string;
      displayUrl?: string;
    })
  | (Envelope & { kind: "session.pong"; t: number })
  | (Envelope & {
      kind: "surface.closed";
      why: "target-down" | "cli-exit" | "idle-timeout" | "origin-escape";
    });

export type ProtocolMessage = StudioToSurface | SurfaceToStudio;

export function isCapability(value: unknown): value is Capability {
  return (
    value === "input.key" ||
    value === "session.reload" ||
    value === "session.navigate" ||
    value === "session.focus" ||
    value === "session.ping"
  );
}

export function negotiateProtocol(
  uiMin: number,
  uiMax: number,
  gwMin: number,
  gwMax: number,
): number | null {
  const min = Math.max(uiMin, gwMin);
  const max = Math.min(uiMax, gwMax);
  if (min > max) return null;
  return max;
}

export function intersectCapabilities(want: Capability[], advertised: Capability[]): Capability[] {
  const set = new Set(advertised);
  return want.filter((c) => set.has(c));
}

export function defaultUiProtocolRange(): { min: number; max: number } {
  return { min: UI_PROTOCOL_MIN, max: UI_PROTOCOL_MAX };
}

export function defaultGatewayProtocolRange(): { min: number; max: number } {
  return { min: GATEWAY_PROTOCOL, max: GATEWAY_PROTOCOL };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function parseEnvelope(data: unknown): Envelope | null {
  if (!isRecord(data)) return null;
  if (data.tag !== HUD_TAG) return null;
  if (typeof data.v !== "number" || !Number.isInteger(data.v)) return null;
  if (typeof data.sid !== "string" || data.sid.length === 0) return null;
  if (typeof data.seq !== "number" || !Number.isInteger(data.seq) || data.seq < 0) return null;
  return { tag: HUD_TAG, v: data.v, sid: data.sid, seq: data.seq };
}

/** Drop unknown kinds safely; return null when the message is not for us. */
export function parseProtocolMessage(data: unknown): ProtocolMessage | null {
  const env = parseEnvelope(data);
  if (!env || !isRecord(data)) return null;
  const kind = data.kind;
  if (typeof kind !== "string") return null;

  switch (kind) {
    case "studio.connect": {
      if (typeof data.token !== "string") return null;
      if (!isRecord(data.ui)) return null;
      if (typeof data.ui.protocolMin !== "number" || typeof data.ui.protocolMax !== "number") {
        return null;
      }
      if (typeof data.ui.build !== "string") return null;
      if (!Array.isArray(data.want) || !data.want.every(isCapability)) return null;
      return {
        ...env,
        kind,
        token: data.token,
        ui: {
          protocolMin: data.ui.protocolMin,
          protocolMax: data.ui.protocolMax,
          build: data.ui.build,
        },
        want: data.want,
      };
    }
    case "input.key": {
      if (data.phase !== "down" && data.phase !== "up") return null;
      if (
        data.intent !== "up" &&
        data.intent !== "down" &&
        data.intent !== "left" &&
        data.intent !== "right" &&
        data.intent !== "select" &&
        data.intent !== "back"
      ) {
        return null;
      }
      return { ...env, kind, phase: data.phase, intent: data.intent };
    }
    case "session.reload":
    case "session.focus":
      return { ...env, kind };
    case "session.navigate": {
      if (typeof data.pathWithQuery !== "string") return null;
      return { ...env, kind, pathWithQuery: data.pathWithQuery };
    }
    case "session.ping":
    case "session.pong": {
      if (typeof data.t !== "number") return null;
      return { ...env, kind, t: data.t };
    }
    case "surface.ready": {
      if (typeof data.protocol !== "number") return null;
      if (!Array.isArray(data.granted) || !data.granted.every(isCapability)) return null;
      if (typeof data.displayUrl !== "string") return null;
      return {
        ...env,
        kind,
        protocol: data.protocol,
        granted: data.granted,
        displayUrl: data.displayUrl,
      };
    }
    case "surface.reject": {
      if (
        data.reason !== "bad-token" &&
        data.reason !== "bad-origin" &&
        data.reason !== "expired" &&
        data.reason !== "already-bound" &&
        data.reason !== "version-unsupported" &&
        data.reason !== "invalid-message"
      ) {
        return null;
      }
      return {
        ...env,
        kind,
        reason: data.reason,
        need: isRecord(data.need)
          ? {
              protocol: isRecord(data.need.protocol)
                ? {
                    min: Number(data.need.protocol.min),
                    max: Number(data.need.protocol.max),
                  }
                : { min: GATEWAY_PROTOCOL, max: GATEWAY_PROTOCOL },
              minCli: typeof data.need.minCli === "string" ? data.need.minCli : undefined,
            }
          : undefined,
        message: typeof data.message === "string" ? data.message : undefined,
      };
    }
    case "preview.status": {
      const status = data.status;
      if (
        status !== "connecting" &&
        status !== "ready" &&
        status !== "loading" &&
        status !== "target-unavailable" &&
        status !== "origin-escape" &&
        status !== "permission-denied" &&
        status !== "gateway-unavailable" &&
        status !== "incompatible" &&
        status !== "error"
      ) {
        return null;
      }
      return {
        ...env,
        kind,
        status,
        message: typeof data.message === "string" ? data.message : undefined,
        displayUrl: typeof data.displayUrl === "string" ? data.displayUrl : undefined,
      };
    }
    case "surface.closed": {
      if (
        data.why !== "target-down" &&
        data.why !== "cli-exit" &&
        data.why !== "idle-timeout" &&
        data.why !== "origin-escape"
      ) {
        return null;
      }
      return { ...env, kind, why: data.why };
    }
    default:
      // Unknown kind — drop for forward compatibility.
      return null;
  }
}

export class SeqCounter {
  #n = 0;
  next(): number {
    return this.#n++;
  }
}

/** Drop duplicate / out-of-order inbound sequences from a single peer. */
export class SeqTracker {
  #last = -1;

  accept(seq: number): boolean {
    if (!Number.isInteger(seq) || seq < 0 || seq <= this.#last) return false;
    this.#last = seq;
    return true;
  }

  reset(): void {
    this.#last = -1;
  }
}
