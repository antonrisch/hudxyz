# @hudxyz/studio

Local preview studio for Meta Ray-Ban Display web apps: hosted chrome + loopback gateway.

## Quick start (published)

```sh
# Terminal 1 — your app
pnpm dev   # e.g. http://localhost:5173

# Terminal 2
npx @hudxyz/studio http://localhost:5173
```

Opens Chrome against `https://studio.hudxyz.com` with a `#d=…` fragment. Allow **loopback network** access when Chrome prompts.

`--print` writes only the launch URL to stdout (diagnostics on stderr) and skips opening Chrome — useful for scripts; Ctrl+C still stops the gateway.

## Local development (this monorepo)

```sh
# Terminal 1 — hosted Studio chrome
pnpm dev:studio

# Terminal 2 — your MRBD app
# …

# Terminal 3 — gateway (rebuilds surface assets via predev:cli)
HUD_STUDIO_ALLOW_UI_ORIGIN_OVERRIDE=1 \
HUD_STUDIO_UI_ORIGIN=http://127.0.0.1:5174 \
pnpm --filter @hudxyz/studio dev:cli -- http://localhost:5173
```

Both env vars are required for a non-production UI origin. `HUD_STUDIO_UI_ORIGIN` alone is rejected so a poisoned env cannot redirect the launch token.

Fixture target:

```sh
pnpm --filter @hudxyz/studio fixture:target   # http://127.0.0.1:5198
HUD_STUDIO_ALLOW_UI_ORIGIN_OVERRIDE=1 \
HUD_STUDIO_UI_ORIGIN=http://127.0.0.1:5174 \
pnpm --filter @hudxyz/studio dev:cli -- http://127.0.0.1:5198
```

## CLI flags

```
npx @hudxyz/studio [target] [--port N] [--no-open] [--print] [-h]
```

| Flag / env                                                       | Behavior                                                                  |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `--print`                                                        | Print launch URL on stdout only; do not open Chrome; keep gateway running |
| `--no-open`                                                      | Do not launch Chrome (banner still prints)                                |
| `HUD_STUDIO_ALLOW_UI_ORIGIN_OVERRIDE=1` + `HUD_STUDIO_UI_ORIGIN` | Repo/local UI origin override (both required)                             |

## Deploy hosted UI

Separate Vercel project:

- Root directory: `apps/studio`
- Framework: Vite
- Output: `dist/web` (from `pnpm build:web`)
- Domain: `studio.hudxyz.com`
- SPA rewrite: see [`vercel.json`](./vercel.json)

Confirm DNS + production deploy before relying on default `npx` (UI origin defaults to `https://studio.hudxyz.com`). The gateway/CLI is **not** deployed to Vercel.

## Security & privacy

- Gateway binds `127.0.0.1` only; Host must match `{token}.localhost`
- Fragment launch descriptor is cleared before analytics init; hosted UI requires `descriptor.uiOrigin === location.origin`
- Coarse Vercel Analytics only (`studio_connect` / `studio_preview` outcomes) — never token, target URL/path, gateway origin, or app content
- Surface (`/.hudxyz/*`) `frame-ancestors` pinned to the UI origin; proxied app responses omit gateway CSP and strip upstream `X-Frame-Options`, `frame-ancestors`, and CORS (`Access-Control-Allow-*`) so the surface can embed `/` without leaking the tokenized origin cross-site
- `session.navigate` accepts path+query only (rejects `//…`, absolute URLs, backslashes)

## Compatibility contract

Supported:

- Chromium (current stable; verify beta before releases)
- Single pinned loopback origin
- Relative / root-relative asset URLs
- HMR WebSockets that derive host from `location`

Unsupported (diagnosed, not rewritten):

- External auth / cross-origin top-level navigation
- Absolute URLs back to the original dev port
- Hardcoded HMR `clientPort` bypassing the gateway
- Domain-scoped / `__Host-` cookies
- Changing target origin without restarting the CLI

## Chrome release checklist

Manual go/no-go on **Chrome stable** (and beta before a release). Record date/version when checked.

- [ ] LNA / loopback permission allow → surface connects
- [ ] Permission deny → `permission-denied` (not a generic timeout)
- [ ] Fragment cleared from address bar after load
- [ ] D-pad + physical Arrow/Enter/Esc inject into app
- [ ] Reload + path navigation on pinned origin
- [ ] `//evil` / absolute URL navigation rejected
- [ ] HMR survives proxy (Vite default)
- [ ] External origin navigation → origin-escape diagnostic
- [ ] DevTools: select nested app frame
- [ ] CLI Ctrl+C stops gateway
- [ ] `--print` emits launch URL on stdout and keeps gateway up
- [ ] Hosted `https://studio.hudxyz.com` serves the built UI

## Deferred

Persistence/recents, multi-target, LAN/remote URLs, HTML rewriting, sensors, additive compositing, recording, embedded DevTools, Rust/native Chromium shell.

See [`AGENTS.md`](./AGENTS.md).
