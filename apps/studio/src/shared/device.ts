/** Fixed MRBD waveguide size — matches apps/web simulator. */
export const VIEWPORT = 600;

/** D-pad intents — wire format for Studio protocol. */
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

export const CODE_BY_INTENT: Record<DeviceIntent, string> = {
  up: "ArrowUp",
  down: "ArrowDown",
  left: "ArrowLeft",
  right: "ArrowRight",
  select: "Enter",
  back: "Escape",
};

/** Physical keys the glasses emit → device intents. */
export const INTENT_BY_KEY: Record<string, DeviceIntent> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  Enter: "select",
  Escape: "back",
};

/** Chrome fields that should keep arrow/enter for themselves. */
export function isChromeTextInput(el: EventTarget | null): boolean {
  if (!el || typeof el !== "object") return false;
  const node = el as { tagName?: string; isContentEditable?: boolean };
  const tag = node.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    tag === "BUTTON" ||
    node.isContentEditable === true
  );
}
