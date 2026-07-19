# Product requirements (Studio)

PRDs for **hudxyz Studio** (`@hudxyz/studio`) — local-dev preview for Meta Ray-Ban Display web apps (hosted UI + loopback CLI gateway).

Distinct from the public `/simulator` on `apps/web` (shareable demo / marketing chrome). Studio is the Drizzle-Studio-shaped daily loop for MRBD app developers.

| #   | Doc                                                                              | Status |
| --- | -------------------------------------------------------------------------------- | ------ |
| 01  | [Developer surface & roadmap](./01-developer-surface.md)                         | Draft  |
| 02  | [Focus & constraint inspector (first slice)](./02-focus-constraint-inspector.md) | Draft  |

**Package rules:** [`apps/studio/AGENTS.md`](../../../apps/studio/AGENTS.md)  
**Monorepo overview:** root [`AGENTS.md`](../../../AGENTS.md)

## Session provenance

These PRDs distill a product brainstorm (2026-07-19):

| Session     | Role                                                                                                                                              | Link                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Parent chat | Architecture compare (Drizzle / PNA·LNA), UI share decision, Studio page brainstorm, shortlist merge                                              | [Studio product brainstorm](021fe09e-4add-44ba-9bee-4f5bf81c7704) |
| Subagent A  | MRBD / simulator / telemetry priorities → shortlist                                                                                               | [MRBD simulator priorities](8cc1250c-8c21-4af7-a923-7878806c0774) |
| Subagent B  | Agent-era tools ([react-grab](https://github.com/aidenybai/react-grab), [react-scan](https://github.com/aidenybai/react-scan), peers) → shortlist | [Agent/devtools patterns](8d2a21ba-1fb8-4021-9955-ae6293f6ebbf)   |
