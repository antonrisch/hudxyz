# HUD Studio

macOS Apple Silicon local helper for Meta Ray-Ban Display web apps.

Trusted React/Vite chrome + isolated WKWebView (via Rust `tao` + `wry`) for a fixed 600×600 preview with D-pad input. No iframe proxy, no project changes required on the target app.

## Prerequisites

- Node >= 22.12, pnpm
- Rust toolchain (stable), macOS Apple Silicon

## Dev

```bash
# Terminal 1 — Studio chrome (Vite) + native host window
pnpm --filter @hudxyz/studio dev

# Terminal 2 — your MRBD app (example: apps/web)
pnpm dev
```

`dev` runs Vite (`127.0.0.1:5174`) and `cargo run` concurrently. Use the **hudxyz Studio** native window — the browser tab is chrome-only and never embeds the target.

Chrome UI: URL bar, 600×600 stage, D-pad, Inspect (⌘⌥I). Target WebView is a sibling native view positioned over the stage hole.
