import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { normalizeGatewayPath } from "./path.js";

describe("normalizeGatewayPath", () => {
  it("accepts path and query", () => {
    assert.equal(normalizeGatewayPath("/"), "/");
    assert.equal(normalizeGatewayPath("/app?x=1"), "/app?x=1");
    assert.equal(normalizeGatewayPath("app"), "/app");
    assert.equal(normalizeGatewayPath(""), "/");
  });

  it("rejects protocol-relative and absolute URLs", () => {
    assert.equal(normalizeGatewayPath("//evil.example/"), null);
    assert.equal(normalizeGatewayPath("http://evil.example/"), null);
    assert.equal(normalizeGatewayPath("https://evil.example/x"), null);
    assert.equal(normalizeGatewayPath("javascript:alert(1)"), null);
  });

  it("rejects backslash tricks", () => {
    assert.equal(normalizeGatewayPath("/\\evil"), null);
    assert.equal(normalizeGatewayPath("\\\\evil"), null);
  });
});
