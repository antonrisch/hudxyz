import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { expectedHostHeader, isAllowedHost } from "./security.js";

describe("gateway host checks", () => {
  it("builds expected host with port", () => {
    assert.equal(expectedHostHeader("abc.localhost", 4399), "abc.localhost:4399");
  });

  it("accepts exact host:port", () => {
    assert.equal(isAllowedHost("abc.localhost:4399", "abc.localhost", 4399), true);
  });

  it("rejects foreign hosts", () => {
    assert.equal(isAllowedHost("evil.com", "abc.localhost", 4399), false);
    assert.equal(isAllowedHost("abc.localhost.evil.com", "abc.localhost", 4399), false);
  });
});
