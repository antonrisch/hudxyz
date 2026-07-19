import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { tokenFromHostname, toDisplayUrl } from "./config.js";

describe("surface config helpers", () => {
  it("extracts token from *.localhost", () => {
    assert.equal(
      tokenFromHostname("deadbeefdeadbeefdeadbeefdeadbeef.localhost"),
      "deadbeefdeadbeefdeadbeefdeadbeef",
    );
    assert.equal(tokenFromHostname("evil.com"), null);
  });

  it("builds display urls", () => {
    assert.equal(
      toDisplayUrl("http://localhost:5173", "/app?x=1"),
      "http://localhost:5173/app?x=1",
    );
  });
});
