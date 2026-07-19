import type { DeviceIntent, KeyPhase } from "@/lib/device";

/** Commands the trusted chrome may send — mirrors Rust `ChromeCommand`. */
export type ChromeCommand =
  | { type: "navigate"; url: string }
  | { type: "reload" }
  | { type: "set_target_bounds"; x: number; y: number; width: number; height: number }
  | { type: "focus_target" }
  | { type: "device_key"; intent: DeviceIntent; phase: KeyPhase }
  | { type: "open_devtools" };

type HostIpc = {
  postMessage: (message: string) => void;
};

declare global {
  interface Window {
    ipc?: HostIpc;
  }
}

export function isHostAvailable(): boolean {
  return typeof window !== "undefined" && typeof window.ipc?.postMessage === "function";
}

/** Serialize a command for wry `window.ipc.postMessage` (and unit tests). */
export function serializeCommand(command: ChromeCommand): string {
  return JSON.stringify(command);
}

export function postCommand(command: ChromeCommand): boolean {
  if (!isHostAvailable()) {
    if (import.meta.env?.DEV) {
      console.debug("[studio] host ipc unavailable", command);
    }
    return false;
  }
  window.ipc!.postMessage(serializeCommand(command));
  return true;
}

export function navigate(url: string): boolean {
  return postCommand({ type: "navigate", url });
}

export function reload(): boolean {
  return postCommand({ type: "reload" });
}

export function setTargetBounds(bounds: {
  x: number;
  y: number;
  width: number;
  height: number;
}): boolean {
  return postCommand({ type: "set_target_bounds", ...bounds });
}

export function focusTarget(): boolean {
  return postCommand({ type: "focus_target" });
}

export function deviceKey(intent: DeviceIntent, phase: KeyPhase): boolean {
  return postCommand({ type: "device_key", intent, phase });
}

export function openDevtools(): boolean {
  return postCommand({ type: "open_devtools" });
}
