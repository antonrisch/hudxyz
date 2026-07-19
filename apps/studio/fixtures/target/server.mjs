#!/usr/bin/env node
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";

const __dirname = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(__dirname, "index.html"));
const port = Number(process.env.PORT || 5198);

const server = createServer((req, res) => {
  if (req.url?.startsWith("/ws")) {
    res.writeHead(400);
    res.end("websocket only");
    return;
  }
  if (req.url === "/api/ping") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, path: req.url }));
    return;
  }
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(html);
});

const wss = new WebSocketServer({ server, path: "/ws" });
wss.on("connection", (socket) => {
  socket.send("fixture-hello");
  socket.on("message", (data) => {
    socket.send(`echo:${data}`);
  });
});

server.listen(port, "127.0.0.1", () => {
  console.log(`fixture target http://127.0.0.1:${port}/`);
});
