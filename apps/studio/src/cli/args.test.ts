import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { parseArgs, resolveUiOrigin } from "./args.js";

describe("parseArgs", () => {
  it("defaults target and port", () => {
    const result = parseArgs([], {});
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.args.targetOrigin, "http://localhost:3000");
    assert.equal(result.args.port, null);
    assert.equal(result.args.open, true);
    assert.equal(result.args.uiOrigin, "https://studio.hudxyz.com");
  });

  it("parses target and --port --no-open", () => {
    const result = parseArgs(["http://127.0.0.1:5173/app", "--port", "4400", "--no-open"], {});
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.args.targetOrigin, "http://127.0.0.1:5173");
    assert.equal(result.args.initialPath, "/app");
    assert.equal(result.args.port, 4400);
    assert.equal(result.args.open, false);
  });

  it("--print disables open", () => {
    const result = parseArgs(["--print"], {});
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.args.print, true);
    assert.equal(result.args.open, false);
  });

  it("rejects non-loopback targets", () => {
    const result = parseArgs(["https://example.com"], {});
    assert.equal(result.ok, false);
  });

  it("rejects UI origin override without allow flag", () => {
    const result = parseArgs([], {
      HUD_STUDIO_UI_ORIGIN: "http://127.0.0.1:5174",
    });
    assert.equal(result.ok, false);
  });

  it("allows UI origin override with allow flag", () => {
    const result = parseArgs([], {
      HUD_STUDIO_UI_ORIGIN: "http://127.0.0.1:5174",
      HUD_STUDIO_ALLOW_UI_ORIGIN_OVERRIDE: "1",
    });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.args.uiOrigin, "http://127.0.0.1:5174");
  });
});

describe("resolveUiOrigin", () => {
  it("defaults to production", () => {
    const result = resolveUiOrigin({});
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.uiOrigin, "https://studio.hudxyz.com");
  });
});
