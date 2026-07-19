import {
  HUD_TAG,
  SeqCounter,
  SeqTracker,
  intersectCapabilities,
  negotiateProtocol,
  parseProtocolMessage,
  type Capability,
  type StudioToSurface,
  type SurfaceToStudio,
} from "../shared/protocol.js";
import { normalizeGatewayPath } from "../shared/path.js";
import type { WithoutEnvelope } from "../shared/transport.js";
import {
  fetchSurfaceConfig,
  toDisplayUrl,
  tokenFromHostname,
  type SurfaceConfig,
} from "./config.js";
import { dispatchDeviceKey, readFramePath } from "./input.js";

const frameEl = document.getElementById("app-frame");
if (!(frameEl instanceof HTMLIFrameElement)) throw new Error("Missing #app-frame");
const iframe: HTMLIFrameElement = frameEl;

let config: SurfaceConfig | null = null;
let expectedToken: string | null = null;
/** True only after a successful studio.connect. */
let bound = false;
let port: MessagePort | null = null;
let protocol = 1;
let granted: Capability[] = [];
const seq = new SeqCounter();
const inboundSeq = new SeqTracker();

function send(message: WithoutEnvelope<SurfaceToStudio>) {
  if (!port || !config) return;
  const envelope = {
    tag: HUD_TAG,
    v: protocol,
    sid: config.sessionId,
    seq: seq.next(),
    ...message,
  } as SurfaceToStudio;
  port.postMessage(envelope);
}

function currentDisplayUrl(): string {
  if (!config) return "";
  const path = readFramePath(iframe, config.gatewayOrigin);
  if (path.ok) return toDisplayUrl(config.targetOrigin, path.pathWithQuery);
  return toDisplayUrl(config.targetOrigin, config.initialPath);
}

function navigateApp(pathWithQuery: string): void {
  if (!config) return;
  const normalized = normalizeGatewayPath(pathWithQuery);
  if (!normalized) {
    send({
      kind: "preview.status",
      status: "error",
      message: "Invalid path — must stay on the pinned gateway origin",
    });
    return;
  }
  send({
    kind: "preview.status",
    status: "loading",
    displayUrl: toDisplayUrl(config.targetOrigin, normalized),
  });
  iframe.src = normalized;
}

function onFrameLoad(): void {
  if (!config || !bound) return;
  const path = readFramePath(iframe, config.gatewayOrigin);
  if (!path.ok) {
    if (path.reason === "cross-origin") {
      send({
        kind: "preview.status",
        status: "origin-escape",
        message: "App left the pinned origin",
      });
      send({ kind: "surface.closed", why: "origin-escape" });
      return;
    }
    send({
      kind: "preview.status",
      status: "target-unavailable",
      message: "App frame unavailable",
    });
    return;
  }
  send({
    kind: "preview.status",
    status: "ready",
    displayUrl: toDisplayUrl(config.targetOrigin, path.pathWithQuery),
  });
}

function handleCommand(msg: StudioToSurface): void {
  if (!config) return;
  if (msg.sid !== config.sessionId) return;

  switch (msg.kind) {
    case "studio.connect":
      break;
    case "input.key": {
      if (!granted.includes("input.key")) return;
      dispatchDeviceKey(iframe, msg.intent, msg.phase === "down" ? "keydown" : "keyup");
      break;
    }
    case "session.reload": {
      if (!granted.includes("session.reload")) return;
      send({ kind: "preview.status", status: "loading", displayUrl: currentDisplayUrl() });
      try {
        iframe.contentWindow?.location.reload();
      } catch {
        iframe.src = iframe.src;
      }
      break;
    }
    case "session.navigate": {
      if (!granted.includes("session.navigate")) return;
      navigateApp(msg.pathWithQuery);
      break;
    }
    case "session.focus": {
      if (!granted.includes("session.focus")) return;
      try {
        iframe.contentWindow?.focus();
      } catch {
        // ignore
      }
      break;
    }
    case "session.ping": {
      if (!granted.includes("session.ping")) return;
      send({ kind: "session.pong", t: msg.t });
      break;
    }
    default: {
      const _exhaustive: never = msg;
      void _exhaustive;
      break;
    }
  }
}

function releasePendingPort(messagePort: MessagePort): void {
  if (port === messagePort) port = null;
  try {
    messagePort.close();
  } catch {
    // ignore
  }
}

function acceptConnect(
  msg: Extract<StudioToSurface, { kind: "studio.connect" }>,
  messagePort: MessagePort,
): void {
  if (!config || !expectedToken) return;
  if (bound) {
    messagePort.postMessage({
      tag: HUD_TAG,
      v: protocol,
      sid: config.sessionId,
      seq: 0,
      kind: "surface.reject",
      reason: "already-bound",
    } satisfies SurfaceToStudio);
    messagePort.close();
    return;
  }

  if (Date.now() > config.expiresAt) {
    messagePort.postMessage({
      tag: HUD_TAG,
      v: protocol,
      sid: config.sessionId,
      seq: seq.next(),
      kind: "surface.reject",
      reason: "expired",
      message: "Launch descriptor expired",
    } satisfies SurfaceToStudio);
    releasePendingPort(messagePort);
    return;
  }
  if (msg.token !== expectedToken) {
    messagePort.postMessage({
      tag: HUD_TAG,
      v: protocol,
      sid: config.sessionId,
      seq: seq.next(),
      kind: "surface.reject",
      reason: "bad-token",
    } satisfies SurfaceToStudio);
    releasePendingPort(messagePort);
    return;
  }
  if (msg.sid !== config.sessionId) {
    messagePort.postMessage({
      tag: HUD_TAG,
      v: protocol,
      sid: config.sessionId,
      seq: seq.next(),
      kind: "surface.reject",
      reason: "invalid-message",
      message: "session mismatch",
    } satisfies SurfaceToStudio);
    releasePendingPort(messagePort);
    return;
  }

  const negotiated = negotiateProtocol(
    msg.ui.protocolMin,
    msg.ui.protocolMax,
    config.protocol.min,
    config.protocol.max,
  );
  if (negotiated === null) {
    messagePort.postMessage({
      tag: HUD_TAG,
      v: protocol,
      sid: config.sessionId,
      seq: seq.next(),
      kind: "surface.reject",
      reason: "version-unsupported",
      need: { protocol: config.protocol },
      message: "Incompatible Studio CLI — update with npx @hudxyz/studio@latest",
    } satisfies SurfaceToStudio);
    releasePendingPort(messagePort);
    return;
  }

  // Bind only after successful connect validation.
  bound = true;
  port = messagePort;
  protocol = negotiated;
  granted = intersectCapabilities(msg.want, [...config.capabilities]);
  inboundSeq.reset();

  send({
    kind: "surface.ready",
    protocol,
    granted,
    displayUrl: toDisplayUrl(config.targetOrigin, config.initialPath),
  });

  // Load the app only after Studio is bound so the surface iframe `load`
  // (and the parent's handshake) is not blocked by the target app.
  const initial = normalizeGatewayPath(config.initialPath) ?? "/";
  if (!iframe.getAttribute("src")) {
    iframe.addEventListener("load", onFrameLoad);
    iframe.src = initial;
  } else {
    send({ kind: "preview.status", status: "ready", displayUrl: currentDisplayUrl() });
  }
}

function attachPort(messagePort: MessagePort): void {
  // onmessage before start so queued connect is not dropped.
  messagePort.onmessage = (portEvent: MessageEvent) => {
    const parsed = parseProtocolMessage(portEvent.data);
    if (!parsed) return;

    if (parsed.kind === "studio.connect") {
      acceptConnect(parsed, messagePort);
      return;
    }

    if (!bound) return;
    if (!inboundSeq.accept(parsed.seq)) return;

    if (
      parsed.kind === "input.key" ||
      parsed.kind === "session.reload" ||
      parsed.kind === "session.navigate" ||
      parsed.kind === "session.focus" ||
      parsed.kind === "session.ping"
    ) {
      handleCommand(parsed);
    }
  };
  messagePort.start();
}

function acceptHandshake(event: MessageEvent): void {
  if (!config || !expectedToken) return;
  if (bound) {
    const extra = event.ports[0];
    if (extra && event.origin === config.uiOrigin && event.source === window.parent) {
      extra.postMessage({
        tag: HUD_TAG,
        v: protocol,
        sid: config.sessionId,
        seq: 0,
        kind: "surface.reject",
        reason: "already-bound",
      } satisfies SurfaceToStudio);
      extra.close();
    }
    return;
  }
  if (event.origin !== config.uiOrigin) return;
  if (event.source !== window.parent) return;

  const messagePort = event.ports[0];
  if (!messagePort) return;

  const data = event.data;
  if (
    data &&
    typeof data === "object" &&
    "tag" in data &&
    (data as { tag: unknown }).tag !== HUD_TAG
  ) {
    return;
  }

  // Do not set bound yet — wait for successful studio.connect.
  if (port && port !== messagePort) {
    try {
      port.close();
    } catch {
      // ignore
    }
  }
  port = messagePort;
  inboundSeq.reset();
  attachPort(messagePort);
}

/** Parent may handshake before config fetch finishes — queue until ready. */
let pendingHandshake: MessageEvent | null = null;

function onWindowMessage(event: MessageEvent): void {
  if (!event.ports[0] || event.source !== window.parent) return;

  if (!config || !expectedToken) {
    pendingHandshake = event;
    return;
  }

  acceptHandshake(event);
}

async function boot(): Promise<void> {
  expectedToken = tokenFromHostname(window.location.hostname);
  if (!expectedToken) {
    document.body.textContent = "Invalid gateway host";
    return;
  }

  // Listen before any await so Studio's load-triggered handshake is not dropped.
  window.addEventListener("message", onWindowMessage);

  try {
    config = await fetchSurfaceConfig();
  } catch (err) {
    document.body.textContent = `Failed to load config: ${err instanceof Error ? err.message : String(err)}`;
    return;
  }

  if (pendingHandshake) {
    const queued = pendingHandshake;
    pendingHandshake = null;
    acceptHandshake(queued);
  }
}

void boot();
