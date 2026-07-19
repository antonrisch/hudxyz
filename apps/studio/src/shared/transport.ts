import type { Capability, StudioToSurface, SurfaceToStudio } from "./protocol.js";
import type { DeviceIntent, KeyPhase } from "./device.js";

/** Distributive omit so discriminated unions keep their per-kind fields. */
export type WithoutEnvelope<T> = T extends unknown ? Omit<T, "tag" | "v" | "sid" | "seq"> : never;

/**
 * UI-facing transport. Browser MVP uses MessageChannel after a one-time
 * postMessage handshake; a future desktop host can implement the same shape.
 */
export type StudioTransport = {
  readonly ready: boolean;
  readonly granted: readonly Capability[];
  connect(): Promise<void>;
  close(): void;
  send(message: WithoutEnvelope<StudioToSurface>): void;
  onEvent(handler: (message: SurfaceToStudio) => void): () => void;
  deviceKey(intent: DeviceIntent, phase: KeyPhase): void;
  reload(): void;
  navigate(pathWithQuery: string): void;
  focus(): void;
  ping(): void;
};
