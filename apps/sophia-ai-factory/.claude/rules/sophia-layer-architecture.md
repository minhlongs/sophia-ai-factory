# Sophia 4-Layer Architecture

> Authoritative code organization for `apps/sophia-ai-factory/src/`. Enforced mechanically by `npm run check:boundaries` and ESLint `no-restricted-imports`.

## Layers

| Layer | Role | Examples |
|---|---|---|
| **seed** | Foundational primitives ("what never changes") — types, config, sync D1 client, auth base, security utils, logger | `seed/auth/`, `seed/config/tiers/`, `seed/db/client.ts`, `seed/types/`, `seed/utils/logger-utility.ts` |
| **tree** | Reusable domain logic — BYOK store, Telegram bot, handover, audit, credentials | `tree/byok/`, `tree/telegram/`, `tree/handover/`, `tree/audit/`, `tree/credentials/` |
| **forest** | Infrastructure orchestrators — Inngest jobs, RaaS gateway, usage metering, quota | `forest/inngest/`, `forest/raas/`, `forest/usage-metering/`, `forest/quota/`, `forest/components/` |
| **land** | Customer business workflows — billing, payouts, affiliates, promo, refunds | `land/billing/`, `land/payouts/`, `land/affiliates/`, `land/promo/`, `land/refunds/` |

## Import Direction Rules

- `seed` → imported by any layer (must not import `tree`/`forest`/`land`).
- `tree` → imports `seed` only.
- `forest` → imports `seed`, `tree` (+ one-way `forest → land` orchestration per `cross-layer-orchestration.md`).
- `land` → imports `seed`, `tree` (never `forest` — prevents circular dependencies).
- Top-level domains should expose public APIs via `index.ts` barrel exports (do not re-export `__tests__/` or internal helpers).
- `src/lib/` is deleted; all new primitives belong in `seed/`. See `apps/sophia-ai-factory/CLAUDE.md` for canonical import paths.
