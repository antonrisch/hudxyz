import type { IncomingMessage, ServerResponse } from "node:http";
import type { Socket } from "node:net";
import { createServer as createHttpServer } from "node:http";
import { createProxyServer } from "http-proxy-3";

import { RESERVED_PATH_PREFIX, SURFACE_CONFIG_PATH } from "../shared/constants.js";
import { publicSessionConfig, type StudioSession } from "../shared/session.js";
import { expectedHostHeader, isAllowedHost, parseHostHeader } from "./security.js";
import { serveStaticUnderReserved, type StaticRoot } from "./static.js";

export type GatewayOptions = {
  session: StudioSession;
  webDist: string;
  frameAncestors: string[];
};

export type Gateway = {
  port: number;
  close: () => Promise<void>;
};

function setSurfaceEmbedHeaders(res: ServerResponse, frameAncestors: string[]): void {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
  // Only the hosted Studio UI may embed the local surface — not proxied app pages.
  res.setHeader("Content-Security-Policy", `frame-ancestors ${frameAncestors.join(" ")}`);
}

function setProxyBaselineHeaders(res: ServerResponse): void {
  // Do not set frame-ancestors on proxied app responses: the surface (same
  // tokenized origin) must be able to embed `/`. Apps may also ship their own CSP.
  res.setHeader("Cache-Control", "no-store");
}

/** Strip upstream framing locks and CORS so the same-origin surface can embed
 *  the app, and so a leaked `{token}.localhost` host cannot be read cross-origin
 *  via a wildcard Access-Control-Allow-Origin from the target. */
function stripUpstreamEmbedHeaders(headers: IncomingMessage["headers"]): void {
  delete headers["x-frame-options"];
  delete headers["access-control-allow-origin"];
  delete headers["access-control-allow-credentials"];
  delete headers["access-control-allow-headers"];
  delete headers["access-control-allow-methods"];
  delete headers["access-control-expose-headers"];
  delete headers["access-control-max-age"];

  const cspKey =
    "content-security-policy" in headers
      ? "content-security-policy"
      : "Content-Security-Policy" in headers
        ? "Content-Security-Policy"
        : null;
  if (!cspKey) return;

  const raw = headers[cspKey];
  if (raw == null) return;

  const values = Array.isArray(raw) ? raw : [raw];
  const rewritten = values
    .map((value) =>
      value
        .split(";")
        .map((part) => part.trim())
        .filter((part) => part.length > 0 && !/^frame-ancestors\b/i.test(part))
        .join("; "),
    )
    .filter((value) => value.length > 0);

  if (rewritten.length === 0) {
    delete headers[cspKey];
    return;
  }
  headers[cspKey] = rewritten.length === 1 ? rewritten[0] : rewritten;
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Content-Length", Buffer.byteLength(payload));
  res.end(payload);
}

function sendText(res: ServerResponse, status: number, body: string): void {
  res.statusCode = status;
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.end(body);
}

function targetUpstreamHost(targetOrigin: string): string {
  return new URL(targetOrigin).host;
}

export async function startGateway(options: GatewayOptions, listenPort: number): Promise<Gateway> {
  const { session, webDist, frameAncestors } = options;
  const expectedHost = expectedHostHeader(session.gatewayHost, listenPort);
  const staticRoot: StaticRoot = { dir: webDist };
  const upstreamHost = targetUpstreamHost(session.targetOrigin);

  const proxy = createProxyServer({
    target: session.targetOrigin,
    changeOrigin: false,
    ws: true,
    xfwd: true,
  });

  proxy.on("proxyReq", (proxyReq) => {
    proxyReq.setHeader("host", upstreamHost);
  });

  proxy.on("proxyReqWs", (proxyReq) => {
    proxyReq.setHeader("host", upstreamHost);
  });

  proxy.on("proxyRes", (proxyRes) => {
    stripUpstreamEmbedHeaders(proxyRes.headers);
  });

  proxy.on("error", (err, _req, res) => {
    const message = err instanceof Error ? err.message : "proxy error";
    if (res && "writeHead" in res && typeof res.writeHead === "function") {
      const httpRes = res as ServerResponse;
      if (!httpRes.headersSent) {
        httpRes.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" });
      }
      httpRes.end(`Bad gateway: ${message}`);
      return;
    }
    if (res && "destroy" in res && typeof (res as Socket).destroy === "function") {
      (res as Socket).destroy();
    }
  });

  const server = createHttpServer((req, res) => {
    void handleHttp(req, res);
  });

  async function handleHttp(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const host = parseHostHeader(req.headers.host);
    if (!host || !isAllowedHost(host, session.gatewayHost, listenPort)) {
      sendText(res, 403, `Forbidden host. Expected ${expectedHost}`);
      return;
    }

    const url = new URL(req.url ?? "/", session.gatewayOrigin);
    const pathname = url.pathname;

    if (pathname === SURFACE_CONFIG_PATH) {
      setSurfaceEmbedHeaders(res, frameAncestors);
      sendJson(res, 200, publicSessionConfig(session));
      return;
    }

    // `/` is the app document the surface embeds — proxy it. Studio loads the
    // surface via `/.hudxyz/surface.html` directly (never via a `/` redirect).
    if (pathname.startsWith(`${RESERVED_PATH_PREFIX}/`)) {
      setSurfaceEmbedHeaders(res, frameAncestors);
      const served = await serveStaticUnderReserved(req, res, staticRoot);
      if (!served) sendText(res, 404, "Not found");
      return;
    }

    if (pathname === RESERVED_PATH_PREFIX) {
      sendText(res, 404, "Not found");
      return;
    }

    setProxyBaselineHeaders(res);
    proxy.web(req, res);
  }

  server.on("upgrade", (req, socket, head) => {
    const host = parseHostHeader(req.headers.host);
    if (!host || !isAllowedHost(host, session.gatewayHost, listenPort)) {
      socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }

    const url = new URL(req.url ?? "/", session.gatewayOrigin);
    if (
      url.pathname === RESERVED_PATH_PREFIX ||
      url.pathname.startsWith(`${RESERVED_PATH_PREFIX}/`)
    ) {
      socket.write("HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }

    proxy.ws(req, socket as Socket, head);
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(listenPort, "127.0.0.1", () => {
      server.off("error", reject);
      resolve();
    });
  });

  return {
    port: listenPort,
    close: () =>
      new Promise((resolve, reject) => {
        proxy.close();
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}
