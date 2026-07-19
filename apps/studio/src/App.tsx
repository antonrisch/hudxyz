import { Bug } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Dpad } from "@/components/dpad";
import { Stage } from "@/components/stage";
import { UrlBar, type LoadStatus } from "@/components/url-bar";
import { Button } from "@/components/ui/button";
import { INTENT_BY_KEY, isChromeTextInput, type DeviceIntent } from "@/lib/device";
import {
  deviceKey,
  focusTarget,
  isHostAvailable,
  navigate,
  openDevtools,
  reload,
} from "@/lib/host";
import { validateTargetUrl } from "@/lib/url";

const DEFAULT_URL = "http://localhost:3000/";

function initialUrlFromQuery(): string {
  try {
    const fromQuery = new URLSearchParams(window.location.search).get("url");
    if (!fromQuery) return DEFAULT_URL;
    const result = validateTargetUrl(fromQuery);
    return result.ok ? result.url : DEFAULT_URL;
  } catch {
    return DEFAULT_URL;
  }
}

function statusCopy(status: LoadStatus, detail?: string): string {
  switch (status) {
    case "idle":
      return "Idle";
    case "loading":
      return "Sending…";
    case "requested":
      return "Requested";
    case "invalid":
      return detail ?? "Invalid URL";
    default: {
      const _exhaustive: never = status;
      return _exhaustive;
    }
  }
}

export default function App() {
  const [urlDraft, setUrlDraft] = useState(initialUrlFromQuery);
  const [status, setStatus] = useState<LoadStatus>(isHostAvailable() ? "requested" : "idle");
  const [statusDetail, setStatusDetail] = useState<string | undefined>();
  const host = isHostAvailable();
  const pressedKeys = useRef<Set<DeviceIntent>>(new Set());

  const go = () => {
    const result = validateTargetUrl(urlDraft);
    if (!result.ok) {
      setStatus("invalid");
      setStatusDetail(result.error);
      return;
    }
    setUrlDraft(result.url);
    setStatus("loading");
    setStatusDetail(undefined);
    navigate(result.url);
    focusTarget();
    // Host has no page-load feedback yet — "requested" means navigate was sent.
    setStatus("requested");
  };

  const onReload = () => {
    setStatus("loading");
    reload();
    focusTarget();
    setStatus("requested");
  };

  // Synthetic device keys while chrome has focus. Track downs so every keyup
  // (or blur) releases even if modifiers/focus changed mid-press.
  useEffect(() => {
    if (!host) return;

    const release = (intent: DeviceIntent) => {
      if (!pressedKeys.current.has(intent)) return;
      pressedKeys.current.delete(intent);
      deviceKey(intent, "up");
    };

    const releaseAll = () => {
      for (const intent of [...pressedKeys.current]) {
        release(intent);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      // Chrome-local Inspect; native menu ⌘⌥I also works when target is focused.
      if (e.metaKey && e.altKey && e.code === "KeyI") {
        e.preventDefault();
        openDevtools();
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isChromeTextInput(e.target)) return;

      const intent = INTENT_BY_KEY[e.key];
      if (!intent) return;
      if (e.repeat) return;

      e.preventDefault();
      if (pressedKeys.current.has(intent)) return;
      pressedKeys.current.add(intent);
      deviceKey(intent, "down");
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const intent = INTENT_BY_KEY[e.key];
      if (!intent) return;
      // Always pair a prior down — do not re-check modifiers / text input.
      if (!pressedKeys.current.has(intent)) return;
      e.preventDefault();
      release(intent);
    };

    const onBlur = () => releaseAll();
    const onVis = () => {
      if (document.visibilityState === "hidden") releaseAll();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVis);
      releaseAll();
    };
  }, [host]);

  useEffect(() => {
    if (host) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey && e.altKey && e.code === "KeyI") {
        e.preventDefault();
        openDevtools();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [host]);

  useEffect(() => {
    if (!host) return;
    const id = window.setTimeout(() => focusTarget(), 100);
    return () => window.clearTimeout(id);
  }, [host]);

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <header className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3">
        <div className="flex shrink-0 items-baseline gap-2">
          <span className="text-sm font-semibold tracking-tight">hudxyz</span>
          <span className="text-xs text-muted-foreground">Studio</span>
        </div>
        <UrlBar
          value={urlDraft}
          status={status}
          statusMessage={statusCopy(status, statusDetail)}
          onChange={(v) => {
            setUrlDraft(v);
            if (status === "invalid") setStatus("idle");
          }}
          onSubmit={go}
          onReload={onReload}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="Open Web Inspector"
          title="Inspect Target (⌘⌥I)"
          onClick={() => openDevtools()}
        >
          <Bug data-icon="inline-start" />
          Inspect
        </Button>
      </header>

      <main className="flex min-h-0 flex-1 items-center justify-center gap-8 p-4">
        <Stage covered={host} label={host ? null : "Start the Rust host to load a target"} />
        <aside className="flex shrink-0 flex-col items-start gap-3">
          <Dpad />
          <div className="max-w-48 space-y-1 text-xs text-muted-foreground">
            <p>
              {statusCopy(status, statusDetail)}
              {!host ? " · browser-only preview" : null}
            </p>
            <p>Arrows / Enter / Esc → device</p>
            <p>Inspect: button or ⌘⌥I (View menu)</p>
            <button
              type="button"
              className="text-left underline-offset-2 hover:underline"
              onClick={() => focusTarget()}
            >
              Focus target
            </button>
          </div>
        </aside>
      </main>
    </div>
  );
}
