#!/usr/bin/env node
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 5180);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${port}`);
  let file = url.pathname === "/" ? "index.html" : url.pathname.slice(1);

  if (file.includes("..") || file.startsWith("/")) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }

  const ext = extname(file);
  const body = await readFile(join(__dirname, file)).catch(() => null);
  if (!body) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }

  res.writeHead(200, { "Content-Type": MIME[ext] ?? "application/octet-stream" });
  res.end(body);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`snake http://127.0.0.1:${port}/`);
});
