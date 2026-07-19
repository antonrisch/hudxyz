import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  HUD_TAG,
  SeqTracker,
  intersectCapabilities,
  negotiateProtocol,
  parseProtocolMessage,
} from "./protocol.js";
import {
  createLaunchDescriptor,
  decodeLaunchFragment,
  encodeLaunchFragment,
  isDescriptorExpired,
  redactDescriptor,
} from "./launch-descriptor.js";

describe("protocol negotiation", () => {
  it("picks highest shared major", () => {
    assert.equal(negotiateProtocol(1, 2, 1, 1), 1);
    assert.equal(negotiateProtocol(1, 2, 2, 3), 2);
    assert.equal(negotiateProtocol(1, 1, 2, 2), null);
  });

  it("intersects capabilities", () => {
    assert.deepEqual(
      intersectCapabilities(["input.key", "session.ping"], ["input.key", "session.reload"]),
      ["input.key"],
    );
  });

  it("drops unknown kinds", () => {
    assert.equal(
      parseProtocolMessage({
        tag: HUD_TAG,
        v: 1,
        sid: "s",
        seq: 0,
        kind: "future.thing",
      }),
      null,
    );
  });

  it("parses studio.connect", () => {
    const msg = parseProtocolMessage({
      tag: HUD_TAG,
      v: 1,
      sid: "s",
      seq: 0,
      kind: "studio.connect",
      token: "tok",
      ui: { protocolMin: 1, protocolMax: 1, build: "web" },
      want: ["input.key"],
    });
    assert.ok(msg);
    assert.equal(msg?.kind, "studio.connect");
  });
});

describe("SeqTracker", () => {
  it("accepts monotonic sequences only", () => {
    const t = new SeqTracker();
    assert.equal(t.accept(0), true);
    assert.equal(t.accept(0), false);
    assert.equal(t.accept(1), true);
    assert.equal(t.accept(3), true);
    assert.equal(t.accept(2), false);
  });
});

describe("launch descriptor", () => {
  it("round-trips and expires", () => {
    const descriptor = createLaunchDescriptor({
      sessionId: "sid",
      token: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      targetOrigin: "http://localhost:3000",
      initialPath: "/",
      gatewayOrigin: "http://deadbeef.localhost:4399",
      uiOrigin: "https://studio.hudxyz.com",
      gatewayVersion: "0.0.1",
      now: 1_000,
      ttlMs: 100,
    });
    const encoded = encodeLaunchFragment(descriptor);
    const decoded = decodeLaunchFragment(encoded);
    assert.equal(decoded.ok, true);
    if (!decoded.ok) return;
    assert.equal(decoded.descriptor.sessionId, "sid");
    assert.equal(isDescriptorExpired(descriptor, 1_050), false);
    assert.equal(isDescriptorExpired(descriptor, 1_200), true);
  });

  it("redacts secrets and origins", () => {
    const descriptor = createLaunchDescriptor({
      sessionId: "sid",
      token: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      targetOrigin: "http://localhost:3000",
      initialPath: "/secret",
      gatewayOrigin: "http://deadbeef.localhost:4399",
      uiOrigin: "https://studio.hudxyz.com",
      gatewayVersion: "0.0.1",
    });
    const redacted = redactDescriptor(descriptor);
    assert.equal("token" in redacted, false);
    assert.equal("targetOrigin" in redacted, false);
    assert.equal("gatewayOrigin" in redacted, false);
    assert.equal("initialPath" in redacted, false);
    assert.equal("sessionId" in redacted, false);
    assert.equal(redacted.gatewayVersion, "0.0.1");
  });
});
