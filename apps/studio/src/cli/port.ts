import { createServer } from "node:net";

import { DEFAULT_GATEWAY_PORT } from "../shared/constants.js";

export async function isPortFree(port: number, host = "127.0.0.1"): Promise<boolean> {
  return new Promise((resolve) => {
    const server = createServer();
    server.unref();
    server.once("error", () => resolve(false));
    server.listen(port, host, () => {
      server.close(() => resolve(true));
    });
  });
}

/** Prefer `preferred`, then scan upward. */
export async function findFreePort(
  preferred: number = DEFAULT_GATEWAY_PORT,
  host = "127.0.0.1",
): Promise<number> {
  for (let port = preferred; port < preferred + 200; port++) {
    if (await isPortFree(port, host)) return port;
  }
  throw new Error(`No free port found starting at ${preferred}`);
}
