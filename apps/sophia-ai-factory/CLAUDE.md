# CLAUDE.md

Production app rules for **Sophia AI Factory** (`apps/sophia-ai-factory/`). Run all npm/wrangler commands from this directory.

## Identity — Affiliate Video ONLY

Next.js 16 App Router SaaS on Cloudflare Workers (`.github/workflows/deploy.yml`) for **Affiliate Video ONLY**: BYOK AI Video → Short-Form Video (YT Shorts / TikTok / IG Reels) + `@Sophia_Bbot` → Affiliate Attribution & Payouts → NOWPayments USDT. Customers are non-technical CEOs using BYOK keys.

## Financial Code Patterns (Mandatory)

- **Atomic Lock**: `INSERT ... ON CONFLICT DO NOTHING` (D1 has no transactions). Check `meta.changes` for ownership.
- **Result<T,E>**: Never `throw` in financial code. Return `success(data)` / `failure({ code, message })`.
- **Event IDs**: `nowpayments_{id}_{status}`, `clickbank_{receipt}_{type}`, `topup_{id}_{status}`, `refund_{purchase_id}`.
- **Stale Lock Recovery**: After 5 min, treat unprocessed locks as stale — mark processed and retry.
- **Circuit Breaker**: Every external HTTP call (OpenRouter, ElevenLabs, D-ID, HeyGen, NOWPayments, ClickBank, Replicate, fal.ai) uses `shouldAllowRequest` / `recordSuccess` / `recordFailure` from `@/seed/security/circuit-breaker` with failure-kind classification (`AUTH_FAILURE` → immediate open, `RATE_LIMIT` → cooldown, `SERVER_ERROR` → backoff; HALF_OPEN probe failure → immediate re-open).

## Canonical Import Paths

Enforced by `npm run check:boundaries` and ESLint (`no-restricted-imports`). Never re-introduce `@/lib/*`.

| Concern | Import |
|---------|--------|
| Auth session | `import { getCurrentUser } from '@/seed/auth/better-auth-session'` |
| Auth client | `import { authClient } from '@/seed/auth/better-auth-client'` |
| DB client (sync) | `import { createServerClient } from '@/seed/db/client'` (DO NOT `await`) |
| Tier lookup / config | `import { getUserTier } from '@/seed/db/get-user-tier'` · `import { TIER_CONFIGS, TIER_CONFIG } from '@/seed/config/tiers'` |
| Tier pricing | `import { TOPUP_PRICE_PER_MCU } from '@/seed/config/tiers/tier-configs'` |
| Result / FailureKind | `import { success, failure, type Result } from '@/seed/types/result'` · `@/seed/types/failure-kind` |
| Overage billing / Quota cache | `@/seed/db/overage-billing-ops` · `@/seed/kv/quota-cache-ops` |
| Circuit breaker | `@/seed/security/circuit-breaker` |
| Inngest client | `import { inngest } from '@/seed/inngest/client'` |
| Provider cert / Image gen | `@/seed/ai/provider-certification` · `@/seed/ai/image-generation-provider` |
| Locale-aware Link | `import { Link } from '@/navigation'` (named export) |

## Protected Flows (DO NOT BREAK)

1. **Setup Wizard** — BYOK API key onboarding (OpenRouter, ElevenLabs, D-ID, HeyGen).
2. **Telegram Bot** — `@Sophia_Bbot` commands (`/campaign`, `/status`, `/results`).
3. **Payment Flow** — NOWPayments IPN webhook → tier activation.

## Runtime & Architecture Invariants

- **Database**: Primary = Cloudflare D1 (`createServerClient()` is sync; `getD1()` for raw SQL). Secondary = Supabase only for OAuth callbacks / legacy shared flows. Migrations live in `migrations/` (`scripts/apply-migrations.sh`).
- **i18n**: `next-intl` with `[locale]`, `localePrefix: 'always'`, default `vi`. All customer copy must be bilingual VN+EN (`messages/vi.json`, `messages/en.json`).
- **Mutations & Workflows**: Prefer Server Actions (`'use server'`) with `getCurrentUser()`. Long-running video/multi-step workflows run in **Inngest**, never in request handlers. Validate all API inputs with Zod.
- **Tier Enum**: `BASIC | PREMIUM | ENTERPRISE | MASTER` (uppercase only).
- **No-Tech Doctrine**: Customers self-input BYOK keys; operator manages platform only (`.claude/rules/sophia-no-tech-doctrine.md`).
- **Payments & Geo Policy**: Active Checkout & Payouts = **NOWPayments (USDT) ONLY**. ALL Vietnam payment/QR rails (`PayOS`, `VietQR`, `VN QR`, `NAPAS 247`, `VND bank transfer`, `pilot_14d` 1.99M VND) are **HIDDEN ON STANDBY** (`FEATURE_PAYOS="false"`) until explicit founder unlock order — never expose them in customer-facing UI, docs, guides, SOPs, or marketing copy (dormant backend PayOS routes stay intact & fail-closed `503`). **Vietnam IP geo-block** is active by default (with revocable HMAC-signed bypass passes for authorized access). **Banned** = Polar.sh, PayPal.
- **Deploy**: Automated via `.github/workflows/deploy.yml`; local `npm run deploy:full` requires `EMERGENCY_CF_DIRECT=1` and a clean git tree. Verify live `https://sophia-ai-factory.minhlong-rice.workers.dev/api/version` (custom domain: `https://aff.mekongmind.com`) `shortSha` parity (`.claude/rules/sophia-deploy-verify.md`).

## Rule References

- `.claude/rules/sophia-layer-architecture.md` · `.claude/rules/cross-layer-orchestration.md`
- `.claude/rules/sophia-deploy-verify.md` · `.claude/rules/sophia-no-tech-doctrine.md`
- `.claude/rules/sophia-design-authority.md`

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
