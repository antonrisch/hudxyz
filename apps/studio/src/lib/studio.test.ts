import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { INTENT_BY_KEY, KEY_BY_INTENT, isChromeTextInput } from "./device.ts";
import { serializeCommand } from "./host.ts";
import { validateTargetUrl } from "./url.ts";

describe("validateTargetUrl", () => {
  it("accepts http(s) and normalizes schemeless", () => {
    assert.equal(validateTargetUrl("http://localhost:5173").ok, true);
    const bare = validateTargetUrl("localhost:5199/fixture.html");
    assert.equal(bare.ok, true);
    if (bare.ok) {
      assert.match(bare.url, /^http:\/\/localhost:5199\//);
    }
  });

  it("rejects non-http schemes", () => {
    assert.equal(validateTargetUrl("javascript:alert(1)").ok, false);
    assert.equal(validateTargetUrl("file:///tmp/x").ok, false);
    assert.equal(validateTargetUrl("").ok, false);
  });
});

describe("intent maps", () => {
  it("round-trips KEY_BY_INTENT ↔ INTENT_BY_KEY", () => {
    for (const [intent, key] of Object.entries(KEY_BY_INTENT)) {
      assert.equal(INTENT_BY_KEY[key], intent);
    }
  });
});

describe("isChromeTextInput", () => {
  it("detects input-like tags", () => {
    const input = { tagName: "INPUT", isContentEditable: false } as unknown as EventTarget;
    const div = { tagName: "DIV", isContentEditable: false } as unknown as EventTarget;
    const editable = { tagName: "DIV", isContentEditable: true } as unknown as EventTarget;
    assert.equal(isChromeTextInput(input), true);
    assert.equal(isChromeTextInput(div), false);
    assert.equal(isChromeTextInput(editable), true);
    assert.equal(isChromeTextInput(null), false);
  });
});

describe("serializeCommand", () => {
  it("matches Rust snake_case wire format", () => {
    assert.equal(
      serializeCommand({ type: "navigate", url: "http://localhost:3000/" }),
      JSON.stringify({ type: "navigate", url: "http://localhost:3000/" }),
    );
    assert.equal(
      serializeCommand({ type: "device_key", intent: "select", phase: "down" }),
      JSON.stringify({ type: "device_key", intent: "select", phase: "down" }),
    );
    assert.equal(
      serializeCommand({ type: "open_devtools" }),
      JSON.stringify({ type: "open_devtools" }),
    );
  });
});
