# Sophia Go-Live Activation Checklist

Last updated: 2026-12-11

Use this as the single operational checklist before a customer-facing launch. Fill the evidence column with links, screenshots, command output, or dashboard timestamps.

> **Canonical Production URL:** `https://sophia-ai-factory.minhlong-rice.workers.dev`
> **Verified Live Baseline (2026-12-11):** Commit `de87906b` (`origin/main`) is live on the isolated `minhlong-rice` Cloudflare account (`deploy.yml` run `48722783755` `SUCCESS`, `8,258.83 KiB` gzip bundle, D1 migrations applied). Live probes confirmed `GET /api/health` → `200 healthy` and `GET /api/videos/probe-id/hls` → `401` (fail-closed). Unauthenticated `POST /api/webhooks/telegram` currently returns `200` (dormant) because Core Worker Secrets and `TELEGRAM_BOT_TOKEN` / `TELEGRAM_WEBHOOK_SECRET` have not yet been provisioned on the `minhlong-rice` Worker. Complete Steps 1–3 below to reach 100% Go-Live Green.

| Area | Check | Status | Evidence |
|---|---|---|---|
| Production | `https://sophia-ai-factory.minhlong-rice.workers.dev` deployed on `de87906b` (`deploy.yml` green, D1 migrations applied, bundle within limits) | DONE | Verified `2026-12-11` on `de87906b`: `deploy.yml` run `48722783755` `SUCCESS` (`8,258.83 KiB` gzip), D1 migrations applied on `sophia-raas-db`. |
| Production | `/api/health` and `/api/version` return healthy status and commit SHA parity | DONE | Verified `2026-12-11` on `de87906b`: `GET /api/health` → `200 healthy`; live Worker deployed at `de87906b`. Re-verify after secrets provisioning via `PROD_URL="https://sophia-ai-factory.minhlong-rice.workers.dev" bash apps/sophia-ai-factory/scripts/verify-production-deploy.sh`. |
| Security (Fail-Closed) | Private media/video routes fail closed without auth (`GET /api/videos/probe-id/hls` → `401`) | DONE | Verified `2026-12-11` live probe on `de87906b`: `GET /api/videos/probe-id/hls` → `HTTP 401`. |
| Cloudflare Infra | Worker, D1 (`sophia-raas-db`, `sophia-tag-cache`), R2 (`sophia-ai-factory-opennext-cache`, `sophia-videos`, `sophia-backups`, `sophia-private-media`), KV (`EXPERIMENT_KV`, `KV_KV`), and Analytics Engine (`WAE`) bindings active on `minhlong-rice` | DONE | Verified `2026-12-11` via `deploy.yml` run `48722783755` `SUCCESS` on isolated `minhlong-rice` account (previous `2026-12-07` `[code: 10089]` / `1101` incident resolved by account isolation; see `docs/admin-ops/cloudflare-account-isolation-runbook.md`). |
| Billing (PayOS) | PayOS Vietnam domestic backup status documented (`FEATURE_PAYOS="false"`; Polar.sh & PayPal banned) | DONE | Optional backup disabled by default (`FEATURE_PAYOS="false"` in `wrangler.toml`). Primary payment rail is NOWPayments USDT. |
| Support | Support ticket SOP and channels linked in docs | DONE | Documented in `docs/admin-ops/support-ticket-sop.md` (`support@mekongmind.com`, `@Sophia_Bbot`, P1–P4 SLAs and escalation paths). |
| Legal | Terms, privacy, affiliate terms, and refund policy published | DONE | Public routes `/vi/terms`, `/vi/privacy`, `/vi/affiliate-terms`; refund policy and Option A pilot terms documented in `docs/admin-ops/payment-pricing-source-of-truth.md`. |
| Sales | First-customer close SOP ready for founder/operator | DONE | Documented in `docs/admin-ops/first-customer-close-sop.md` (pre-demo, demo call, close, first-7-days checklist). |
| **Founder Action 1 — Worker Secrets (`minhlong-rice`)** | Provision all **REQUIRED** Core Auth/Crypto/Signing, Runtime URL, Billing (NOWPayments), Inngest, and Observability secrets on the `minhlong-rice` Worker (`npx wrangler secret list --name sophia-ai-factory` shows all required names) | **TODO** | Fresh `minhlong-rice` Worker requires initial secret provisioning (Wave 1–4 hardened keys + provider credentials). See Runbook Step 1 below. |
| **Founder Action 2 — Telegram Webhook Cutover** | Provision `TELEGRAM_BOT_TOKEN` & `TELEGRAM_WEBHOOK_SECRET`, register `setWebhook` via `--form-string` to `https://sophia-ai-factory.minhlong-rice.workers.dev/api/webhooks/telegram`, verify unsigned `POST` returns `401` (not `200` dormant or `500`), and confirm `@Sophia_Bbot` replies to `/help` | **TODO** | Live probe `2026-12-11` on `de87906b` returned `200` (dormant: `TELEGRAM_BOT_TOKEN` unset on `minhlong-rice`). See Runbook Step 2 below & `docs/telegram-bot-setup.md`. |
| **Founder Action 3 — 1-Time Paid Live Smoke** | Run 1 low-value paid NOWPayments USDT checkout (`verify:saas-payment:live`) and 1 live BYOK Video #1 render (`verify:user-video-flow:live`) on a dedicated non-customer test tenant (`PayOS` remains optional `payos_disabled`) | **TODO** | Intentionally deferred to founder execution to avoid unauthorized spend. See Runbook Step 3 below. |

## Definition of Go-Live Green

Sophia is go-live green only when production deploy parity, Core Worker Secrets, fail-closed auth/video/webhook probes, billing (NOWPayments USDT), BYOK video generation, Telegram webhook authentication (`401` unsigned + `/help` reply), support intake, monitoring, and legal checks have verified evidence. A green build alone is not enough.

## Evidence Storage

Store launch evidence in `plans/reports/` or the active go-live plan folder. Keep customer private data and secret values out of screenshots, logs, and reports.

---

## Authoritative Worker Secret Inventory (`de87906b`)

Derived from `apps/sophia-ai-factory/src/**` and `apps/sophia-ai-factory/wrangler.toml` on commit `de87906b`. **Names and formats only — never commit or paste real secret values.**

> **Already configured in `wrangler.toml` `[vars]` (do NOT set as secrets):** `HOSTNAME`, `WORKER_TECHNICAL_URL`, `ALLOWED_HOSTS`, `BETTER_AUTH_URL`, `APP_URL`, `BYOK_ENABLED`, `IS_CONFIGURED`, `FEATURE_PAYOS`, `WORKFLOW_REAL_LLM_ENABLED`, `LLM_CACHE_ENABLED`, `HONEYCOMB_DATASET`, `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_SERVICE_NAME`, `OTEL_SAMPLERATE`.
> **Auto-injected by CI (`deploy.yml` Stage 3b — do NOT set manually):** `COMMIT_SHA`, `DEPLOYED_AT`, `DEPLOY_BRANCH`.

### A. REQUIRED for Go-Live (`minhlong-rice` Worker)

| Category | Secret Name | Required Format / Source | Purpose |
|---|---|---|---|
| Core Auth & Crypto | `BETTER_AUTH_SECRET` | 64 hex chars (`openssl rand -hex 32`) | Better Auth session signing key |
| Core Auth & Crypto | `BYOK_MASTER_KEY` | **Base64 32 bytes** (`openssl rand -base64 32`) | AES-256-GCM KEK for customer BYOK API keys (`byok-crypto-service.ts`) |
| Core Auth & Crypto | `CREDENTIALS_MASTER_KEY` | **64 hex chars** (`openssl rand -hex 32`) | AES-256-GCM master key for stored credentials (`seed/crypto/encryption.ts`) |
| Core Auth & Crypto | `OAUTH_TOKEN_ENC_KEY` | **64 hex chars** (`openssl rand -hex 32`) | AES-256-GCM key for encrypted OAuth tokens (`seed/crypto/token-crypto.ts`) |
| Core Auth & Crypto | `API_ENCRYPTION_KEY` | **64 hex chars** (`openssl rand -hex 32`) | AES-GCM encryption key for provider credentials (`seed/security/encryption-aes-gcm.ts`) |
| Core Signing | `VIDEO_DOWNLOAD_SIGNING_SECRET` | 64 hex chars (`openssl rand -hex 32`) | HMAC signing for `/api/videos/[id]/download` & `/api/publishing/media` |
| Core Signing | `SUBID_HMAC_SECRET` | 64 hex chars (`openssl rand -hex 32`) | HMAC signing for `/api/r/[code]` affiliate attribution subIDs |
| Core Signing | `OAUTH_STATE_SECRET` | 64 hex chars (`openssl rand -hex 32`) | OAuth state/PKCE CSRF verification across social connect/callback routes |
| Crons & Internal | `CRON_SECRET` | 64 hex chars (`openssl rand -hex 32`) | Bearer auth for `/api/cron/*`, D1 backup, and internal admin endpoints |
| Runtime URL | `NEXT_PUBLIC_APP_URL` | `https://sophia-ai-factory.minhlong-rice.workers.dev` | Canonical server-side origin for shortlinks, emails, OAuth callbacks, Telegram/NOWPayments callbacks |
| Telegram Bot | `TELEGRAM_BOT_TOKEN` | From `@BotFather` | `@Sophia_Bbot` bot token (Protected Flow #2; if unset, webhook stays dormant `200`) |
| Telegram Bot | `TELEGRAM_WEBHOOK_SECRET` | 64 hex chars (`openssl rand -hex 32`) | Fail-closed `X-Telegram-Bot-Api-Secret-Token` check (`401` on unsigned POST) |
| Billing (NOWPayments) | `NOWPAYMENTS_API_KEY` | NOWPayments Dashboard | Primary USDT invoice creation, refunds, and mass payouts (Protected Flow #3) |
| Billing (NOWPayments) | `NOWPAYMENTS_IPN_SECRET` | NOWPayments Dashboard | IPN HMAC-SHA512 webhook verification (`/api/webhooks/nowpayments` & payout webhook) |
| Async Workflows | `INNGEST_EVENT_KEY` | Inngest Dashboard | Event dispatch for async video generation & campaign pipelines |
| Async Workflows | `INNGEST_SIGNING_KEY` | Inngest Dashboard | Webhook signature verification for Inngest callbacks |
| Observability | `NEXT_PUBLIC_SENTRY_DSN` | Sentry Project Settings | Runtime error reporting DSN (real-time edge logs also available via `npx wrangler tail`) |
| Deploy Verification | `INTROSPECT_TOKEN` | 64 hex chars (`openssl rand -hex 32`, save in password manager) | Required for `/api/version` full `commitSha` introspection used by Step 3 live smoke scripts (`SOPHIA_VERSION_INTROSPECT_TOKEN`) |

### B. OPTIONAL / Customer-Feature-Specific Secrets (Non-Blocking for Go-Live)

| Category | Secret Name(s) | When Needed |
|---|---|---|
| Social OAuth — YouTube Shorts | `GOOGLE_CLIENT_ID`, `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REDIRECT_URI`, `YOUTUBE_WEBHOOK_VERIFY_TOKEN`, `YOUTUBE_WEBHOOK_SECRET` | Needed when enabling direct YouTube Shorts OAuth publishing & PubSubHubbub notifications (`GOOGLE_CLIENT_ID` is checked by `/api/oauth/youtube/connect`; `YOUTUBE_CLIENT_ID` / `YOUTUBE_CLIENT_SECRET` by token refresh/publisher) |
| Social OAuth — TikTok | `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, `TIKTOK_REDIRECT_URI`, `TIKTOK_WEBHOOK_SECRET` | Needed when enabling direct TikTok short-form publishing |
| Social OAuth — Instagram Reels | `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET`, `INSTAGRAM_REDIRECT_URI` | Needed when enabling direct Instagram Reels publishing |
| Billing — PayOS (VN Backup) | `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` | Only when enabling VN bank transfer (`FEATURE_PAYOS = "true"` in `wrangler.toml`) |
| Observability & Health | `SENTRY_AUTH_TOKEN`, `HONEYCOMB_API_KEY`, `HEALTH_CHECK_SECRET` | Optional Sentry sourcemap upload (No-Tech Doctrine: errors still capture without it), Honeycomb OTel export, and standalone health worker probe secret |
| Sponsor / Fallback AI Keys | `HEYGEN_API_KEY`, `HEYGEN_WEBHOOK_SECRET`, `OPENROUTER_API_KEY`, `ELEVENLABS_API_KEY`, `DID_API_KEY` | Optional platform/test fallback only — customers supply their own BYOK keys in the Setup Wizard (No-Tech Doctrine) |
| Affiliate Scout Crons | `SHAREASALE_TOKEN`, `SHAREASALE_AFFILIATE_ID`, `AWIN_API_TOKEN`, `AWIN_PUBLISHER_ID`, `RAKUTEN_TOKEN` | Only if enabling platform-level Affiliate Scout discovery crons |
| Key Rotation (`*_PREV`) | `CREDENTIALS_MASTER_KEY_PREV`, `OAUTH_TOKEN_ENC_KEY_PREV` | Only during zero-downtime encryption key rotation |
| Ops Reference (Not Read at Runtime) | `NOWPAYMENTS_WALLET` | Optional ops-only merchant payout wallet note (0 runtime references in `src/` on `de87906b`) |

---

## Founder Go-Live Runbook (3 Steps to 100% Go-Live Green)

Run all commands from `apps/sophia-ai-factory/` while authenticated to the `minhlong-rice` Cloudflare account (`npx wrangler whoami`).

### Step 1 — Provision Core Worker Secrets on `minhlong-rice`

#### Step 1A — 1-Shot Generator for Self-Generated Crypto, Signing & Runtime URL Secrets

> **ONE-TIME INITIAL PROVISIONING WARNING:** Run this block **only once** on a fresh Worker before customers store encrypted BYOK or OAuth credentials. Re-running it later overwrites `BYOK_MASTER_KEY`, `CREDENTIALS_MASTER_KEY`, `OAUTH_TOKEN_ENC_KEY`, and `API_ENCRYPTION_KEY`, making existing encrypted D1 rows unreadable unless rotated via `*_PREV`. Values are piped directly to Wrangler and never echoed to stdout.

```bash
cd apps/sophia-ai-factory

# Verify you are targeting the isolated minhlong-rice Cloudflare account
npx wrangler whoami

# 1. Base64 32-byte key (EXACT format required by byok-crypto-service.ts)
openssl rand -base64 32 | tr -d '\n' | npx wrangler secret put BYOK_MASTER_KEY --name sophia-ai-factory

# 2. 64-char hex (32-byte) crypto, signing, auth, and cron secrets
for key in \
  BETTER_AUTH_SECRET \
  CREDENTIALS_MASTER_KEY \
  OAUTH_TOKEN_ENC_KEY \
  API_ENCRYPTION_KEY \
  VIDEO_DOWNLOAD_SIGNING_SECRET \
  SUBID_HMAC_SECRET \
  OAUTH_STATE_SECRET \
  CRON_SECRET
do
  openssl rand -hex 32 | tr -d '\n' | npx wrangler secret put "$key" --name sophia-ai-factory
done

# 3. Canonical runtime app URL (prevents fallback to legacy defaults)
printf '%s' 'https://sophia-ai-factory.minhlong-rice.workers.dev' \
  | npx wrangler secret put NEXT_PUBLIC_APP_URL --name sophia-ai-factory
```

#### Step 1B — Interactive `wrangler secret put` for External Provider Secrets

Paste each value when prompted (never commit or paste secrets into chat):

```bash
cd apps/sophia-ai-factory

# Required — Telegram BotFather token (webhook secret is set in Step 2)
npx wrangler secret put TELEGRAM_BOT_TOKEN --name sophia-ai-factory

# Required — Billing (NOWPayments USDT primary)
npx wrangler secret put NOWPAYMENTS_API_KEY --name sophia-ai-factory
npx wrangler secret put NOWPAYMENTS_IPN_SECRET --name sophia-ai-factory

# Required — Async Video & Campaign Workflows (Inngest)
npx wrangler secret put INNGEST_EVENT_KEY --name sophia-ai-factory
npx wrangler secret put INNGEST_SIGNING_KEY --name sophia-ai-factory

# Required — Error Monitoring (Sentry)
npx wrangler secret put NEXT_PUBLIC_SENTRY_DSN --name sophia-ai-factory

# Required — Deploy Verification Introspection Token (generate via `openssl rand -hex 32`,
# save in your password manager, and reuse as SOPHIA_VERSION_INTROSPECT_TOKEN in Step 3)
npx wrangler secret put INTROSPECT_TOKEN --name sophia-ai-factory

# Optional — Social OAuth (set only the platforms you are enabling at launch)
# npx wrangler secret put GOOGLE_CLIENT_ID --name sophia-ai-factory
# npx wrangler secret put YOUTUBE_CLIENT_ID --name sophia-ai-factory
# npx wrangler secret put YOUTUBE_CLIENT_SECRET --name sophia-ai-factory
# npx wrangler secret put YOUTUBE_WEBHOOK_VERIFY_TOKEN --name sophia-ai-factory
# npx wrangler secret put TIKTOK_CLIENT_KEY --name sophia-ai-factory
# npx wrangler secret put TIKTOK_CLIENT_SECRET --name sophia-ai-factory
# npx wrangler secret put INSTAGRAM_APP_ID --name sophia-ai-factory
# npx wrangler secret put INSTAGRAM_APP_SECRET --name sophia-ai-factory

# Optional — PayOS VN domestic backup (only if setting FEATURE_PAYOS="true")
# npx wrangler secret put PAYOS_CLIENT_ID --name sophia-ai-factory
# npx wrangler secret put PAYOS_API_KEY --name sophia-ai-factory
# npx wrangler secret put PAYOS_CHECKSUM_KEY --name sophia-ai-factory
```

Verify all required secret names are registered (prints names only, never values):

```bash
npx wrangler secret list --name sophia-ai-factory
```

---

### Step 2 — Telegram Webhook Cutover (`TELEGRAM_WEBHOOK_SECRET` + `setWebhook`)

1. Generate a 64-character hex secret, store it on `sophia-ai-factory`, and register the exact same `secret_token` with Telegram in one shell session (replace `<TELEGRAM_BOT_TOKEN>` with your BotFather token):

```bash
cd apps/sophia-ai-factory
SECRET_TOKEN="$(openssl rand -hex 32)"
printf '%s' "$SECRET_TOKEN" | npx wrangler secret put TELEGRAM_WEBHOOK_SECRET --name sophia-ai-factory

curl -sS \
  --form-string "url=https://sophia-ai-factory.minhlong-rice.workers.dev/api/webhooks/telegram" \
  --form-string "secret_token=$SECRET_TOKEN" \
  "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook"

unset SECRET_TOKEN
```

2. Verify fail-closed `401` on unauthenticated webhook requests, then send `/help` to `@Sophia_Bbot` in Telegram and confirm the command list reply:

```bash
curl -s -o /dev/null -w "%{http_code}\n" -X POST \
  "https://sophia-ai-factory.minhlong-rice.workers.dev/api/webhooks/telegram" \
  -H "Content-Type: application/json" -d '{}'
# Expected: 401
# (200 = dormant / TELEGRAM_BOT_TOKEN unset; 500 = TELEGRAM_WEBHOOK_SECRET unset)
```

3. Configure **NOWPayments Merchant Dashboard** (`Store Settings -> Payment Settings -> Instant Payment Notifications`):
   - Set **IPN Callback URL** to `https://sophia-ai-factory.minhlong-rice.workers.dev/api/webhooks/nowpayments`.
   - Confirm the IPN Secret Key matches `NOWPAYMENTS_IPN_SECRET` set in Step 1B, and confirm production (non-sandbox) store + USDT payout wallet are active.
   - Verify NOWPayments IPN fail-closed gate (non-spending):

```bash
curl -s -o /dev/null -w "%{http_code}\n" -X POST \
  "https://sophia-ai-factory.minhlong-rice.workers.dev/api/webhooks/nowpayments" \
  -H "Content-Type: application/json" -d '{}'
# Expected: 400 (Missing signature) — never 500
```

---

### Step 3 — 1-Time Paid Live Smoke (Dedicated Non-Customer Test Tenant)

Run both proofs from `apps/sophia-ai-factory/` using a **dedicated non-customer test tenant** (note: `PayOS` is optional `payos_disabled` and does not block Go-Live Green; `SOPHIA_VERSION_INTROSPECT_TOKEN` is **required** by both scripts and must match the Worker's `INTROSPECT_TOKEN` secret set in Step 1B):

1. **Paid NOWPayments USDT checkout & tier activation proof (`verify:saas-payment:live`):**

```bash
cd apps/sophia-ai-factory
SOPHIA_PAYMENT_LIVE_CONFIRM=run-test-payment \
SOPHIA_PAYMENT_ALLOW_PRODUCTION=1 \
SOPHIA_PAYMENT_LIVE_BASE_URL=https://sophia-ai-factory.minhlong-rice.workers.dev \
SOPHIA_PAYMENT_LIVE_EMAIL='<TEST_TENANT_EMAIL>' \
SOPHIA_PAYMENT_LIVE_PASSWORD='<TEST_TENANT_PASSWORD>' \
SOPHIA_PAYMENT_LIVE_TIER=BASIC \
SOPHIA_PAYMENT_LIVE_PERIOD=monthly \
SOPHIA_PAYMENT_LIVE_AMOUNT_CONFIRMED_USD=199 \
SOPHIA_VERSION_INTROSPECT_TOKEN='<INTROSPECT_TOKEN>' \
SOPHIA_PAYMENT_LIVE_EVIDENCE_PATH=../../plans/reports/live-payment-proof.json \
npm run verify:saas-payment:live
```

2. **Live BYOK Video #1 render & publish proof (`verify:user-video-flow:live`):**

```bash
cd apps/sophia-ai-factory
SOPHIA_LIVE_CONFIRM=run-real-provider-flow \
SOPHIA_LIVE_TEST_TENANT=1 \
SOPHIA_LIVE_ALLOW_PRODUCTION=1 \
SOPHIA_LIVE_BASE_URL=https://sophia-ai-factory.minhlong-rice.workers.dev \
SOPHIA_LIVE_EMAIL='<TEST_TENANT_EMAIL>' \
SOPHIA_LIVE_PASSWORD='<TEST_TENANT_PASSWORD>' \
SOPHIA_LIVE_EXPECTED_TIER=BASIC \
SOPHIA_LIVE_OPENROUTER_API_KEY='<BYOK_OPENROUTER_KEY>' \
SOPHIA_LIVE_HEYGEN_API_KEY='<BYOK_HEYGEN_KEY>' \
SOPHIA_LIVE_CHANNEL_PROVIDERS=telegram,youtube \
SOPHIA_VERSION_INTROSPECT_TOKEN='<INTROSPECT_TOKEN>' \
SOPHIA_LIVE_EVIDENCE_PATH=../../plans/reports/live-video-proof.json \
npm run verify:user-video-flow:live
```

Once Steps 1, 2, and 3 pass, mark all three Founder Action rows `DONE` above with the generated evidence paths and timestamps.
