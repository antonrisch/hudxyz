import {
  DEFAULT_GATEWAY_PORT,
  DEFAULT_STUDIO_UI_ORIGIN,
  DEFAULT_TARGET_URL,
} from "../shared/constants.js";
import { validateTargetUrl } from "../shared/url.js";

export type CliArgs = {
  targetUrl: string;
  targetOrigin: string;
  initialPath: string;
  port: number | null;
  open: boolean;
  print: boolean;
  uiOrigin: string;
  help: boolean;
};

export type ParseArgsResult = { ok: true; args: CliArgs } | { ok: false; error: string };

/** Explicit opt-in required to honor HUD_STUDIO_UI_ORIGIN (repo/local only). */
export function isUiOriginOverrideAllowed(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.HUD_STUDIO_ALLOW_UI_ORIGIN_OVERRIDE === "1";
}

export function resolveUiOrigin(env: NodeJS.ProcessEnv = process.env):
  | {
      ok: true;
      uiOrigin: string;
    }
  | { ok: false; error: string } {
  const raw = env.HUD_STUDIO_UI_ORIGIN?.replace(/\/$/, "");
  if (!raw) return { ok: true, uiOrigin: DEFAULT_STUDIO_UI_ORIGIN };

  if (!isUiOriginOverrideAllowed(env)) {
    return {
      ok: false,
      error:
        "HUD_STUDIO_UI_ORIGIN is set but overrides are disabled. " +
        "For local monorepo use set HUD_STUDIO_ALLOW_UI_ORIGIN_OVERRIDE=1 " +
        `(refusing to point the launch token at ${raw}).`,
    };
  }

  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return { ok: false, error: `Invalid HUD_STUDIO_UI_ORIGIN protocol: ${raw}` };
    }
    return { ok: true, uiOrigin: url.origin };
  } catch {
    return { ok: false, error: `Invalid HUD_STUDIO_UI_ORIGIN: ${raw}` };
  }
}

function printHelp(): string {
  return `Usage: npx @hudxyz/studio [target] [options]

  target              Loopback app URL (default: ${DEFAULT_TARGET_URL})

Options:
  --port <n>          Gateway port (default: ${DEFAULT_GATEWAY_PORT}, then next free)
  --no-open           Do not launch Chrome
  --print             Print only the Studio launch URL on stdout (no Chrome);
                      keep the gateway running until Ctrl+C
  -h, --help          Show this help

Environment (repo / local development only — requires both):
  HUD_STUDIO_ALLOW_UI_ORIGIN_OVERRIDE=1
  HUD_STUDIO_UI_ORIGIN=<origin>   Override hosted UI (default: ${DEFAULT_STUDIO_UI_ORIGIN})
`;
}

export function parseArgs(argv: string[], env: NodeJS.ProcessEnv = process.env): ParseArgsResult {
  const uiResolved = resolveUiOrigin(env);
  if (!uiResolved.ok) return uiResolved;

  const args: CliArgs = {
    targetUrl: DEFAULT_TARGET_URL,
    targetOrigin: new URL(DEFAULT_TARGET_URL).origin,
    initialPath: "/",
    port: null,
    open: true,
    print: false,
    uiOrigin: uiResolved.uiOrigin,
    help: false,
  };

  let positional: string | null = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    switch (arg) {
      case "-h":
      case "--help":
        args.help = true;
        return { ok: true, args };
      case "--no-open":
        args.open = false;
        break;
      case "--print":
        args.print = true;
        args.open = false;
        break;
      case "--port": {
        const raw = argv[++i];
        if (!raw) return { ok: false, error: "--port requires a number" };
        const port = Number(raw);
        if (!Number.isInteger(port) || port < 1 || port > 65535) {
          return { ok: false, error: `Invalid --port: ${raw}` };
        }
        args.port = port;
        break;
      }
      default: {
        if (arg === "--") break;
        if (arg.startsWith("-")) {
          return { ok: false, error: `Unknown option: ${arg}\n\n${printHelp()}` };
        }
        if (positional) {
          return { ok: false, error: "Only one target URL is allowed" };
        }
        positional = arg;
        break;
      }
    }
  }

  if (args.help) return { ok: true, args };

  const targetRaw = positional ?? DEFAULT_TARGET_URL;
  const validated = validateTargetUrl(targetRaw);
  if (!validated.ok) return { ok: false, error: validated.error };

  args.targetUrl = validated.url;
  args.targetOrigin = validated.origin;
  args.initialPath = validated.pathWithQuery || "/";

  return { ok: true, args };
}

export { printHelp };
