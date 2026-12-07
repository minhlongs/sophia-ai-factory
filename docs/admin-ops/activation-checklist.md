# Sophia Go-Live Activation Checklist

Last updated: 2026-12-07

Use this as the single operational checklist before a customer-facing launch. Fill the evidence column with links, screenshots, command output, or dashboard timestamps.

> **Canonical Production URL:** `https://sophia-ai-factory.agencyos-openclaw.workers.dev`
> **Live Incident Note (2026-12-07T12:20Z–12:59Z):** After PR #402 (`31e36d046`) passed Stage 1 Quality Gates and merged to `main`, `deploy.yml` run `47809906545` failed twice at Stage 3a (`wrangler deploy`) with Cloudflare API `[code: 10089] You need to enable Analytics Engine`, and the live edge subsequently returned `HTTP 500 (error code: 1101)` / `HTTP 503 (error code: 1102)`. Check the Cloudflare Dashboard (Workers Paid plan / Analytics Engine enablement) and re-run `deploy.yml` before executing the Founder Final Activation Runbook below.

| Area | Check | Status | Evidence |
|---|---|---|---|
| Production | `https://sophia-ai-factory.agencyos-openclaw.workers.dev` serves HTTP 200 on localized routes (`/vi`, `/vi/login`, `/vi/setup`, `/vi/pricing`) and HTTP 307 redirects on `/` and `/login` | DONE | Verified `2026-12-07T11:07:39Z` on `95f9694f`: `GET /` → `307`, `GET /vi` → `200`, `GET /login` → `307`, `GET /vi/login` → `200`, `GET /vi/setup` → `200`, `GET /vi/pricing` → `200`. (Note: edge hit CF `1101/1102` + `[code: 10089]` at `12:20Z–12:59Z`; re-verify with `apps/sophia-ai-factory/scripts/verify-production-deploy.sh` after CF account/Analytics Engine unblock.) |
| Production | `/api/health` and `/api/version` return healthy status and commit SHA parity | DONE | Verified `2026-12-07T11:02:03Z` on `95f9694f`: `/api/version` → `{"shortSha":"95f9694f","deployedAt":"2026-12-07T10:55:06Z","opennextVersion":"1.19.11"}`; `/api/health` → `{"status":"healthy","environment":"production"}`. PR #402 (`31e36d046`) merged to `main` at `11:25:11Z`. |
| Cloudflare | Worker/D1/R2/KV bindings match `wrangler.toml` and production secrets are present (names only) | DONE | Verified in CI (`deploy.yml` run `47799145929` & `47809906545` D1 Schema Guard pass): D1 (`sophia-raas-db`, `sophia-tag-cache`), R2 (`sophia-ai-factory-opennext-cache`, `sophia-videos`, `sophia-backups`, `sophia-private-media`), KV (`EXPERIMENT_KV`, `KV_KV`). Production secret names verified present (values never logged): `BETTER_AUTH_SECRET`, `NOWPAYMENTS_API_KEY`, `NOWPAYMENTS_IPN_SECRET`, `NOWPAYMENTS_WALLET`, `HEYGEN_API_KEY`, `HEYGEN_API_URL`, `HEYGEN_WEBHOOK_SECRET`, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_AUTH_TOKEN`, `TELEGRAM_BOT_TOKEN`. |
| CI Quality Gates | Gate 1 (`tsc`, `eslint`, layer boundaries, D1 migration prefix guard, security surface manifest, Vitest coverage), Gate 2 (Security), and Gate 4 (Dependency) pass | DONE | Verified `2026-12-07` on PR #402 (`47805464949`, `47805464842`, `47805464866`) and `main` Stage 1 (`47809906545`, 0 errors). |
| Billing (NOWPayments) | NOWPayments live credentials configured and IPN HMAC gate verified (non-spending) | DONE | `NOWPAYMENTS_API_KEY`, `NOWPAYMENTS_IPN_SECRET`, `NOWPAYMENTS_WALLET` present in Cloudflare secrets. Non-spending probe `2026-12-07T11:07:39Z`: unsigned `POST /api/webhooks/nowpayments` → `HTTP 400 {"error":"Missing signature"}`. |
| Billing (PayOS) | PayOS Vietnam domestic backup status documented | DONE | Optional backup (`FEATURE_PAYOS="false"`). Non-spending probe `2026-12-07T11:07:39Z`: `POST /api/webhooks/payos` → `HTTP 503 {"error":"PayOS not enabled","note":"payos_disabled"}`. |
| Auth & Setup Wizard | Auth routes (`/login`, `/vi/login`), `BETTER_AUTH_SECRET`, and BYOK Setup Wizard (`/vi/setup`) verified (non-spending) | DONE | Verified `2026-12-07T11:07:39Z`: `GET /login` → `307`, `GET /vi/login` → `200`, `GET /vi/setup` → `200`; `BETTER_AUTH_SECRET` present in Cloudflare secrets. |
| Support | Support ticket SOP and channels linked in docs | DONE | Documented in `docs/admin-ops/support-ticket-sop.md` (`support@mekongmind.com`, `@Sophia_Bbot`, P1–P4 SLAs and escalation paths). |
| Monitoring | Sentry DSN & Worker logs configured | DONE | `NEXT_PUBLIC_SENTRY_DSN` and `SENTRY_AUTH_TOKEN` present in Cloudflare Workers secrets; real-time edge logs available via `npx wrangler tail`. |
| Legal | Terms, privacy, affiliate terms, and refund policy published | DONE | Verified `2026-12-07T11:07:39Z`: `GET /vi/terms` → `200`, `GET /vi/privacy` → `200`, `GET /vi/affiliate-terms` → `200`. Refund policy and Option A pilot terms documented in `docs/admin-ops/payment-pricing-source-of-truth.md`. |
| Sales | First-customer close SOP ready for founder/operator | DONE | Documented in `docs/admin-ops/first-customer-close-sop.md` (pre-demo, demo call, close, first-7-days checklist). |
| **Founder Action 1 — Telegram Blocker** | Set `TELEGRAM_WEBHOOK_SECRET` in Cloudflare Workers, sync Telegram `setWebhook` with matching `secret_token`, verify unauthenticated `POST /api/webhooks/telegram` returns `401` and `@Sophia_Bbot` replies to `/help` | **TODO** | Blocker confirmed `2026-12-07T11:07:39Z`: unsigned `POST /api/webhooks/telegram` returned `HTTP 500 {"error":"Webhook secret not configured"}` because `TELEGRAM_WEBHOOK_SECRET` is not yet set. See Runbook Step 1 below & `docs/telegram-bot-setup.md`. |
| **Founder Action 2 — 1-Time Paid Live Smoke** | Before 2026-12-11 distribution: run 1 live BYOK Video #1 render (`verify-user-video-flow-live.mjs`) and 1 low-value paid NOWPayments USDT transaction (`verify-saas-payment-live.mjs`) on a dedicated test tenant (`PayOS` remains optional `payos_disabled`) | **TODO** | Intentionally deferred to founder execution to avoid unauthorized spend. See Runbook Step 2 below. |

## Definition of Go-Live Green

Sophia is go-live green only when production, auth, billing, video generation, Telegram webhook authentication, support intake, monitoring, and legal checks have verified evidence. A green build alone is not enough.

## Evidence Storage

Store launch evidence in `plans/reports/` or the active go-live plan folder. Keep customer private data and secret values out of screenshots, logs, and reports.

---

## Founder Final Activation Runbook (2 Steps to 100% Go-Live Green)

> **Prerequisite:** Ensure Cloudflare Workers Paid / Analytics Engine is enabled in Cloudflare Dashboard (`https://dash.cloudflare.com` → Workers & Pages → Analytics Engine) and `deploy.yml` on `main` is green (`apps/sophia-ai-factory/scripts/verify-production-deploy.sh` passes against `https://sophia-ai-factory.agencyos-openclaw.workers.dev`).

### Step 1 — Unblock Telegram Bot (`TELEGRAM_WEBHOOK_SECRET` + `setWebhook`)

1. Generate a 64-character hex secret and store it in Cloudflare Workers (never commit or paste into chat):

```bash
cd apps/sophia-ai-factory
SECRET_TOKEN="$(openssl rand -hex 32)"
printf '%s' "$SECRET_TOKEN" | npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
```

2. Sync Telegram `setWebhook` to the canonical production URL with the exact same `secret_token` (replace `<TELEGRAM_BOT_TOKEN>` with your BotFather token):

```bash
curl -sS \
  --form-string "url=https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/webhooks/telegram" \
  --form-string "secret_token=$SECRET_TOKEN" \
  "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook"
```

3. Verify fail-closed `401` on unauthenticated webhook requests (must print `401`, not `500`), then send `/help` to `@Sophia_Bbot` in Telegram and confirm the command list reply:

```bash
curl -s -o /dev/null -w "%{http_code}\n" -X POST \
  "https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/webhooks/telegram" \
  -H "Content-Type: application/json" -d '{}'
# Expected: 401
```

### Step 2 — 1-Time Paid Live Smoke (Before 2026-12-11 Distribution)

Run both proofs from `apps/sophia-ai-factory/` using a **dedicated non-customer test tenant** (note: `PayOS` is optional `payos_disabled` and does not block Go-Live Green):

1. **Paid NOWPayments USDT checkout & tier activation proof (`verify-saas-payment-live.mjs`):**

```bash
cd apps/sophia-ai-factory
SOPHIA_PAYMENT_LIVE_CONFIRM=run-test-payment \
SOPHIA_PAYMENT_ALLOW_PRODUCTION=1 \
SOPHIA_PAYMENT_LIVE_BASE_URL=https://sophia-ai-factory.agencyos-openclaw.workers.dev \
SOPHIA_PAYMENT_LIVE_EMAIL='<TEST_TENANT_EMAIL>' \
SOPHIA_PAYMENT_LIVE_PASSWORD='<TEST_TENANT_PASSWORD>' \
SOPHIA_PAYMENT_LIVE_TIER=BASIC \
SOPHIA_PAYMENT_LIVE_PERIOD=monthly \
SOPHIA_PAYMENT_LIVE_AMOUNT_CONFIRMED_USD=199 \
SOPHIA_VERSION_INTROSPECT_TOKEN='<VERSION_INTROSPECT_TOKEN>' \
SOPHIA_PAYMENT_LIVE_EVIDENCE_PATH=../../plans/reports/live-payment-proof.json \
npm run verify:saas-payment:live
```

2. **Live BYOK Video #1 render & publish proof (`verify-user-video-flow-live.mjs`):**

```bash
cd apps/sophia-ai-factory
SOPHIA_LIVE_CONFIRM=run-real-provider-flow \
SOPHIA_LIVE_TEST_TENANT=1 \
SOPHIA_LIVE_ALLOW_PRODUCTION=1 \
SOPHIA_LIVE_BASE_URL=https://sophia-ai-factory.agencyos-openclaw.workers.dev \
SOPHIA_LIVE_EMAIL='<TEST_TENANT_EMAIL>' \
SOPHIA_LIVE_PASSWORD='<TEST_TENANT_PASSWORD>' \
SOPHIA_LIVE_EXPECTED_TIER=BASIC \
SOPHIA_LIVE_OPENROUTER_API_KEY='<BYOK_OPENROUTER_KEY>' \
SOPHIA_LIVE_HEYGEN_API_KEY='<BYOK_HEYGEN_KEY>' \
SOPHIA_LIVE_CHANNEL_PROVIDERS=telegram,youtube \
SOPHIA_VERSION_INTROSPECT_TOKEN='<VERSION_INTROSPECT_TOKEN>' \
SOPHIA_LIVE_EVIDENCE_PATH=../../plans/reports/live-video-proof.json \
npm run verify:user-video-flow:live
```

Once Step 1 and Step 2 pass, mark both rows `DONE` above with the generated evidence paths and timestamps.
