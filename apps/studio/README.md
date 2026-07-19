# HUD Studio

macOS Apple Silicon local helper for Meta Ray-Ban Display web apps.

Trusted React/Vite chrome + isolated WKWebView (via Rust `tao` + `wry`) for a fixed 600×600 preview with D-pad input. No iframe proxy, no project changes required on the target app.

## Prerequisites

- Node >= 22.12, pnpm
- Rust toolchain (stable), macOS Apple Silicon

## Dev

```bash
# Terminal 1 — Studio chrome (Vite) + native host (waits for :5174)
pnpm --filter @hudxyz/studio dev

# Terminal 2 — your app, or the built-in fixture:
#   http://127.0.0.1:5174/fixture.html
pnpm --filter @hudxyz/studio dev:native -- http://127.0.0.1:5174/fixture.html
```

`dev` runs Vite on `127.0.0.1:5174`, waits until it accepts connections, then `cargo run`. Use the **hudxyz Studio** native window — the browser tab is chrome-only and never embeds the target.

Chrome UI: URL bar, 600×600 stage, D-pad beside the stage, Inspect (button or **View → Inspect Target** / ⌘⌥I).

## Security boundary

- Only the chrome WebView has `window.ipc`. The target has no IPC handler, no init scripts, and denied popups.
- Target top-level navigation is restricted to `http`/`https` (including in-page redirects).
- Chrome navigation is restricted to exact `http://127.0.0.1:5174` / `http://localhost:5174` (not string prefixes).
- Injected D-pad scripts JSON-encode key names; synthetic events have `isTrusted === false`.
- Dev-only React Grab loads from unpkg into chrome — treat as trusted-dev tooling (it can reach IPC). Do not enable in release builds.

## Smoke checklist

1. Native window shows URL bar + D-pad beside a 600×600 target.
2. Navigate / reload update the target without remounting chrome.
3. Resize: target stays aligned to the stage hole (1× and Retina).
4. D-pad injects synthetic keydown/keyup; Select clicks a focused control if Enter was not handled.
5. Physical keys: chrome-focused arrows inject; Focus target / click target for trusted OS keys.
6. Inspect: button, or ⌘⌥I via the View menu (works while target is focused).
7. Fixture: load `http://127.0.0.1:5174/fixture.html` — confirm `innerWidth×innerHeight = 600×600`, log shows `isTrusted=false` for D-pad and `window.ipc = undefined`.

## Tests

```bash
pnpm --filter @hudxyz/studio test
cd apps/studio/native && cargo test
```

## MVP limits / deferred

Not in MVP: glasses SVG, additive/zoom/backgrounds, snapshots, `.app` packaging/signing, Accessibility/`CGEvent` keys, Chromium/CEF, `npx hudxyz studio` launcher, Windows/Linux.
