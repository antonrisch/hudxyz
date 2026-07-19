import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  buildStudioLaunchUrl,
  createStudioSession,
  gatewayHostForToken,
  publicSessionConfig,
  sessionToDescriptor,
} from "./session.js";
import { decodeLaunchFragment } from "./launch-descriptor.js";

describe("studio session", () => {
  it("mints tokenized localhost gateway origin", () => {
    const session = createStudioSession({
      targetOrigin: "http://localhost:5173",
      initialPath: "/",
      gatewayPort: 4399,
      uiOrigin: "https://studio.hudxyz.com",
      gatewayVersion: "0.0.1",
      token: "deadbeef",
      sessionId: "s1",
    });
    assert.equal(session.gatewayHost, gatewayHostForToken("deadbeef"));
    assert.equal(session.gatewayOrigin, "http://deadbeef.localhost:4399");
  });

  it("round-trips launch fragment without leaking token in public config", () => {
    const session = createStudioSession({
      targetOrigin: "http://localhost:5173",
      initialPath: "/x",
      gatewayPort: 4399,
      uiOrigin: "http://127.0.0.1:5174",
      gatewayVersion: "0.0.1",
      token: "aabbccddeeff00112233445566778899",
      sessionId: "sess",
    });
    const url = buildStudioLaunchUrl(session);
    assert.match(url, /^http:\/\/127\.0\.0\.1:5174\/#d=/);
    const fragment = url.slice(url.indexOf("#") + 1);
    const decoded = decodeLaunchFragment(fragment);
    assert.equal(decoded.ok, true);
    if (!decoded.ok) return;
    assert.equal(decoded.descriptor.token, session.token);
    assert.deepEqual(sessionToDescriptor(session), decoded.descriptor);

    const pub = publicSessionConfig(session);
    assert.equal("token" in pub, false);
  });
});
