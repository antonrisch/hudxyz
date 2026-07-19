# PRD: Focus & constraint inspector (first slice)

**Status:** Draft  
**Owner:** apps/studio  
**Depends on:** Studio layout shell; store-agnostic **Dpad** + **Controls panel** abstractions ([01](./01-developer-surface.md))  
**Unblocks:** D-pad path recorder; Focus Grab / MRBD bug pack  
**Related:** Public simulator display panel (`apps/web` additive / brightness) — similar _display_ knobs, different _inspector_ job

## Problem

MRBD apps fail on device when:

- Controls are unreachable or focus is invisible
- Layout overflows or scrolls outside the fixed 600×600
- Developers click with a mouse and never exercise D-pad paths

Chrome DevTools on a nested iframe is slow archaeology. Studio should make these failures **obvious next to the stage**.

## Goal

After Dpad + Controls panel exist, ship a **Focus & Constraint Inspector** Controls section that:

1. Overlays the current focused element and enumerates focusables in the app surface
2. Flags overflow / scroll / out-of-bounds nodes relative to 600×600
3. Optionally forces **hard input lock** (pointer into stage does not activate app UI; D-pad only)
4. Appends each injected device intent to a short **intent log** with post-intent `activeElement` summary

This is the recommended first product slice after dpad + panel ([01](./01-developer-surface.md) build order).

## Non-goals (this slice)

- Full focus-graph “predicted next Arrow target” solver (P1 follow-up)
- react-grab source-map agent packs (next slice)
- Additive luminance heatmap (P1)
- Console bridge, FPS HUD, sensor mocks
- Injecting third-party scripts into the user’s app by default

## User stories

1. As an MRBD developer, I open Studio on my localhost app, enable the inspector, arrow around, and **see which element is focused** without digging into the iframe DevTools.
2. As an MRBD developer, I enable constraint lint and immediately see that my list **scrolls past 600px**.
3. As an MRBD developer, I enable hard input lock and discover my button only works with mouse click.
4. As an MRBD developer, I glance at the intent log and see `ArrowDown → Enter` did not move focus as I expected.

## Requirements

### Controls panel — Input / Inspect section

| Control             | Behavior                                                                                                                                                    |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Focus overlay**   | Toggle. When on, highlight `document.activeElement` inside the app frame (visible ring Studio owns, even if app hides outlines).                            |
| **Focusable list**  | Show a compact list of focusable candidates (tag/role/name truncation). Selecting a row is optional in v1; enumeration alone is enough.                     |
| **Constraint lint** | Toggle. Flag: `scrollHeight/Width` beyond viewport, overflow scroll containers, elements with boxes outside 0…600.                                          |
| **Hard input lock** | Toggle. Pointer events on the stage do not deliver activation to the app; keyboard/D-pad intents still inject.                                              |
| **Intent log**      | Last N≈20 intents (`Arrow*` / `Enter` / phases) with timestamp and a short post-intent activeElement label. Clear button. Local memory only — not uploaded. |

### Wiring

- Intents still flow through existing Studio transport / surface injection.
- Inspector reads focus/layout via a **capability-gated** surface channel or same-origin surface probe — exact mechanism TBD in implementation, but must not require Scramjet or exposing the token to the hosted UI beyond the existing handshake.
- Dpad component remains presentational: parent passes `onIntent`; log subscribes to the same intent stream.

### Display section (minimum, same panel)

Carry over the useful public-simulator knobs only:

- Additive (display transparency) on/off
- Display brightness

Defer backdrop photo picker and glasses SVG chrome.

### UX

- Panel sections use the shared Controls abstraction (value/`onChange` or adapter).
- Stage remains 600×600; overlays must not change the app’s layout box.
- Empty/disconnected states: inspector controls disabled with connection status explanation.

## Success criteria

- With snake (or fixture target) running under Studio, a developer can find a focus bug and an overflow bug **without** opening Chrome’s iframe picker.
- Hard input lock causes mouse-only controls to fail while D-pad still works.
- Intent log updates on every toolbar dpad press and matching keyboard injection when stage is focused.
- No session token, gateway origin, or full page URL appears in the intent log UI or analytics.

## Implementation notes (non-normative)

- Prefer extending `src/shared/protocol.ts` with explicit inspect messages over ad-hoc `postMessage`.
- Keep overlay rendering in Studio chrome or a dedicated surface overlay layer — avoid mutating app DOM styles permanently.
- Reuse Studio semantic tokens; stage stays literal black.

## Follow-ups (out of scope here)

| Next                                   | Depends on this slice     |
| -------------------------------------- | ------------------------- |
| D-pad path recorder (copy sequence)    | Intent log stream         |
| Focus Grab → agent clipboard           | Focus overlay + sanitizer |
| Copy MRBD bug pack                     | Screenshot + log + errors |
| Reachability “why can’t I focus this?” | Focusable enumeration     |

## References

| Session                                                                  | ID                                                                |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| Parent — shortlist + first-slice recommendation                          | [Studio product brainstorm](021fe09e-4add-44ba-9bee-4f5bf81c7704) |
| Subagent — recommended Focus & Constraint Inspector first                | [MRBD simulator priorities](8cc1250c-8c21-4af7-a923-7878806c0774) |
| Subagent — Focus Grab / path recorder as agent-era P0s (after inspector) | [Agent/devtools patterns](8d2a21ba-1fb8-4021-9955-ae6293f6ebbf)   |

Parent roadmap: [01 — Developer surface](./01-developer-surface.md).
