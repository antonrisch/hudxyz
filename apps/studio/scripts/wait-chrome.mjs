#!/usr/bin/env node
/**
 * Wait until the Studio Vite chrome is listening on 127.0.0.1:5174.
 * Used by `pnpm dev` so cargo does not open WKWebView before chrome is ready.
 */
import net from "node:net";

const HOST = "127.0.0.1";
const PORT = 5174;
const TIMEOUT_MS = 60_000;
const INTERVAL_MS = 200;

const started = Date.now();

function tryConnect() {
  return new Promise((resolve) => {
    const socket = net.connect({ host: HOST, port: PORT }, () => {
      socket.end();
      resolve(true);
    });
    socket.on("error", () => {
      socket.destroy();
      resolve(false);
    });
  });
}

while (Date.now() - started < TIMEOUT_MS) {
  if (await tryConnect()) {
    console.log(`[wait-chrome] ${HOST}:${PORT} ready`);
    process.exit(0);
  }
  await new Promise((r) => setTimeout(r, INTERVAL_MS));
}

console.error(`[wait-chrome] timed out waiting for ${HOST}:${PORT}`);
process.exit(1);
