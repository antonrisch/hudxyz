import { CODE_BY_INTENT, KEY_BY_INTENT, type DeviceIntent } from "../shared/device.js";

function resolveInjectionTarget(doc: Document): HTMLElement | null {
  const win = doc.defaultView as (Window & { HTMLElement: typeof HTMLElement }) | null;
  if (!win?.HTMLElement) return null;

  const active = doc.activeElement instanceof win.HTMLElement ? doc.activeElement : null;
  if (active && active !== doc.body && active !== doc.documentElement) return active;

  return (
    doc.querySelector<HTMLElement>(".focusable:not([disabled]):not(.hidden)") ??
    doc.querySelector<HTMLElement>(".screen.active .focusable") ??
    doc.body ??
    doc.documentElement
  );
}

/** Match apps/web simulator: synthetic keydown/keyup + Enter click fallback. */
export function dispatchDeviceKey(
  iframe: HTMLIFrameElement | null,
  intent: DeviceIntent,
  type: "keydown" | "keyup",
): boolean {
  const win = iframe?.contentWindow;
  if (!win) return false;

  try {
    const doc = win.document;
    const target = resolveInjectionTarget(doc);
    if (!target) return false;

    target.focus?.({ preventScroll: true });

    const Ev = (win as Window & { KeyboardEvent: typeof KeyboardEvent }).KeyboardEvent;
    const key = KEY_BY_INTENT[intent];
    const handled = !target.dispatchEvent(
      new Ev(type, { key, code: CODE_BY_INTENT[intent], bubbles: true, cancelable: true }),
    );

    if (type === "keydown" && intent === "select" && !handled) {
      const activatable = target.matches(
        'button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [role="menuitem"], .focusable',
      );
      if (activatable) target.click?.();
    }

    return true;
  } catch {
    return false;
  }
}

export function readFramePath(
  iframe: HTMLIFrameElement | null,
  gatewayOrigin: string,
):
  | {
      ok: true;
      pathWithQuery: string;
    }
  | {
      ok: false;
      reason: "cross-origin" | "unavailable";
    } {
  const win = iframe?.contentWindow;
  if (!win) return { ok: false, reason: "unavailable" };
  try {
    const loc = win.location;
    if (loc.origin !== gatewayOrigin) return { ok: false, reason: "cross-origin" };
    return { ok: true, pathWithQuery: `${loc.pathname}${loc.search}` };
  } catch {
    return { ok: false, reason: "cross-origin" };
  }
}
