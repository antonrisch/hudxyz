import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { validateTargetUrl } from "./url.js";

describe("validateTargetUrl", () => {
  it("accepts localhost http", () => {
    const result = validateTargetUrl("http://localhost:5173/app");
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.origin, "http://localhost:5173");
    assert.equal(result.pathWithQuery, "/app");
  });

  it("rejects non-loopback hosts", () => {
    const result = validateTargetUrl("https://example.com");
    assert.equal(result.ok, false);
  });

  it("rejects credentials", () => {
    const result = validateTargetUrl("http://user:pass@localhost:3000/");
    assert.equal(result.ok, false);
  });
});
