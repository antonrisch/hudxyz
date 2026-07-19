# apps/studio AGENTS.md

Studio-local rules for the hosted UI + local gateway package (`@hudxyz/studio`).

## What this package is

One publishable package that is both:

1. **Hosted shell** — Vite/React/shadcn SPA deployed at `https://studio.hudxyz.com`
2. **CLI + gateway** — `npx @hudxyz/studio <localhost-url>` starts a loopback reverse proxy and opens the hosted shell with a fragment launch descriptor

Do not put Studio into `apps/web`. Do not use Scramjet here.

## Product docs

PRDs for the Studio developer surface and roadmap live under [`docs/prd/studio/`](../../docs/prd/studio/README.md). Prefer those over rediscovering page priorities in chat.

## Layout

| Path           | Role                                                        |
| -------------- | ----------------------------------------------------------- |
| `src/web/`     | Hosted Studio chrome (React)                                |
| `src/surface/` | Local same-origin surface page (served by gateway)          |
| `src/shared/`  | Protocol, launch descriptor, device intents, URL validation |
| `src/cli/`     | Argument parsing, browser launch, process lifecycle         |
| `src/gateway/` | Loopback HTTP/WS proxy + reserved `/.hudxyz/*` routes       |
| `dist/web/`    | Vite build output (also served for surface assets)          |
| `dist/cli/`    | Compiled CLI/gateway                                        |

## Conventions

- Filenames: kebab-case for all `.ts` / `.tsx`
- Imports at top of file only
- Exhaustive `switch` with `never` default on unions
- Semantic Tailwind tokens (`bg-background`, `text-muted-foreground`, `bg-brand`) — except the 600×600 stage stays literal `bg-black`
- Device surface is always exactly `VIEWPORT` (600) px
- Never log or analytics-emit the session token, target URL/path, or gateway origin

## Commands

```sh
pnpm --filter @hudxyz/studio dev          # Vite hosted shell (http://127.0.0.1:5174)
HUD_STUDIO_ALLOW_UI_ORIGIN_OVERRIDE=1 \
HUD_STUDIO_UI_ORIGIN=http://127.0.0.1:5174 \
  pnpm --filter @hudxyz/studio dev:cli -- http://localhost:5173
pnpm --filter @hudxyz/studio test
pnpm --filter @hudxyz/studio typecheck
pnpm --filter @hudxyz/studio build
```

Root convenience: `pnpm dev:studio`, `pnpm dev:studio:cli`.

For local CLI against the Vite shell, set **both** `HUD_STUDIO_ALLOW_UI_ORIGIN_OVERRIDE=1` and `HUD_STUDIO_UI_ORIGIN=http://127.0.0.1:5174` so the launch URL points at your running `dev:studio` instead of production. The allow flag is required so a poisoned `HUD_STUDIO_UI_ORIGIN` alone cannot redirect the session token.
