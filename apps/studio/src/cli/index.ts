import { parseArgs, printHelp } from "./args.js";
import { openInChrome } from "./open-browser.js";
import { assertWebDist, findPackageRoot, readPackageVersion } from "./paths.js";
import { findFreePort } from "./port.js";
import { frameAncestorsForUiOrigin } from "../gateway/security.js";
import { startGateway } from "../gateway/server.js";
import { DEFAULT_GATEWAY_PORT, SURFACE_PATH } from "../shared/constants.js";
import { buildStudioLaunchUrl, createStudioSession } from "../shared/session.js";

async function main(argv: string[]): Promise<number> {
  const parsed = parseArgs(argv);
  if (!parsed.ok) {
    console.error(parsed.error);
    return 1;
  }

  if (parsed.args.help) {
    console.log(printHelp());
    return 0;
  }

  const { args } = parsed;
  const root = findPackageRoot();
  const version = readPackageVersion(root);
  const webDist = assertWebDist(root);
  const port = await findFreePort(args.port ?? DEFAULT_GATEWAY_PORT);

  const session = createStudioSession({
    targetOrigin: args.targetOrigin,
    initialPath: args.initialPath,
    gatewayPort: port,
    uiOrigin: args.uiOrigin,
    gatewayVersion: version,
  });

  const gateway = await startGateway(
    {
      session,
      webDist,
      frameAncestors: frameAncestorsForUiOrigin(session.uiOrigin),
    },
    port,
  );

  const launchUrl = buildStudioLaunchUrl(session);
  const surfaceUrl = `${session.gatewayOrigin}${SURFACE_PATH}`;

  if (args.print) {
    // Machine-friendly: URL alone on stdout; human diagnostics on stderr.
    console.error(`hudxyz studio v${version} (gateway ${session.gatewayOrigin})`);
    console.error("Press Ctrl+C to stop.");
    console.log(launchUrl);
  } else {
    console.log("");
    console.log(`  hudxyz studio v${version}`);
    console.log(`  target   ${args.targetUrl}`);
    console.log(`  gateway  ${session.gatewayOrigin}`);
    console.log(`  surface  ${surfaceUrl}`);
    console.log(`  studio   ${launchUrl}`);
    console.log("");
    console.log("  Press Ctrl+C to stop.");
    console.log("");
  }

  if (args.open) {
    const opened = await openInChrome(launchUrl);
    if (!opened.ok) {
      console.warn(`  Could not open Chrome (${opened.error}).`);
      console.warn("  Open the studio URL above manually.");
      console.warn("");
    }
  }

  const shutdown = async (signal: string) => {
    console.error(`\n  shutting down (${signal})…`);
    try {
      await gateway.close();
    } catch (err) {
      console.error(err);
    }
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  await new Promise(() => {});
  return 0;
}

main(process.argv.slice(2)).then(
  (code) => {
    if (code !== 0) process.exit(code);
  },
  (err: unknown) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  },
);
