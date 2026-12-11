# Cloudflare Account-Isolation & Plan-B Bootstrap Runbook (VI / EN)

- **Last updated / Cập nhật lần cuối:** 2026-12-11
- **Status / Trạng thái:** Executed on `minhlong-rice` (`2026-12-11`, `de87906b`, `deploy.yml` run `48722783755` `SUCCESS`, live at `https://sophia-ai-factory.minhlong-rice.workers.dev`) — retained as Disaster Recovery / Account-Isolation reference; active Go-Live secrets & smoke runbook lives in `docs/admin-ops/activation-checklist.md`
- **Product Scope / Phạm vi sản phẩm:** **Sophia AI Factory** (Affiliate Video ONLY — `apps/sophia-ai-factory/`)
- **Source of Truth / Nguồn đối chiếu:** `apps/sophia-ai-factory/wrangler.toml`, `.github/workflows/deploy.yml`, `apps/sophia-ai-factory/scripts/apply-migrations.sh`, `apps/sophia-ai-factory/migrations/0108-opennext-tag-cache.sql`, `docs/admin-ops/activation-checklist.md`

> **SECURITY RULE / QUY TẮC BẢO MẬT:** Tài liệu này chỉ liệt kê **tên secret**, tuyệt đối **KHÔNG** chứa giá trị bí mật (API key, token, webhook secret). Luôn truyền giá trị qua stdin (`wrangler secret put`) hoặc GitHub Secrets UI.

---

## 1. Why Isolate Sophia onto a Dedicated `$5/mo` Cloudflare Account? / Tại sao cần tách riêng tài khoản Cloudflare `$5/tháng` cho Sophia?

### English
- **Zero Cross-Project Blast Radius:** Hosting Sophia AI Factory on the same Cloudflare account as staging/experimental Workers (e.g., `apex-os-staging`) couples Sophia's production uptime, Workers Paid billing hold, and Analytics Engine entitlement to unrelated experiments.
- **Predictable Fixed Cost (`$5/mo` Workers Paid base):** Isolating Sophia onto its own dedicated Cloudflare Workers Paid account guarantees that a billing lock, quota spike, or misconfigured Worker in another project can **never** take down Sophia production (`HTTP 500 1101 / 503 1102` or `[code: 10089]`).
- **Plan-B Trigger:** If Cloudflare Support Case `#02474084` is not resolved by `2026-12-10`, execute Sections 2–4 below to bootstrap Sophia cleanly on a dedicated account before `2026-12-11` distribution.

### Tiếng Việt
- **Triệt tiêu rủi ro lây lan giữa các dự án (Zero Blast Radius):** Khi Sophia dùng chung tài khoản Cloudflare với các Worker thử nghiệm/staging (ví dụ `apex-os-staging`), mọi sự cố thanh toán, vượt hạn mức hoặc khóa tài khoản ở dự án khác sẽ đánh sập luôn Sophia production (`HTTP 500 1101 / 503 1102` hoặc `[code: 10089]`).
- **Chi phí cố định rõ ràng (`$5/tháng` gói Workers Paid):** Tách riêng 1 tài khoản Cloudflare dành riêng cho Sophia AI Factory giúp billing, quota D1/R2/KV và Analytics Engine hoàn toàn độc lập.
- **Điều kiện kích hoạt Plan B:** Nếu Cloudflare Support Case `#02474084` chưa xong sau ngày `2026-12-10`, thực hiện Mục 2–4 bên dưới để chuyển Sophia sang tài khoản riêng trước đợt phân phối `2026-12-11`.

---

## 2. Exact Resource Provisioning Checklist / Danh sách khởi tạo hạ tầng chính xác

> Run all commands from `apps/sophia-ai-factory/`. Keep any temporary SQL export files **outside** the git repo (e.g., `/tmp/`).
> Chạy toàn bộ lệnh từ `apps/sophia-ai-factory/`. Lưu file SQL export tạm ở ngoài repo git (ví dụ `/tmp/`).

### 2.1 Upgrade Plan & Enable Workers Analytics Engine (Dashboard — Required FIRST / Bắt buộc làm TRƯỚC)
1. Open Cloudflare Dashboard (`https://dash.cloudflare.com`) on the **new dedicated account** (tài khoản Cloudflare mới dành riêng cho Sophia).
2. Subscribe to **Workers Paid (`$5/mo`)**.
3. Enable **R2 Object Storage** (required before creating R2 buckets / bắt buộc bật trước khi tạo R2).
4. Enable **Workers Analytics Engine** (`Workers & Pages → Analytics Engine → Enable`) so the `[[analytics_engine_datasets]]` binding (`WAE` → dataset `sophia_slo_metrics` in `wrangler.toml`) never fails with `[code: 10089]`.
5. Note your new `*.workers.dev` subdomain (e.g. `sophia-ai-factory.<NEW_SUBDOMAIN>.workers.dev`).

### 2.2 Provision & Bootstrap 2 D1 Databases (`sophia-raas-db`, `sophia-tag-cache`)

> **CRITICAL — Why Export/Import First:** `scripts/apply-migrations.sh` enforces fail-closed preflight checks for production reconciliation migration `0474_reconcile_sop_marketplace_schema.sql` (which requires `0126`, `0212..0216` in `d1_migrations` and existing base tables). Running `apply-migrations.sh` directly against a blank database will abort on `preflight_reconcile_0474`. Always bootstrap `sophia-raas-db` by exporting schema + `d1_migrations` ledger from the existing account (or a verified D1 backup in `sophia-backups`) into the new database, then use `apply-migrations.sh` for all future delta migrations.
>
> **QUAN TRỌNG:** `scripts/apply-migrations.sh` kiểm tra fail-closed lịch sử `d1_migrations` (bao gồm `0474`). Luôn export DB từ tài khoản cũ (hoặc bản backup D1 đã xác thực trong `sophia-backups`) để nạp schema + ledger vào `sophia-raas-db` mới trước khi chạy `apply-migrations.sh`.

```bash
cd apps/sophia-ai-factory

# Step 0 (while logged into OLD account): export full schema + d1_migrations ledger + data
npx wrangler d1 export sophia-raas-db --remote --output=/tmp/sophia-raas-export.sql

# Switch wrangler auth to the NEW dedicated Cloudflare account
npx wrangler logout && npx wrangler login
npx wrangler whoami   # verify NEW Account ID

# 1. Create primary application database (binding: DB)
npx wrangler d1 create sophia-raas-db

# 2. Create dedicated OpenNext tag-cache database (binding: NEXT_TAG_CACHE_D1)
#    Must remain a separate D1 database — wrangler rejects duplicate database_id bindings.
npx wrangler d1 create sophia-tag-cache
```

Record both returned `database_id` UUIDs and update `apps/sophia-ai-factory/wrangler.toml`:
- `[[d1_databases]]` (`binding = "DB"`, `database_name = "sophia-raas-db"`) — also update `[env.health.d1_databases]` and `[env.ultracode.d1_databases]`
- `[[d1_databases]]` (`binding = "NEXT_TAG_CACHE_D1"`, `database_name = "sophia-tag-cache"`)

**Import `sophia-raas-db` & initialize `sophia-tag-cache` / Nạp schema vào 2 D1:**

```bash
cd apps/sophia-ai-factory

# A. Restore full schema + d1_migrations ledger into new sophia-raas-db
npx wrangler d1 execute sophia-raas-db --remote --yes --file=/tmp/sophia-raas-export.sql
rm -f /tmp/sophia-raas-export.sql   # scrub local export immediately after import

# B. Verify any pending delta migrations apply cleanly (no-op if already at HEAD)
TARGET_ENV=production DB_NAME=sophia-raas-db bash scripts/apply-migrations.sh

# C. Apply OpenNext tag-cache table to sophia-tag-cache (direct execute per wrangler.toml)
npx wrangler d1 execute sophia-tag-cache --remote --yes \
  --file=migrations/0108-opennext-tag-cache.sql

# D. Verify tag-cache table exists
npx wrangler d1 execute sophia-tag-cache --remote --yes \
  --command "SELECT name FROM sqlite_master WHERE type='table' AND name='revalidations';"
```

### 2.3 Provision 4 R2 Buckets / Tạo 4 R2 Bucket

```bash
cd apps/sophia-ai-factory

# 1. OpenNext incremental cache (binding: NEXT_INC_CACHE_R2_BUCKET)
npx wrangler r2 bucket create sophia-ai-factory-opennext-cache

# 2. Generated video assets (binding: VIDEO_BUCKET)
npx wrangler r2 bucket create sophia-videos

# 3. D1 backup dumps (binding: BACKUPS_BUCKET)
npx wrangler r2 bucket create sophia-backups

# 4. Private approved distribution MP4 assets — NEVER public (binding: MEDIA_BUCKET)
npx wrangler r2 bucket create sophia-private-media
```

**Post-create R2 lifecycle check (Dashboard):**
- Cloudflare Dashboard → `R2 → sophia-backups → Settings → Object lifecycle rules`: add a **30-day expiration rule** (tự động xoay vòng bản sao lưu `/api/cron/d1-backup` sau 30 ngày).
- Confirm `sophia-private-media` has **Public Access = Disabled**.

### 2.4 Provision 2 KV Namespaces (`EXPERIMENT_KV`, `KV_KV` + Preview IDs) / Tạo 2 KV Namespace

```bash
cd apps/sophia-ai-factory

# 1. Feature flag + A/B variant cache (binding: EXPERIMENT_KV)
npx wrangler kv namespace create EXPERIMENT_KV
npx wrangler kv namespace create EXPERIMENT_KV --preview

# 2. General KV store (binding: KV_KV)
npx wrangler kv namespace create KV_KV
npx wrangler kv namespace create KV_KV --preview
```

Update `apps/sophia-ai-factory/wrangler.toml`:
- `[[kv_namespaces]]` (`binding = "EXPERIMENT_KV"`): paste new `id` and `preview_id` (also update `[env.health.kv_namespaces]`).
- `[[kv_namespaces]]` (`binding = "KV_KV"`): paste new `id` and `preview_id`.

### 2.5 Update Worker Subdomain `[vars]` in `wrangler.toml` (If Subdomain Changed / Nếu đổi subdomain)
If the new account's `workers.dev` URL is `https://sophia-ai-factory.<NEW_SUBDOMAIN>.workers.dev`, update these 5 keys in `apps/sophia-ai-factory/wrangler.toml` (`[vars]`) and commit/merge to `main` before deploying:
- `HOSTNAME`
- `WORKER_TECHNICAL_URL`
- `ALLOWED_HOSTS`
- `BETTER_AUTH_URL`
- `APP_URL`

### 2.6 Billing Budget & Usage-Based Alerts (Dashboard — Mandatory Cost Guard / Cảnh báo ngân sách bắt buộc)
In Cloudflare Dashboard (`Manage Account → Notifications → Add`):
1. **Billing Budget Alert (`$15/mo`):** Set monthly spend notification threshold to **`$15 USD`** (3× the `$5/mo` base plan / gấp 3 lần gói cơ bản) routed to founder email.
2. **Per-Product Usage-Based Billing Alerts:** Enable notifications for each metered product (bật cảnh báo riêng theo từng dịch vụ):
   - **Workers** (requests & CPU-ms)
   - **D1** (rows read / rows written / storage)
   - **R2** (Class A/B operations & storage)
   - **Durable Objects** (requests & duration — guards against accidental DO runaway)

---

## 3. GitHub Actions Credentials & Production Secret-Name Checklist / Danh sách Secret (Names ONLY)

> **CRITICAL ORDERING / THỨ TỰ BẮT BUỘC:**
> 1. Update **GitHub Actions secrets & variables** (Section 3.1) FIRST.
> 2. Run the **initial bootstrap deploy** (Section 4 Step 1 with `-f skip_migrations=true`) so the `sophia-ai-factory` Worker script exists on the new Cloudflare account.
> 3. Push **Worker secrets** via `npx wrangler secret put <NAME> --name sophia-ai-factory` (Sections 3.2–3.3). Running `wrangler secret put` *before* the Worker script exists fails with Cloudflare error `10007 (script_not_found)`.

### 3.1 GitHub Actions Secrets & Repository Variables (Set BEFORE First Deploy)

In GitHub Repository (`Settings → Secrets and variables → Actions`):

1. **Secrets (update both for the new isolated Cloudflare account):**
   - `CLOUDFLARE_API_TOKEN` — Scoped API token on the **new** account with permissions: `Account: Cloudflare Workers Scripts:Edit`, `Account: D1:Edit`, `Account: Workers R2 Storage:Edit`, `Account: Workers KV Storage:Edit`, `Account: Workers Analytics Engine:Edit`.
   - `CLOUDFLARE_ACCOUNT_ID` — Account ID of the **new** dedicated Cloudflare account.
2. **Variables (update if `*.workers.dev` subdomain changed):**
   - `DEPLOY_VERIFY_URL` — Set to `https://sophia-ai-factory.<NEW_SUBDOMAIN>.workers.dev` (read by `.github/workflows/deploy.yml` Stage 2a & Stage 4).

### 3.2 Required Core Worker Secrets (Push AFTER Initial Bootstrap Deploy Creates the Worker)

> Set each via `printf '%s' "$VAL" | npx wrangler secret put <NAME> --name sophia-ai-factory` (or use the 1-shot crypto generator + interactive commands in `docs/admin-ops/activation-checklist.md`).

| Secret Name | Format / Source | Purpose (EN / VI) |
|---|---|---|
| `BETTER_AUTH_SECRET` | 64 hex chars (`openssl rand -hex 32`) | Better Auth session signing key / Khóa ký phiên đăng nhập Better Auth |
| `BYOK_MASTER_KEY` | **Base64 32 bytes** (`openssl rand -base64 32`) | AES-256-GCM KEK for customer BYOK API keys / Khóa mã hóa chính cho BYOK keys |
| `CREDENTIALS_MASTER_KEY` | **64 hex chars** (`openssl rand -hex 32`) | AES-256-GCM master key for stored credentials / Khóa chính mã hóa credential |
| `OAUTH_TOKEN_ENC_KEY` | **64 hex chars** (`openssl rand -hex 32`) | AES-256-GCM key for encrypted OAuth tokens / Khóa mã hóa OAuth token |
| `API_ENCRYPTION_KEY` | **64 hex chars** (`openssl rand -hex 32`) | Symmetric AES-GCM key for provider credentials / Khóa mã hóa credential đã lưu |
| `VIDEO_DOWNLOAD_SIGNING_SECRET` | 64 hex chars (`openssl rand -hex 32`) | HMAC signing for `/api/videos/[id]/download` & `/api/publishing/media` / Khóa ký link tải video |
| `SUBID_HMAC_SECRET` | 64 hex chars (`openssl rand -hex 32`) | HMAC signing for `/api/r/[code]` affiliate attribution / Khóa ký subID tiếp thị liên kết |
| `OAUTH_STATE_SECRET` | 64 hex chars (`openssl rand -hex 32`) | OAuth state/PKCE CSRF verification / Khóa ký state OAuth chống CSRF |
| `CRON_SECRET` | 64 hex chars (`openssl rand -hex 32`) | Auth token for scheduled Worker cron endpoints (`/api/cron/*`) / Token xác thực cron nội bộ |
| `NEXT_PUBLIC_APP_URL` | `https://sophia-ai-factory.minhlong-rice.workers.dev` | Canonical runtime origin for shortlinks, emails & callbacks / URL chuẩn cho link, email & callback |
| `INNGEST_EVENT_KEY` | Inngest Dashboard | Inngest event dispatch key for async video/workflow jobs / Khóa gửi event Inngest cho video workflow |
| `INNGEST_SIGNING_KEY` | Inngest Dashboard | Inngest webhook request signing key / Khóa xác thực chữ ký Inngest |
| `TELEGRAM_BOT_TOKEN` | `@BotFather` | `@Sophia_Bbot` BotFather token (Protected Flow #2) / Token bot `@Sophia_Bbot` |
| `TELEGRAM_WEBHOOK_SECRET` | 64 hex chars (`openssl rand -hex 32`) | Fail-closed Telegram webhook (`401` on unsigned POST) / Secret xác thực webhook Telegram |
| `NOWPAYMENTS_API_KEY` | NOWPayments Dashboard | NOWPayments live API key (Protected Flow #3) / API key NOWPayments |
| `NOWPAYMENTS_IPN_SECRET` | NOWPayments Dashboard | NOWPayments IPN HMAC-SHA512 verification secret / Secret xác thực IPN NOWPayments |
| `NEXT_PUBLIC_SENTRY_DSN` | Sentry Project Settings | Sentry error reporting DSN / DSN gửi lỗi về Sentry |
| `INTROSPECT_TOKEN` | 64 hex chars (`openssl rand -hex 32`) | Required for `/api/version` full `commitSha` introspection used by Step 4 live smoke scripts (`SOPHIA_VERSION_INTROSPECT_TOKEN`) / Token xác thực `/api/version` cho live smoke |

> **Auto-injected by CI (`deploy.yml` Stage 3b — do NOT set manually):** `COMMIT_SHA`, `DEPLOYED_AT`, `DEPLOY_BRANCH`.

### 3.3 Optional Worker Secrets (Feature-Gated / Non-Blocking)

| Secret Name | When Needed / Khi nào cần |
|---|---|
| `GOOGLE_CLIENT_ID`, `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REDIRECT_URI`, `YOUTUBE_WEBHOOK_VERIFY_TOKEN`, `YOUTUBE_WEBHOOK_SECRET` | Direct YouTube Shorts OAuth publishing & webhook notifications / Đăng video YouTube Shorts qua OAuth |
| `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, `TIKTOK_REDIRECT_URI`, `TIKTOK_WEBHOOK_SECRET` | Direct TikTok short-form publishing / Đăng video TikTok qua OAuth |
| `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET`, `INSTAGRAM_REDIRECT_URI` | Direct Instagram Reels publishing / Đăng video Instagram Reels qua OAuth |
| `HEYGEN_API_KEY`, `HEYGEN_WEBHOOK_SECRET`, `OPENROUTER_API_KEY`, `ELEVENLABS_API_KEY`, `DID_API_KEY` | Optional platform/sponsor fallback AI keys (customers supply BYOK keys per No-Tech Doctrine) |
| `SENTRY_AUTH_TOKEN` | Optional source-map upload (No-Tech Doctrine: errors still capture without it) |
| `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` | Only when enabling VN domestic bank transfer (`FEATURE_PAYOS = "true"` in `wrangler.toml`) |
| `SHAREASALE_TOKEN`, `SHAREASALE_AFFILIATE_ID`, `AWIN_API_TOKEN`, `AWIN_PUBLISHER_ID`, `RAKUTEN_TOKEN` | Only if enabling platform-level Affiliate Scout cron |
| `HONEYCOMB_API_KEY` | Only if enabling OTel export to Honeycomb (`[vars]` already has 1% sampler) |
| `HEALTH_CHECK_SECRET` | Optional standalone health worker probe secret |
| `CREDENTIALS_MASTER_KEY_PREV`, `OAUTH_TOKEN_ENC_KEY_PREV` | Only during zero-downtime encryption key rotation / Chỉ dùng khi xoay khóa mã hóa |
| `NOWPAYMENTS_WALLET` | Optional ops-only reference (not read by Worker runtime code on `de87906b`) |

---

## 4. Post-Cutover Verification Commands / Lệnh kiểm chứng sau khi chuyển tài khoản

> Set `NEW_PROD_URL="https://sophia-ai-factory.<NEW_SUBDOMAIN>.workers.dev"` (or the canonical production URL).

### Step 1 — Initial Bootstrap Deploy via GitHub Actions (`deploy.yml` `workflow_dispatch`)

> **CRITICAL — First Deploy Only (`skip_migrations=true`):** On a brand-new Cloudflare account, the Worker does not yet exist at `${DEPLOY_VERIFY_URL}/api/version`, so Stage 2a (`curl /api/version`) would fail closed if `skip_migrations=false`. Because Section 2.2 already restored the full D1 schema and `d1_migrations` ledger, pass `-f skip_migrations=true` for this **first bootstrap deploy only** (Stage 2d Permanent Deployment Schema Guard still runs and verifies full schema parity). Every subsequent deploy uses `skip_migrations=false`.
>
> **QUAN TRỌNG (Lần deploy đầu tiên):** Truyền `-f skip_migrations=true` cho lần deploy khởi tạo duy nhất này vì D1 đã được nạp đủ ở Mục 2.2 và Worker mới chưa có `/api/version` để Stage 2a gọi trước khi deploy. Các lần deploy sau luôn dùng `skip_migrations=false`.

```bash
# 1a. First bootstrap deploy (creates the sophia-ai-factory Worker script on the new account)
gh workflow run deploy.yml --ref main -f dry_run=false -f force_verify=true -f skip_migrations=true

# Watch until Stage 1 → Stage 2/3 → Stage 4 all exit 0
gh run watch || gh run list --workflow=deploy.yml --limit 5
```

After Step 1a succeeds, push all Required Core Worker secrets listed in Section 3.2 (the Worker script now exists, so `wrangler secret put` succeeds cleanly).

### Step 2 — Verify Bit-for-Bit Live Edge SHA & Critical Routes / Kiểm tra SHA & Route

```bash
PROD_URL="$NEW_PROD_URL" bash apps/sophia-ai-factory/scripts/verify-production-deploy.sh

# Probe critical public & auth routes
for path in /api/health /login /vi/login /vi/setup /vi/pricing; do
  printf "%-15s → HTTP %s\n" "$path" "$(curl -s -o /dev/null -w '%{http_code}' "${NEW_PROD_URL}${path}")"
done
# Expected: /api/health → 200, /login → 307, /vi/login → 200, /vi/setup → 200, /vi/pricing → 200
```

### Step 3 — Set `TELEGRAM_WEBHOOK_SECRET`, Re-Bind `setWebhook` & Verify Fail-Closed `401` Probe

```bash
cd apps/sophia-ai-factory

# Generate a fresh 64-hex secret and store it on the new Worker (never commit or paste into chat)
SECRET_TOKEN="$(openssl rand -hex 32)"
printf '%s' "$SECRET_TOKEN" | npx wrangler secret put TELEGRAM_WEBHOOK_SECRET --name sophia-ai-factory

# Sync Telegram setWebhook to the new production URL using the exact same secret_token
curl -sS \
  --form-string "url=${NEW_PROD_URL}/api/webhooks/telegram" \
  --form-string "secret_token=$SECRET_TOKEN" \
  "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook"

unset SECRET_TOKEN

# Unsigned POST MUST return HTTP 401 (never 500 or 200)
curl -s -o /dev/null -w "%{http_code}\n" -X POST \
  "${NEW_PROD_URL}/api/webhooks/telegram" \
  -H "Content-Type: application/json" -d '{}'
# Expected: 401
```

Send `/help` to `@Sophia_Bbot` in Telegram and confirm the command menu reply (gửi `/help` cho `@Sophia_Bbot` và xác nhận bot trả lời danh sách lệnh).

### Step 4 — 1-Time Paid Live Smoke (Dedicated Non-Customer Test Tenant / Test thanh toán & video thực tế 1 lần)

Execute both proofs from `apps/sophia-ai-factory/` (exact commands also mirrored in `docs/admin-ops/activation-checklist.md`):

```bash
cd apps/sophia-ai-factory

# 4a. Paid NOWPayments USDT checkout & tier activation proof
SOPHIA_PAYMENT_LIVE_CONFIRM=run-test-payment \
SOPHIA_PAYMENT_ALLOW_PRODUCTION=1 \
SOPHIA_PAYMENT_LIVE_BASE_URL="$NEW_PROD_URL" \
SOPHIA_PAYMENT_LIVE_EMAIL='<TEST_TENANT_EMAIL>' \
SOPHIA_PAYMENT_LIVE_PASSWORD='<TEST_TENANT_PASSWORD>' \
SOPHIA_PAYMENT_LIVE_TIER=BASIC \
SOPHIA_PAYMENT_LIVE_PERIOD=monthly \
SOPHIA_PAYMENT_LIVE_AMOUNT_CONFIRMED_USD=199 \
SOPHIA_VERSION_INTROSPECT_TOKEN='<INTROSPECT_TOKEN>' \
SOPHIA_PAYMENT_LIVE_EVIDENCE_PATH=../../plans/reports/live-payment-proof.json \
npm run verify:saas-payment:live

# 4b. Live BYOK Video #1 render & publish proof
SOPHIA_LIVE_CONFIRM=run-real-provider-flow \
SOPHIA_LIVE_TEST_TENANT=1 \
SOPHIA_LIVE_ALLOW_PRODUCTION=1 \
SOPHIA_LIVE_BASE_URL="$NEW_PROD_URL" \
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

### Cutover Sign-Off Checklist / Xác nhận hoàn tất chuyển đổi
- [x] New Cloudflare account (`minhlong-rice`) on Workers Paid (`$5/mo`) with R2 + Workers Analytics Engine enabled
- [x] 2 D1 (`sophia-raas-db` + `sophia-tag-cache`), 4 R2, 2 KV provisioned & IDs updated in `wrangler.toml`
- [ ] `$15/mo` budget alert + per-product Usage-Based Billing alerts (Workers, D1, R2, Durable Objects) enabled
- [x] GitHub Actions secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`) & variable (`DEPLOY_VERIFY_URL`) updated
- [x] `deploy.yml` run `48722783755` green on `de87906b` (`8,258.83 KiB` gzip, D1 migrations applied, `/api/health` `200`, `/api/videos/probe-id/hls` `401`)
- [ ] All Required Core Worker secrets in Section 3.2 (including `BETTER_AUTH_SECRET`, `BYOK_MASTER_KEY`, `CREDENTIALS_MASTER_KEY`, `OAUTH_TOKEN_ENC_KEY`, `API_ENCRYPTION_KEY`, `VIDEO_DOWNLOAD_SIGNING_SECRET`, `SUBID_HMAC_SECRET`, `OAUTH_STATE_SECRET`, `CRON_SECRET`, `NEXT_PUBLIC_APP_URL`, `INNGEST_*`, `TELEGRAM_*`, `NOWPAYMENTS_*`, `NEXT_PUBLIC_SENTRY_DSN`, `INTROSPECT_TOKEN`) set
- [ ] `verify-production-deploy.sh` SHA parity pass + Telegram unsigned probe returns `401` (not `200` dormant or `500`) and `@Sophia_Bbot` replies to `/help`
- [ ] Both 1-time paid live smokes (`verify:saas-payment:live`, `verify:user-video-flow:live`) pass with saved evidence
