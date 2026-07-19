/** Fixed MRBD waveguide size — matches apps/web simulator. */
export const VIEWPORT = 600;

/** D-pad intents — snake_case wire format matches Rust `DeviceIntent`. */
export type DeviceIntent = "up" | "down" | "left" | "right" | "select" | "back";

export type KeyPhase = "down" | "up";

export const KEY_BY_INTENT: Record<DeviceIntent, string> = {
  up: "ArrowUp",
  down: "ArrowDown",
  left: "ArrowLeft",
  right: "ArrowRight",
  select: "Enter",
  back: "Escape",
};
