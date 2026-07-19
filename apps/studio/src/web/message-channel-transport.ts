import {
  ALL_CAPABILITIES,
  HUD_TAG,
  SeqCounter,
  SeqTracker,
  parseProtocolMessage,
  type Capability,
  type StudioToSurface,
  type SurfaceToStudio,
} from "@/shared/protocol";
import { SURFACE_PATH, UI_PROTOCOL_MAX, UI_PROTOCOL_MIN } from "@/shared/constants";
import type { DeviceIntent, KeyPhase } from "@/shared/device";
import type { LaunchDescriptor } from "@/shared/launch-descriptor";
import type { StudioTransport, WithoutEnvelope } from "@/shared/transport";

export type TransportState =
  | { status: "idle" }
  | { status: "connecting" }
  | { status: "ready"; granted: Capability[]; displayUrl: string }
  | {
      status: "error";
      code:
        | "permission-denied"
        | "gateway-unavailable"
        | "incompatible"
        | "expired"
        | "rejected"
        | "closed";
      message: string;
    };

export type ConnectOutcome =
  | "ready"
  | "permission_denied"
  | "gateway_unavailable"
  | "incompatible"
  | "expired"
  | "rejected"
  | "closed"
  | "timeout";

async function queryLocalNetworkPermission(): Promise<"granted" | "denied" | "prompt" | "unknown"> {
  try {
    const permissions = navigator.permissions;
    if (!permissions?.query) return "unknown";
    // Chromium Local Network Access (name varies across versions).
    const names = ["local-network-access", "local-network"] as const;
    for (const name of names) {
      try {
        const status = await permissions.query({ name: name as PermissionName });
        if (status.state === "denied") return "denied";
        if (status.state === "granted") return "granted";
        if (status.state === "prompt") return "prompt";
      } catch {
        // try next name
      }
    }
  } catch {
    // unsupported
  }
  return "unknown";
}

export function createMessageChannelTransport(options: {
  descriptor: LaunchDescriptor;
  iframe: HTMLIFrameElement;
  build?: string;
  onState?: (state: TransportState) => void;
  onEvent?: (message: SurfaceToStudio) => void;
  onConnectOutcome?: (outcome: ConnectOutcome) => void;
}): StudioTransport {
  const { descriptor, iframe } = options;
  const build = options.build ?? "web";
  const seq = new SeqCounter();
  const inboundSeq = new SeqTracker();
  let port: MessagePort | null = null;
  let ready = false;
  let granted: Capability[] = [];
  let protocol = descriptor.protocol.max;
  let closed = false;
  const eventHandlers = new Set<(message: SurfaceToStudio) => void>();
  if (options.onEvent) eventHandlers.add(options.onEvent);

  const setState = (state: TransportState) => options.onState?.(state);
  const reportOutcome = (outcome: ConnectOutcome) => options.onConnectOutcome?.(outcome);

  const emit = (message: SurfaceToStudio) => {
    for (const handler of eventHandlers) handler(message);
  };

  const post = (body: WithoutEnvelope<StudioToSurface>) => {
    if (!port || closed) return;
    const message = {
      tag: HUD_TAG,
      v: protocol,
      sid: descriptor.sessionId,
      seq: seq.next(),
      ...body,
    } as StudioToSurface;
    port.postMessage(message);
  };

  const onPortMessage = (event: MessageEvent) => {
    const parsed = parseProtocolMessage(event.data);
    if (!parsed) return;
    if (!inboundSeq.accept(parsed.seq)) return;

    switch (parsed.kind) {
      case "surface.ready": {
        ready = true;
        granted = parsed.granted;
        protocol = parsed.protocol;
        setState({ status: "ready", granted, displayUrl: parsed.displayUrl });
        reportOutcome("ready");
        emit(parsed);
        break;
      }
      case "surface.reject": {
        ready = false;
        const code =
          parsed.reason === "version-unsupported"
            ? "incompatible"
            : parsed.reason === "expired"
              ? "expired"
              : "rejected";
        setState({
          status: "error",
          code,
          message: parsed.message ?? parsed.reason,
        });
        reportOutcome(
          code === "incompatible" ? "incompatible" : code === "expired" ? "expired" : "rejected",
        );
        emit(parsed);
        break;
      }
      case "preview.status":
      case "session.pong":
      case "surface.closed": {
        if (parsed.kind === "surface.closed") {
          ready = false;
          setState({
            status: "error",
            code: "closed",
            message: parsed.why,
          });
          reportOutcome("closed");
        }
        emit(parsed);
        break;
      }
      default:
        break;
    }
  };

  const transport: StudioTransport = {
    get ready() {
      return ready;
    },
    get granted() {
      return granted;
    },
    async connect() {
      if (closed) throw new Error("transport closed");

      if (descriptor.uiOrigin.replace(/\/$/, "") !== window.location.origin) {
        setState({
          status: "error",
          code: "rejected",
          message: "Launch descriptor UI origin does not match this page",
        });
        reportOutcome("rejected");
        throw new Error("uiOrigin mismatch");
      }

      setState({ status: "connecting" });

      const lna = await queryLocalNetworkPermission();
      if (lna === "denied") {
        setState({
          status: "error",
          code: "permission-denied",
          message: "Local network permission denied — allow loopback access for Studio",
        });
        reportOutcome("permission_denied");
        throw new Error("permission denied");
      }

      iframe.allow = "loopback-network";

      await new Promise<void>((resolve, reject) => {
        let settled = false;
        let handedOff = false;

        const finish = (fn: () => void) => {
          if (settled) return;
          settled = true;
          cleanup();
          fn();
        };

        const failUnavailable = async (message: string) => {
          const permission = await queryLocalNetworkPermission();
          if (permission === "denied") {
            setState({
              status: "error",
              code: "permission-denied",
              message: "Local network permission denied — allow loopback access for Studio",
            });
            reportOutcome("permission_denied");
            reject(new Error("permission denied"));
            return;
          }
          setState({
            status: "error",
            code: "gateway-unavailable",
            message,
          });
          reportOutcome(message.includes("timeout") ? "timeout" : "gateway_unavailable");
          reject(new Error(message));
        };

        const timeout = window.setTimeout(() => {
          finish(() => {
            void failUnavailable("Timed out connecting to local gateway");
          });
        }, 15_000);

        const sendHandshake = () => {
          if (settled || closed || ready || handedOff) return;
          try {
            const win = iframe.contentWindow;
            if (!win) return;

            const channel = new MessageChannel();
            port = channel.port1;
            // onmessage before start
            port.onmessage = onPortMessage;
            port.start();
            handedOff = true;
            inboundSeq.reset();

            win.postMessage(
              { tag: HUD_TAG, kind: "studio.handshake", sid: descriptor.sessionId },
              descriptor.gatewayOrigin,
              [channel.port2],
            );

            post({
              kind: "studio.connect",
              token: descriptor.token,
              ui: {
                protocolMin: UI_PROTOCOL_MIN,
                protocolMax: UI_PROTOCOL_MAX,
                build,
              },
              want: [...ALL_CAPABILITIES],
            });
          } catch (err) {
            finish(() => {
              void failUnavailable(err instanceof Error ? err.message : "Failed to handshake");
            });
          }
        };

        const onIframeError = () => {
          finish(() => {
            void failUnavailable("Failed to load local surface");
          });
        };

        const waitReady = (message: SurfaceToStudio) => {
          if (message.kind === "surface.ready") {
            finish(() => resolve());
          } else if (message.kind === "surface.reject") {
            finish(() => reject(new Error(message.message ?? message.reason)));
          }
        };
        eventHandlers.add(waitReady);

        const cleanup = () => {
          iframe.removeEventListener("load", sendHandshake);
          iframe.removeEventListener("error", onIframeError);
          window.clearTimeout(timeout);
          eventHandlers.delete(waitReady);
        };

        // Attach before src so a cached/fast load cannot race past the listener.
        iframe.addEventListener("load", sendHandshake);
        iframe.addEventListener("error", onIframeError);
        iframe.src = `${descriptor.gatewayOrigin}${SURFACE_PATH}`;
      });
    },
    close() {
      closed = true;
      ready = false;
      port?.close();
      port = null;
    },
    send(message) {
      post(message);
    },
    onEvent(handler) {
      eventHandlers.add(handler);
      return () => {
        eventHandlers.delete(handler);
      };
    },
    deviceKey(intent: DeviceIntent, phase: KeyPhase) {
      post({ kind: "input.key", intent, phase });
    },
    reload() {
      post({ kind: "session.reload" });
    },
    navigate(pathWithQuery: string) {
      post({ kind: "session.navigate", pathWithQuery });
    },
    focus() {
      post({ kind: "session.focus" });
    },
    ping() {
      post({ kind: "session.ping", t: Date.now() });
    },
  };

  return transport;
}
