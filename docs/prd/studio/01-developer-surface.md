# PRD: Studio developer surface & roadmap

**Status:** Draft  
**Owner:** apps/studio  
**Depends on:** Working hosted UI + loopback gateway MVP (`@hudxyz/studio`)  
**Unblocks:** Focus & constraint inspector ([02](./02-focus-constraint-inspector.md)); later agent packs / MCP  
**Related:** Public simulator lives in `apps/web` (`/simulator`) — different product job

## Problem

MRBD app developers need a **local daily loop** that catches device-constraint bugs early: fixed 600×600 viewport, D-pad-only input, additive white-on-black display. Resized Chrome and the public simulator do not.

hudxyz Studio already connects a hosted shell to a loopback gateway. The page itself is still minimal (URL bar, stage, dpad, status). Without an explicit surface roadmap, we risk either cloning marketing simulator chrome or building generic React DevTools.

## Goal

Define what belongs **on the Studio page**, what does not, and a prioritized feature shortlist so future sessions implement against a shared reference.

Studio’s identity:

> Local-dev preview for MRBD web apps — constraint catching + focus/intent as first-class data — not a prettier public simulator.

## Non-goals

- Replacing `/simulator` (glasses chrome, backdrop picker, share/Open-on-Glasses, Scramjet third-party proxy)
- Baby-OS screens (`home` / `apps` / `settings`) as a v1 Studio job
- Full APM, session replay, or cloud analytics of app content
- Shipping CDN scripts (react-grab / react-scan) into user apps by default
- Generic React DevTools clone inside Studio
- Agent features that require pasting tokenized gateway URLs or session tokens into chat

## Product framing

| Surface                                | Job                                                                               |
| -------------------------------------- | --------------------------------------------------------------------------------- |
| **Studio** (`studio.hudxyz.com` + CLI) | Daily local loop: fidelity, D-pad, additive, focus/constraint bugs, agent context |
| **Public simulator** (`/simulator`)    | Shareable demo, cosmetic frames, directory deep-links                             |

Analogy: [Drizzle Studio](https://orm.drizzle.team/drizzle-studio/overview) (hosted UI ↔ local process) for **device preview**, not SQL.

### Suggested page composition

```
┌─ top bar ─────────────────────────────────────────────┐
│ brand · connection · url/path · reload · view mode    │
├──────────────┬────────────────────────────────────────┤
│              │                                        │
│  controls    │         STAGE (hero)                   │
│  panel       │         600×600 persistent surface     │
│              │                                        │
│  · device    │                                        │
│  · display   │                                        │
│  · input     │                                        │
│  · session   │                                        │
│              ├────────────────────────────────────────┤
│              │  dpad · focus · key / intent log       │
└──────────────┴────────────────────────────────────────┘
```

Stage stays the composition center. Panel + dpad are tools.

### First abstractions (store-agnostic)

Invent clean APIs in Studio first; web simulator may wrap later.

| Abstraction        | Contract sketch                               | Notes                                               |
| ------------------ | --------------------------------------------- | --------------------------------------------------- |
| **Dpad**           | Presentational + `onIntent(intent, phase)`    | No zustand/RSC assumption                           |
| **Controls panel** | Sections + value/`onChange` (or thin adapter) | Display / Input / Session; Studio wires MessagePort |

UI primitive sharing (`@hudxyz/ui` or similar) is **Studio-first** when pursued — not a wholesale extract of `apps/web` components. See parent session notes.

## Merged feature shortlist

Distilled from two research subagents (device/telemetry priorities + agent/devtools patterns). Priorities:

| Pri    | Feature                              | Why                                                                                                                                    |
| ------ | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| **P0** | Focus & reachability inspector       | Unreachable / invisible-focus / pointer-only UI — #1 “works in Chrome, dead on glasses”                                                |
| **P0** | Constraint lint overlay              | Overflow, scroll, off-600 layout — desktop resize never shows                                                                          |
| **P0** | Input / intent log + hard D-pad lock | Debuggable focus; kills mouse-cheat false confidence                                                                                   |
| **P0** | D-pad path recorder                  | Paths not clicks — pasteable `Up×3 → Enter` for agents/tests                                                                           |
| **P0** | Focus Grab → agent pack              | [react-grab](https://github.com/aidenybai/react-grab)-shaped: focused control + source/stack + D-pad distance; **sanitized** clipboard |
| **P1** | Additive + luminance modes           | Waveguide-specific; mid-gray/color fails desktop never reveals                                                                         |
| **P1** | Console / error bridge               | Frame exceptions next to the stage                                                                                                     |
| **P1** | Intent latency / frame HUD           | Sticky D-pad is a product bug ([react-scan](https://github.com/aidenybai/react-scan) / Expo-monitor energy, surface-scoped)            |
| **P1** | Copy MRBD bug pack                   | One paste: 600×600 PNG + focus trail + errors + sanitized a11y snippet                                                                 |
| **P2** | Load timing strip                    | Companion-network realism for first paint                                                                                              |
| **P2** | Exact 600×600 screenshot             | Design QA / bug attachments                                                                                                            |
| **P2** | MRBD readiness checklist             | Meta tag, icon rules, viewport, no text-input assumptions                                                                              |
| **P2** | Capability grants + IMU/GPS mocks    | Later — motion/location apps                                                                                                           |

Detailed slice for the panel inspector: [02 — Focus & constraint inspector](./02-focus-constraint-inspector.md).

## Explicit anti-features

1. **Glasses chrome / backdrop picker / cosmetic zoom** — public simulator job
2. **OS screen stubs** — product shell, not app-dev loop
3. **Public URL proxy / Scramjet** — Studio stays loopback + pinned origin
4. **Full APM / session replay** — thin local event strip only
5. **Demo recording / social share polish** — screenshot is enough for local QA
6. **Default CDN inject of grab/scan into apps** — opt-in DEV hooks or Studio-side observation only
7. **Agent context that includes session token, gateway origin, or `/.hudxyz/*` secrets**

## Security & privacy (inherits Studio AGENTS.md)

- Never log or analytics-emit session token, target URL/path, or gateway origin
- Clipboard / MCP / “copy for agent” payloads must be **redacted** (no token, no gateway origin, no auth headers/cookies)
- Prefer a11y snapshot + source locations over full HTML dumps
- If Studio MCP exists later: bind `127.0.0.1` only; tools return redacted context

## Agent-era differentiator (north star)

Studio should be the **MRBD-native context bridge**: current focus, D-pad path to get there, additive-display failures, and a sanitized 600×600 bug pack — optionally over localhost MCP that never reveals the session token. Not “another select-any-div for Cursor,” but device reality → agent fuel.

## Recommended build order

1. Layout shell (top bar + stage + panel slot + dpad dock)
2. **Dpad** abstraction (harden current Studio dpad)
3. **Controls** panel — Display (additive + brightness) first; Input section next
4. **Focus & constraint inspector** ([02](./02-focus-constraint-inspector.md))
5. Path recorder + Focus Grab / bug pack
6. Additive modes, console bridge, latency HUD
7. P2 conveniences and sensor mocks

## Telemetry (local, coarse)

Studio may surface **local** developer telemetry in-panel:

- Connection / LNA / protocol outcomes (already partially via coarse Vercel Analytics — allowlisted outcomes only)
- Intent log (in-memory, not uploaded)
- Load timing chips inside the surface
- Error bridge from the app frame

Do **not** upload target URLs, tokens, DOM, or screenshots to analytics.

## References

### External

- [react-grab](https://github.com/aidenybai/react-grab) — select UI → agent context (component stack + source)
- [react-scan](https://github.com/aidenybai/react-scan) — render/perf highlighting
- Peer jobs: Playwright codegen / MCP snapshots, Expo perf overlays, Chrome device mode, Stagewise-style select-for-agent

### Internal sessions (2026-07-19)

| Session                                            | ID                                                                |
| -------------------------------------------------- | ----------------------------------------------------------------- |
| Parent — brainstorm + shortlist merge              | [Studio product brainstorm](021fe09e-4add-44ba-9bee-4f5bf81c7704) |
| Subagent — MRBD / simulator / telemetry priorities | [MRBD simulator priorities](8cc1250c-8c21-4af7-a923-7878806c0774) |
| Subagent — agent/devtools patterns                 | [Agent/devtools patterns](8d2a21ba-1fb8-4021-9955-ae6293f6ebbf)   |

## Open questions

- Exact overlay injection model (surface MessagePort capability vs same-origin DOM read-only probe)
- Whether Focus Grab requires an optional app-side DEV hook for source maps, or Studio-only DOM/a11y first
- Panel default open vs collapsed on small screens (Studio is Chromium-desktop-first)
