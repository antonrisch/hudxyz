import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, describe, it } from "node:test";
import { WebSocket, WebSocketServer } from "ws";

import { assertWebDist, findPackageRoot } from "../cli/paths.js";
import { SURFACE_CONFIG_PATH, SURFACE_PATH } from "../shared/constants.js";
import { createStudioSession } from "../shared/session.js";
import { startGateway } from "./server.js";

async function listen(server: ReturnType<typeof createServer>): Promise<number> {
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");
  return addr.port;
}

describe("gateway integration", () => {
  let target: ReturnType<typeof createServer>;
  let targetPort = 0;
  let gateway: Awaited<ReturnType<typeof startGateway>>;
  let session: ReturnType<typeof createStudioSession>;
  let wss: WebSocketServer;

  before(async () => {
    target = createServer((req, res) => {
      if (req.url === "/api/ping") {
        res.writeHead(200, {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        });
        res.end(JSON.stringify({ ok: true }));
        return;
      }
      if (req.url?.startsWith("/echo-query")) {
        res.writeHead(201, { "Content-Type": "text/plain", "X-Upstream": "yes" });
        res.end(`q=${new URL(req.url, "http://127.0.0.1").search}`);
        return;
      }
      // Mimic Next.js / typical apps that refuse framing.
      res.writeHead(200, {
        "Content-Type": "text/plain",
        "X-Frame-Options": "DENY",
        "Content-Security-Policy": "default-src 'self'; frame-ancestors 'none'",
        "Access-Control-Allow-Origin": "*",
      });
      res.end(`path:${req.url}`);
    });
    wss = new WebSocketServer({ server: target });
    wss.on("connection", (socket) => {
      socket.send("hi");
    });
    targetPort = await listen(target);

    const probe = createServer();
    const gport = await listen(probe);
    await new Promise<void>((resolve, reject) =>
      probe.close((err) => (err ? reject(err) : resolve())),
    );

    const root = findPackageRoot();
    const webDist = assertWebDist(root);
    session = createStudioSession({
      targetOrigin: `http://127.0.0.1:${targetPort}`,
      initialPath: "/",
      gatewayPort: gport,
      uiOrigin: "http://127.0.0.1:5174",
      gatewayVersion: "0.0.1-test",
      token: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      sessionId: "integration",
    });

    gateway = await startGateway(
      {
        session,
        webDist,
        frameAncestors: [session.uiOrigin],
      },
      gport,
    );
  });

  after(async () => {
    await gateway.close();
    wss.close();
    await new Promise<void>((resolve, reject) =>
      target.close((err) => (err ? reject(err) : resolve())),
    );
  });

  async function gwFetch(path: string): Promise<Response> {
    // Use the tokenized *.localhost hostname so Host matches (fetch cannot override Host).
    return fetch(`http://${session.gatewayHost}:${session.gatewayPort}${path}`);
  }

  it("serves config without token", async () => {
    const res = await gwFetch(SURFACE_CONFIG_PATH);
    assert.equal(res.status, 200);
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body.sessionId, "integration");
    assert.equal("token" in body, false);
  });

  it("serves surface html", async () => {
    const res = await gwFetch(SURFACE_PATH);
    assert.equal(res.status, 200);
    const text = await res.text();
    assert.match(text, /app-frame/);
  });

  it("pins frame-ancestors on surface only", async () => {
    const surface = await gwFetch(SURFACE_PATH);
    assert.equal(
      surface.headers.get("content-security-policy"),
      `frame-ancestors ${session.uiOrigin}`,
    );

    const proxied = await gwFetch("/api/ping");
    assert.equal(proxied.status, 200);
    assert.equal(proxied.headers.get("content-security-policy"), null);
  });

  it("proxies / as the app document (not a surface redirect)", async () => {
    const res = await gwFetch("/");
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-security-policy"), "default-src 'self'");
    assert.equal(res.headers.get("x-frame-options"), null);
    assert.equal(res.headers.get("access-control-allow-origin"), null);
    assert.equal(await res.text(), "path:/");
  });

  it("strips upstream CORS on proxied responses", async () => {
    const res = await gwFetch("/api/ping");
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("access-control-allow-origin"), null);
  });

  it("proxies query and status", async () => {
    const res = await gwFetch("/echo-query?x=1");
    assert.equal(res.status, 201);
    assert.equal(await res.text(), "q=?x=1");
    assert.equal(res.headers.get("x-upstream"), "yes");
  });

  it("rejects websocket upgrades on reserved paths", async () => {
    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(
        `ws://${session.gatewayHost}:${session.gatewayPort}/.hudxyz/surface.html`,
      );
      const timer = setTimeout(() => reject(new Error("ws timeout")), 3000);
      ws.on("open", () => {
        clearTimeout(timer);
        ws.close();
        reject(new Error("reserved ws should not open"));
      });
      ws.on("error", () => {
        clearTimeout(timer);
        resolve();
      });
      ws.on("unexpected-response", () => {
        clearTimeout(timer);
        resolve();
      });
    });
  });

  it("closes cleanly", async () => {
    // Exercised by suite after(); this asserts the gateway handle exists.
    assert.equal(typeof gateway.close, "function");
  });

  it("proxies target paths", async () => {
    const res = await gwFetch("/api/ping");
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean };
    assert.equal(body.ok, true);
  });

  it("rejects wrong host", async () => {
    const res = await fetch(`http://127.0.0.1:${session.gatewayPort}${SURFACE_CONFIG_PATH}`);
    assert.equal(res.status, 403);
  });

  it("proxies websockets", async () => {
    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(`ws://${session.gatewayHost}:${session.gatewayPort}/`);
      const timer = setTimeout(() => reject(new Error("ws timeout")), 3000);
      ws.on("message", (data) => {
        clearTimeout(timer);
        assert.equal(String(data), "hi");
        ws.close();
        resolve();
      });
      ws.on("error", (err) => {
        clearTimeout(timer);
        reject(err);
      });
    });
  });
});
