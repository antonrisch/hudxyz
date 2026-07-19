import { Analytics, track } from "@vercel/analytics/react";
import { useEffect, useRef, useState } from "react";

import { INTENT_BY_KEY, isChromeTextInput, type DeviceIntent } from "@/shared/device";
import { isDescriptorExpired, type LaunchDescriptor } from "@/shared/launch-descriptor";
import { normalizeGatewayPath } from "@/shared/path";
import { validateTargetUrl } from "@/shared/url";
import { Dpad } from "@/web/components/dpad";
import { Stage } from "@/web/components/stage";
import { UrlBar, type LoadStatus } from "@/web/components/url-bar";
import { consumeLaunchDescriptorFromLocation } from "@/web/launch";
import {
  createMessageChannelTransport,
  type ConnectOutcome,
  type TransportState,
} from "@/web/message-channel-transport";
import type { StudioTransport } from "@/shared/transport";

type BootState =
  | { kind: "missing" }
  | { kind: "invalid"; message: string }
  | { kind: "expired" }
  | { kind: "origin-mismatch" }
  | { kind: "ready"; descriptor: LaunchDescriptor };

function bootFromLocation(): BootState {
  const result = consumeLaunchDescriptorFromLocation();
  if (!result.ok) {
    if (result.error.includes("Missing")) return { kind: "missing" };
    return { kind: "invalid", message: result.error };
  }
  if (isDescriptorExpired(result.descriptor)) return { kind: "expired" };
  const uiOrigin = result.descriptor.uiOrigin.replace(/\/$/, "");
  if (uiOrigin !== window.location.origin) return { kind: "origin-mismatch" };
  return { kind: "ready", descriptor: result.descriptor };
}

function statusLabel(state: TransportState, load: LoadStatus): string {
  if (load === "invalid") return "Invalid URL (path must stay on the pinned origin)";
  switch (state.status) {
    case "idle":
      return "Idle";
    case "connecting":
      return "Connecting to local gateway…";
    case "ready":
      return "Ready";
    case "error": {
      switch (state.code) {
        case "permission-denied":
          return "Local network permission denied — allow loopback access for Studio";
        case "gateway-unavailable":
          return state.message || "Local gateway unavailable";
        case "incompatible":
          return state.message || "Incompatible CLI — run npx @hudxyz/studio@latest";
        case "expired":
          return "Launch link expired — restart the CLI";
        case "closed":
          return `Preview closed (${state.message})`;
        case "rejected":
          return state.message || "Connection rejected";
        default: {
          const _exhaustive: never = state.code;
          return _exhaustive;
        }
      }
    }
    default: {
      const _exhaustive: never = state;
      return _exhaustive;
    }
  }
}

function pathFromDisplayUrl(displayUrl: string, targetOrigin: string): string | null {
  try {
    const url = new URL(displayUrl);
    if (url.origin !== targetOrigin) return null;
    return `${url.pathname}${url.search}` || "/";
  } catch {
    return null;
  }
}

/** Coarse allowlisted outcomes only — never URLs, tokens, or paths. */
function trackConnectOutcome(outcome: ConnectOutcome): void {
  track("studio_connect", { outcome });
}

export default function App() {
  const [boot] = useState(bootFromLocation);
  const [analyticsOn] = useState(
    () =>
      boot.kind === "ready" ||
      boot.kind === "missing" ||
      boot.kind === "origin-mismatch" ||
      boot.kind === "expired",
  );
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const transportRef = useRef<StudioTransport | null>(null);
  const pressedKeys = useRef<Set<DeviceIntent>>(new Set());

  const [transportState, setTransportState] = useState<TransportState>({ status: "idle" });
  const [urlDraft, setUrlDraft] = useState("");
  const [loadStatus, setLoadStatus] = useState<LoadStatus>("idle");
  const [statusDetail, setStatusDetail] = useState<string | undefined>();

  const descriptor = boot.kind === "ready" ? boot.descriptor : null;
  const connected = transportState.status === "ready";

  useEffect(() => {
    if (!descriptor) return;
    const iframe = iframeRef.current;
    if (!iframe) return;

    setUrlDraft(`${descriptor.targetOrigin}${descriptor.initialPath}`);
    const transport = createMessageChannelTransport({
      descriptor,
      iframe,
      onState: setTransportState,
      onConnectOutcome: trackConnectOutcome,
      onEvent: (message) => {
        if (message.kind === "preview.status") {
          if (message.displayUrl) setUrlDraft(message.displayUrl);
          if (message.status === "ready") setLoadStatus("ready");
          if (message.status === "loading") setLoadStatus("loading");
          if (message.status === "origin-escape") {
            setLoadStatus("error");
            setStatusDetail("App navigated outside the pinned origin");
            track("studio_preview", { status: "origin_escape" });
          }
          if (message.status === "target-unavailable") {
            setLoadStatus("error");
            setStatusDetail(message.message ?? "Target unavailable");
            track("studio_preview", { status: "target_unavailable" });
          }
          if (message.status === "error") {
            setLoadStatus("error");
            setStatusDetail(message.message);
            track("studio_preview", { status: "error" });
          }
        }
      },
    });
    transportRef.current = transport;

    void transport.connect().catch(() => {
      // state already set by transport
    });

    return () => {
      transport.close();
      transportRef.current = null;
    };
  }, [descriptor]);

  useEffect(() => {
    if (!connected) return;

    const release = (intent: DeviceIntent) => {
      if (!pressedKeys.current.has(intent)) return;
      pressedKeys.current.delete(intent);
      transportRef.current?.deviceKey(intent, "up");
    };

    const releaseAll = () => {
      for (const intent of [...pressedKeys.current]) release(intent);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isChromeTextInput(e.target)) return;
      const intent = INTENT_BY_KEY[e.key];
      if (!intent || e.repeat) return;
      e.preventDefault();
      if (pressedKeys.current.has(intent)) return;
      pressedKeys.current.add(intent);
      transportRef.current?.deviceKey(intent, "down");
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const intent = INTENT_BY_KEY[e.key];
      if (!intent || !pressedKeys.current.has(intent)) return;
      e.preventDefault();
      release(intent);
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", releaseAll);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") releaseAll();
    });
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", releaseAll);
      releaseAll();
    };
  }, [connected]);

  const onSubmitUrl = () => {
    if (!descriptor || !transportRef.current) return;
    const validated = validateTargetUrl(urlDraft);
    if (!validated.ok) {
      try {
        const asUrl = new URL(urlDraft, descriptor.targetOrigin);
        if (asUrl.origin !== descriptor.targetOrigin) {
          setLoadStatus("invalid");
          setStatusDetail("Origin is pinned — restart the CLI to change it");
          return;
        }
        const path = normalizeGatewayPath(`${asUrl.pathname}${asUrl.search}`);
        if (!path) {
          setLoadStatus("invalid");
          setStatusDetail("Invalid path");
          return;
        }
        transportRef.current.navigate(path);
        setLoadStatus("loading");
        return;
      } catch {
        setLoadStatus("invalid");
        setStatusDetail(validated.error);
        return;
      }
    }
    if (validated.origin !== descriptor.targetOrigin) {
      setLoadStatus("invalid");
      setStatusDetail("Origin is pinned — restart the CLI to change it");
      return;
    }
    const path = normalizeGatewayPath(validated.pathWithQuery || "/");
    if (!path) {
      setLoadStatus("invalid");
      setStatusDetail("Invalid path");
      return;
    }
    transportRef.current.navigate(path);
    setLoadStatus("loading");
  };

  const stageLabel =
    transportState.status === "ready" ? null : statusLabel(transportState, loadStatus);

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      {analyticsOn ? <Analytics /> : null}
      <header className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-3">
        <div className="flex shrink-0 items-baseline gap-2">
          <span className="text-sm font-semibold tracking-tight">hudxyz</span>
          <span className="text-xs text-muted-foreground">Studio</span>
        </div>
        {descriptor ? (
          <UrlBar
            value={urlDraft}
            status={loadStatus}
            statusMessage={statusDetail ?? statusLabel(transportState, loadStatus)}
            disabled={!connected}
            onChange={(v) => {
              setUrlDraft(v);
              if (loadStatus === "invalid") setLoadStatus("idle");
            }}
            onSubmit={onSubmitUrl}
            onReload={() => transportRef.current?.reload()}
          />
        ) : (
          <p className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground">
            Run <code className="rounded bg-muted px-1">npx @hudxyz/studio</code> to connect a local
            app
          </p>
        )}
      </header>

      <main className="flex min-h-0 flex-1 items-center justify-center gap-8 p-4">
        <Stage label={descriptor ? stageLabel : bootMessage(boot)}>
          <iframe
            ref={iframeRef}
            title="Studio surface"
            className="absolute inset-0 size-full border-0 bg-black"
            allow="loopback-network"
          />
        </Stage>
        <aside className="flex shrink-0 flex-col items-start gap-3">
          <Dpad
            disabled={!connected}
            onDown={(intent) => transportRef.current?.deviceKey(intent, "down")}
            onUp={(intent) => transportRef.current?.deviceKey(intent, "up")}
          />
          <div className="max-w-52 space-y-1 text-xs text-muted-foreground">
            <p>{statusLabel(transportState, loadStatus)}</p>
            <p>Arrows / Enter / Esc → device</p>
            <p>Inspect: Chrome DevTools → select the nested app frame</p>
            {descriptor && connected ? (
              <button
                type="button"
                className="text-left underline-offset-2 hover:underline"
                onClick={() => {
                  transportRef.current?.focus();
                  const path = pathFromDisplayUrl(urlDraft, descriptor.targetOrigin);
                  void path;
                }}
              >
                Focus target
              </button>
            ) : null}
          </div>
        </aside>
      </main>
    </div>
  );
}

function bootMessage(boot: BootState): string {
  switch (boot.kind) {
    case "missing":
      return "Waiting for local gateway…";
    case "invalid":
      return boot.message;
    case "expired":
      return "Launch link expired — restart the CLI";
    case "origin-mismatch":
      return "This page’s origin does not match the launch descriptor — use the CLI URL";
    case "ready":
      return "Connecting…";
    default: {
      const _exhaustive: never = boot;
      return _exhaustive;
    }
  }
}
