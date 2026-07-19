import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import os from "node:os";

const MAC_CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const MAC_CHROME_CANARY =
  "/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary";
const LINUX_CHROME = ["google-chrome-stable", "google-chrome", "chromium", "chromium-browser"];

export type OpenResult = { ok: true; via: string } | { ok: false; error: string };

function spawnDetached(command: string, args: string[]): Promise<OpenResult> {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      detached: true,
      stdio: "ignore",
    });
    child.on("error", (err) => {
      resolve({ ok: false, error: err.message });
    });
    child.unref();
    // Assume success if spawn didn't fail synchronously.
    resolve({ ok: true, via: `${command} ${args.join(" ")}` });
  });
}

/** Prefer current stable Google Chrome; fall back to printing the URL. */
export async function openInChrome(url: string): Promise<OpenResult> {
  const platform = os.platform();

  if (platform === "darwin") {
    if (existsSync(MAC_CHROME)) {
      // `open -a` keeps Chrome's profile handling correct.
      return spawnDetached("open", ["-a", "Google Chrome", url]);
    }
    if (existsSync(MAC_CHROME_CANARY)) {
      return spawnDetached("open", ["-a", "Google Chrome Canary", url]);
    }
    return { ok: false, error: "Google Chrome not found in /Applications" };
  }

  if (platform === "linux") {
    for (const bin of LINUX_CHROME) {
      const result = await spawnDetached(bin, [url]);
      if (result.ok) return result;
    }
    return { ok: false, error: "Google Chrome / Chromium not found on PATH" };
  }

  if (platform === "win32") {
    return spawnDetached("cmd", ["/c", "start", "", "chrome", url]);
  }

  return { ok: false, error: `Unsupported platform: ${platform}` };
}
