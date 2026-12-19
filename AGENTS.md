# AGENTS.md

Canonical agent contract for **Sophia AI Factory** (**Affiliate Video ONLY**: BYOK AI Video → Short-Form Video YT Shorts/TikTok/IG Reels + `@Sophia_Bbot` → Affiliate Attribution/Payouts → NOWPayments USDT).

## Working Directory Rule

Repo này là phạm vi làm việc duy nhất. Không cd sang dự án khác.
Nếu cần đọc/sửa dự án khác: nói cho user và chờ cho phép trước khi cd.

## Canonical Sources

1. `apps/sophia-ai-factory/CLAUDE.md` — app rules, financial patterns, canonical imports.
2. `apps/sophia-ai-factory/.claude/rules/sophia-layer-architecture.md` — `seed → tree → forest → land` boundaries.
3. `apps/sophia-ai-factory/.claude/rules/sophia-no-tech-doctrine.md` — BYOK & operator-platform-only doctrine.
4. `apps/sophia-ai-factory/.claude/rules/sophia-deploy-verify.md` — CI/CD deploy proof.
5. `docs/admin-ops/payment-pricing-source-of-truth.md` — billing provider truth.

## Zen Design OS V2 Bootstrap (Design / UI / Stitch Tasks)

Before any design, UI, frontend, or Google Stitch task, load:
1. `apps/sophia-ai-factory/design/governance/DESIGN_DNA.md` (`DS-MKT-01`, `2.0.0-FE-R06.1`)
2. `apps/sophia-ai-factory/design/governance/EXPERIENCE_RULES.md`
3. `apps/sophia-ai-factory/design/governance/APPROVAL_MANIFEST.json` (`78abcaab4c9095a14c93c12ae25885095616e20909fc30df933f714559611bc1`)
4. `apps/sophia-ai-factory/design/governance/ROUTE_SCREEN_MAP.json`
5. `apps/sophia-ai-factory/design/stitch/fe-r06-unified-handoff/FE_R07_IMPLEMENTATION_CHECKPOINT.json`
6. `apps/sophia-ai-factory/design/governance/DESIGN_DECISIONS.md` & `DESIGN_ANTI_PATTERNS.md`

Run `node apps/sophia-ai-factory/scripts/validate-design-authority.mjs` (`DESIGN_AUTHORITY_PASS` required; fail-closed for design tasks only). Clause: `VISUAL_LAYOUT_ONLY_NO_STITCH_COPY`. Typography: `Google Sans Flex` + `JetBrains Mono`.

## Mandatory Work Invariants

- Preserve 3 Protected Flows: **Setup Wizard** (BYOK), **`@Sophia_Bbot`** Telegram bot, **NOWPayments** IPN tier activation.
- Canonical imports: `@/seed/auth/better-auth-session`, `@/seed/db/client` (`createServerClient()` is sync — never `await`), `@/seed/db/get-user-tier`, `@/seed/config/tiers`.
- Prefer Server Actions (`'use server'`) for mutations; bilingual VN+EN for all customer-facing copy; never hardcode API keys.
- Delete only generated/stale artifacts; include impact & migration path for any non-trivial deletion.

## Deployment & Payment Rules

- **Canonical pipeline**: `.github/workflows/deploy.yml` (push to `main` or `workflow_dispatch`). Local `npm run deploy:full` requires `EMERGENCY_CF_DIRECT=1`.
- **Verification mandate**: HTTP 200 is not proof. Live `https://sophia-ai-factory.minhlong-rice.workers.dev/api/version` (custom domain: `https://aff.mekongmind.com`) `shortSha` must match commit SHA bit-for-bit.
- **Payments & Geo Policy**: Active Checkout & Payouts = **NOWPayments (USDT) ONLY**. ALL Vietnam payment/QR rails (`PayOS`, `VietQR`, `VN QR`, `NAPAS 247`, `VND bank transfer`, `pilot_14d` 1.99M VND) are **HIDDEN ON STANDBY** (`FEATURE_PAYOS="false"`) until explicit founder unlock order — never expose them in customer-facing UI, docs, guides, SOPs, or marketing copy (dormant backend PayOS routes stay intact & fail-closed `503`). **Vietnam IP geo-block** is active by default (with revocable HMAC-signed bypass passes for authorized access). **Banned** = Polar.sh, PayPal. Stripe is not customer billing unless an approved affiliate payout/KYC flow explicitly requires it.
