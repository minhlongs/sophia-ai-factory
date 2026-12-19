# CLAUDE.md

Guidance for Claude Code working in **Sophia AI Factory**. Always run commands from `apps/sophia-ai-factory/` (root `package.json` is tooling only).

## Product North Star — Affiliate Video ONLY

**Sophia AI Factory** is a Next.js 16 App Router SaaS on Cloudflare Workers for **Affiliate Video ONLY**: BYOK AI Video → Short-Form Video (YouTube Shorts / TikTok / Instagram Reels) + `@Sophia_Bbot` → Affiliate Attribution & Payouts → NOWPayments USDT.

- **No-Code / No-Tech Doctrine**: Customers self-input all BYOK keys (AI, payments, affiliate networks) in the Setup Wizard. Operator manages **platform only** — never require operator-side third-party credentials to mark a feature complete. Full spec: `apps/sophia-ai-factory/.claude/rules/sophia-no-tech-doctrine.md`.
- **i18n**: All customer-facing copy must be bilingual Vietnamese + English (`next-intl`, `[locale]`).
- **Payments & Geo Policy**: Active Checkout & Payouts = **NOWPayments (USDT) ONLY**. ALL Vietnam payment/QR rails (`PayOS`, `VietQR`, `VN QR`, `NAPAS 247`, `VND bank transfer`, `pilot_14d` 1.99M VND) are **HIDDEN ON STANDBY** (`FEATURE_PAYOS="false"`) until explicit founder unlock order (dormant backend PayOS routes stay intact & fail-closed `503`). **Vietnam IP geo-block** is active by default (with revocable HMAC-signed bypass passes for authorized access). **Banned** = Polar.sh, PayPal.

## Protected Flows (DO NOT BREAK)

1. **Setup Wizard** — BYOK API key onboarding (OpenRouter, ElevenLabs, D-ID, HeyGen).
2. **Telegram Bot** — `@Sophia_Bbot` commands (`/campaign`, `/status`, `/results`).
3. **Payment Flow** — NOWPayments IPN webhook → tier activation.

## Architecture & Canonical Imports

- 4-layer boundaries (`seed → tree → forest → land`, enforced by `npm run check:boundaries`); `src/lib/` is deleted.
- **Auth**: `@/seed/auth/better-auth-session` (`getCurrentUser`) | **DB (sync, never `await`)**: `@/seed/db/client` (`createServerClient`) | **Tier**: `@/seed/db/get-user-tier` (`getUserTier`), `@/seed/config/tiers`.
- Long-running workflows (video generation, multi-step jobs) run in **Inngest**, never in the request path. Full table & financial patterns: `apps/sophia-ai-factory/CLAUDE.md`.

## Deployment Contract

- **Canonical pipeline**: `.github/workflows/deploy.yml` on push to `main` (or `workflow_dispatch`).
- Local `npm run deploy:full` is blocked without `EMERGENCY_CF_DIRECT=1`.
- **Green proof**: CI `deploy.yml` exits 0 AND live `https://sophia-ai-factory.minhlong-rice.workers.dev/api/version` (custom domain: `https://aff.mekongmind.com`) `shortSha` matches `git rev-parse --short=8 HEAD` bit-for-bit. Full spec: `apps/sophia-ai-factory/.claude/rules/sophia-deploy-verify.md`.

## Zen Design OS V2 Bootstrap (Design / UI / Stitch Tasks)

Before any UI, frontend, or Stitch work, load:
1. `apps/sophia-ai-factory/design/governance/DESIGN_DNA.md` (`DS-MKT-01`, `2.0.0-FE-R06.1`)
2. `apps/sophia-ai-factory/design/governance/EXPERIENCE_RULES.md`
3. `apps/sophia-ai-factory/design/governance/APPROVAL_MANIFEST.json` (`78abcaab4c9095a14c93c12ae25885095616e20909fc30df933f714559611bc1`)
4. `apps/sophia-ai-factory/design/governance/ROUTE_SCREEN_MAP.json`
5. `apps/sophia-ai-factory/design/stitch/fe-r06-unified-handoff/FE_R07_IMPLEMENTATION_CHECKPOINT.json`

Run `node apps/sophia-ai-factory/scripts/validate-design-authority.mjs` (must print `DESIGN_AUTHORITY_PASS`; fail-closed for design tasks only). Full rules: `.claude/rules/zen-design-os-v2.md` & `apps/sophia-ai-factory/.claude/rules/sophia-design-authority.md`.
