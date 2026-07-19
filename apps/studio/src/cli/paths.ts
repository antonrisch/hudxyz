import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { PACKAGE_NAME } from "../shared/constants.js";

export function findPackageRoot(startUrl = import.meta.url): string {
  let dir = path.dirname(fileURLToPath(startUrl));
  for (;;) {
    const pkgPath = path.join(dir, "package.json");
    if (existsSync(pkgPath)) {
      try {
        const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as { name?: string };
        if (pkg.name === PACKAGE_NAME) return dir;
      } catch {
        // keep walking
      }
    }
    const parent = path.dirname(dir);
    if (parent === dir) {
      throw new Error(`Could not find ${PACKAGE_NAME} package root`);
    }
    dir = parent;
  }
}

export function readPackageVersion(root: string): string {
  const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")) as {
    version?: string;
  };
  return pkg.version ?? "0.0.0";
}

export function webDistDir(root: string): string {
  return path.join(root, "dist", "web");
}

export function assertWebDist(root: string): string {
  const dist = webDistDir(root);
  const surface = path.join(dist, "surface.html");
  if (!existsSync(surface)) {
    throw new Error(
      `Missing built surface at ${surface}.\nRun: pnpm --filter ${PACKAGE_NAME} build:web`,
    );
  }
  return dist;
}
