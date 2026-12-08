# Disaster Recovery Plan — Sophia AI Factory

**Status:** Active — 2028 Affiliate-Video-Only Baseline (Phase 1 Hardening)
**Last Updated:** 2026-12-08
**Canonical Production URL:** `https://sophia-ai-factory.agencyos-openclaw.workers.dev`
**Product Scope:** Affiliate Video ONLY (BYOK AI Video -> Short-Form YT Shorts/TikTok/IG Reels + `@Sophia_Bbot` -> Affiliate Attribution/Payouts -> NOWPayments/PayOS).

---

## Recovery Objectives

| Metric | Target | Justification |
|--------|--------|---------------|
| **RPO (Recovery Point Objective)** | 24 hours | D1 daily backup route (`apps/sophia-ai-factory/src/app/api/cron/d1-backup/route.ts`) writes SQL dumps to R2 `sophia-backups` (`BACKUPS_BUCKET`) with 30-day lifecycle retention |
| **RTO (Recovery Time Objective)** | 4 hours | Canonical GitHub Actions CI/CD redeploy (`.github/workflows/deploy.yml`) + D1 restore from R2 backup |
| **Uptime SLA** | 99.9% | Cloudflare Workers global edge distribution |

---

## Architecture Overview

- **Compute:** Cloudflare Workers (OpenNext build `.open-next/worker.js`, serverless global edge)
- **Database:** Cloudflare D1 (`sophia-raas-db`, binding `DB`, accessed synchronously via `createServerClient()` in `apps/sophia-ai-factory/src/seed/db/client.ts`)
- **Storage:** Cloudflare R2 (`sophia-ai-factory-opennext-cache` for ISR cache; `sophia-backups` / `BACKUPS_BUCKET` for D1 SQL backups)
- **Edge Endpoint:** `https://sophia-ai-factory.agencyos-openclaw.workers.dev` (canonical Cloudflare Workers production URL)
- **Source & CI/CD:** GitHub (`minhlongs/sophia-ai-factory`) with branch protection and automated GitHub Actions deployment (`.github/workflows/deploy.yml`)
- **Protected Flows:** (1) BYOK Setup Wizard, (2) `@Sophia_Bbot` Telegram Bot (`apps/sophia-ai-factory/src/app/api/webhooks/telegram/route.ts`), (3) NOWPayments (primary) / PayOS (Vietnam backup) IPN tier activation. Polar.sh and PayPal are banned.

---

## Backup Strategy

### Database (D1)
- **Managed:** Cloudflare D1 Time Travel / managed daily backups.
- **Route-driven R2 Backup:** `apps/sophia-ai-factory/src/app/api/cron/d1-backup/route.ts` builds a D1 dump and uploads `d1-YYYY-MM-DD.sql` to R2 `sophia-backups` (30-day R2 lifecycle retention).
  - Authenticated by `CRON_SECRET`.
  - Per the No-Code / No-Tech doctrine (`apps/sophia-ai-factory/.claude/rules/sophia-no-tech-doctrine.md`), Sophia does **not** rely on operator-registered external cron SaaS (no Upstash QStash required); the route is triggered via Cloudflare Worker scheduled handlers or authenticated manual curl.
- **Manual Export:**
  ```bash
  cd apps/sophia-ai-factory
  npx wrangler d1 export sophia-raas-db --remote --output backup.sql
  ```

### Code & Deployment
- **Canonical Deploy:** Merge/push to `main` triggers `.github/workflows/deploy.yml` (Stage 1 Quality Gates -> Stage 2 D1 delta migrations -> Stage 3 OpenNext Cloudflare Worker deploy -> Stage 4 live `/api/version` bit-for-bit SHA verification & smoke check).
- **Break-Glass Local Deploy:** Blocked by default; permitted only during critical CI outages via `EMERGENCY_CF_DIRECT=1 npm run deploy:full` (never during a Cloudflare account billing hold).
- **Rollback:** `npx wrangler rollback --name sophia-ai-factory --yes` for immediate edge reversion, or `git revert <sha> && git push origin main` for canonical git-tracked recovery.

### Platform Secrets (No-Tech BYOK Separation)
- **Storage:** Cloudflare Workers encrypted secrets (`npx wrangler secret list --name sophia-ai-factory` lists names only).
- **Customer BYOK keys are NOT operator secrets:** OpenRouter, ElevenLabs, D-ID, HeyGen, and affiliate network credentials are entered by each customer in the Setup Wizard and encrypted at rest in D1 using `BYOK_MASTER_KEY`.
- **Platform-only Operator Secrets:** `BETTER_AUTH_SECRET`, `BYOK_MASTER_KEY`, `CRON_SECRET`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `NOWPAYMENTS_IPN_SECRET`, `PAYOS_CHECKSUM_KEY` (plus optional `SENTRY_DSN` / `HONEYCOMB_API_KEY`).
- **Rotation:** Rotate platform secrets every 90 days via `npx wrangler secret put <NAME> --name sophia-ai-factory` (only when account is not under Cloudflare billing hold).

### Monitoring & Logging
- **Structured Logs:** `apps/sophia-ai-factory/src/seed/utils/logger-utility.ts` (zero `console.log`/`warn`/`error` in production code) + real-time `npx wrangler tail --name sophia-ai-factory`.
- **Platform Alerts:** `apps/sophia-ai-factory/src/forest/alerts/` (`billing-anomaly-alert.ts`, `mission-abandon-alert.ts`, `circuit-breaker-alert.ts`, throttled via `alert-throttle.ts`).
- **Error Tracking & Tracing:** Sentry SDK (source maps optional) and OpenTelemetry (`apps/sophia-ai-factory/src/seed/telemetry/`).

---

## Recovery Procedures

### Scenario 1: Cloudflare Outage or Account Billing Hold (`[code: 10042]` / `[code: 10089]` / `503 (1102)`)

**Detection:**
- `wrangler` or `.github/workflows/deploy.yml` fails with `[code: 10042]` or `[code: 10089]`.
- Edge (`https://sophia-ai-factory.agencyos-openclaw.workers.dev`) returns HTTP `503` (Cloudflare Worker error `1102`) or elevated `5xx`.

**Recovery steps:**
1. Check Cloudflare global status: https://status.cloudflare.com.
2. Probe canonical production endpoints (read-only):
   ```bash
   curl -sI https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/health
   curl -s https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/version | jq .
   ```
3. **If Cloudflare account billing hold (`[code: 10042]` / `[code: 10089]`):**
   - **Freeze all Cloudflare mutations** (do not run `wrangler deploy`, `npm run deploy:full`, or `wrangler secret put`; keep PRs OPEN & CI-green without merging to `main`).
   - Escalate via Cloudflare Support case and resolve billing hold.
   - If edge serves `503 (1102)` or hold exceeds RTO, execute **Plan-B Account Isolation** per `docs/admin-ops/cloudflare-account-isolation-runbook.md` (provision clean Cloudflare account, restore D1 from latest R2 backup, bind R2/KV/secrets, deploy worker, and verify `/api/version` + Protected Flows).
4. **If global Cloudflare outage:** Monitor status page until recovery; verify `/api/health` returns `200` and `/vi/login` returns `200`.

**RTO:** 15-60 minutes (global CF outage) or 2-4 hours (Plan-B account isolation cutover).

---

### Scenario 2: D1 Data Corruption or Accidental Delete

**Detection:** Database query errors in `wrangler tail` / Sentry, or tenant reports missing campaign/video/affiliate data.

**Recovery steps:**
1. **Export current D1 state** before overwriting:
   ```bash
   cd apps/sophia-ai-factory
   npx wrangler d1 export sophia-raas-db --remote --output /tmp/pre-restore-backup.sql
   ```
2. **Fetch latest clean dump** (`d1-YYYY-MM-DD.sql`) from R2 `sophia-backups`.
3. **Restore into D1:**
   ```bash
   cd apps/sophia-ai-factory
   npx wrangler d1 execute sophia-raas-db --remote --file=/tmp/d1-YYYY-MM-DD.sql
   ```
4. **Verify row integrity:**
   ```bash
   npx wrangler d1 execute sophia-raas-db --remote --command "SELECT COUNT(*) as user_count FROM users"
   npx wrangler d1 execute sophia-raas-db --remote --command "SELECT COUNT(*) as org_count FROM organizations"
   npx wrangler d1 execute sophia-raas-db --remote --command "SELECT SUM(lifetime_debits) FROM org_balances"
   ```
5. **Verify `/api/health` (`200`)** and notify affected customers if any data loss window occurred.

**RTO:** 1-2 hours.

---

### Scenario 3: Bad Deployment on `main`

**Detection:** `.github/workflows/deploy.yml` smoke check fails, `/api/version` SHA mismatch, or elevated `5xx` post-deploy.

**Recovery steps:**
1. **Immediate edge rollback** (if Cloudflare account is active):
   ```bash
   cd apps/sophia-ai-factory
   npx wrangler rollback --name sophia-ai-factory --message "DR rollback" --yes
   ```
2. **Canonical git revert** so `main` stays clean:
   ```bash
   git log --oneline -5
   git revert <bad-commit-sha>
   git push origin main
   gh run watch || gh run list --workflow=deploy.yml
   ```
3. **Verify parity:**
   ```bash
   LOCAL_SHA=$(git rev-parse HEAD | cut -c1-8)
   LIVE_SHA=$(curl -s "https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/version?t=$(date +%s)" | jq -r .shortSha)
   echo "Local: $LOCAL_SHA Live: $LIVE_SHA"
   ```

**RTO:** 10-20 minutes.

---

### Scenario 4: Platform Secret Compromise or Missing `TELEGRAM_WEBHOOK_SECRET`

**Detection:** Unauthorized access detected, secret exposed, or `@Sophia_Bbot` webhook returning fail-closed `500` (`apps/sophia-ai-factory/src/app/api/webhooks/telegram/route.ts:45-54`).

**Recovery steps:**
1. **Identify affected secret** (`BETTER_AUTH_SECRET`, `BYOK_MASTER_KEY`, `TELEGRAM_WEBHOOK_SECRET`, `NOWPAYMENTS_IPN_SECRET`, `CRON_SECRET`).
2. **Generate and rotate secret** (outside CF billing hold):
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   cd apps/sophia-ai-factory
   npx wrangler secret put <SECRET_NAME> --name sophia-ai-factory
   ```
3. **Secret-specific follow-up:**
   - `BETTER_AUTH_SECRET`: Invalidates active sessions; users re-authenticate via `/vi/login` or `/en/login`.
   - `BYOK_MASTER_KEY`: Run `npm run byok:preflight:prod` and prompt customers to re-save BYOK keys in Setup Wizard if decryption key rotated without re-encryption.
   - `TELEGRAM_WEBHOOK_SECRET`: Re-register Telegram webhook with matching `secret_token` pointing to `https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/webhooks/telegram`; confirm `POST /api/webhooks/telegram` stops returning `500` and rejects invalid tokens with `401`.
   - `NOWPAYMENTS_IPN_SECRET`: Regenerate IPN secret in NOWPayments dashboard and update Worker secret; test IPN HMAC signature validation.

**RTO:** 15-30 minutes.

---

### Scenario 5: Multi-Region Failover

- **Current State:** Single-region D1 (`sophia-raas-db`) with 24h RPO via R2 `sophia-backups`.
- **Failover Fallback:** Provision replacement D1 database (or clean Cloudflare account per `docs/admin-ops/cloudflare-account-isolation-runbook.md`) and restore latest R2 dump.

---

## Quarterly DR Drill Checklist

**Schedule:** 1st Monday of each quarter (Jan, Apr, Jul, Oct)

- [x] **D1 Backup Export Test** (verified 2026-03-26)
- [x] **Local D1 Restore Test** (verified 2026-03-26)
- [ ] **GitHub Actions Rollback & `/api/version` SHA Parity Drill**
- [ ] **Platform Secret Rotation Audit** (secrets > 90 days, including `TELEGRAM_WEBHOOK_SECRET` fail-closed verification)
- [ ] **Alert & Telemetry Verification** (`billing-anomaly-alert`, `mission-abandon-alert`, `circuit-breaker-alert`, `/api/health`)
- [ ] **Plan-B Account Isolation Runbook Dry-Run** (`docs/admin-ops/cloudflare-account-isolation-runbook.md`)

---

## Related Documentation

- `docs/INCIDENT_RESPONSE.md` — Live incident triage & containment procedures
- `docs/apm-runbook.md` — OpenTelemetry, SLOs, and alert triage
- `docs/admin-ops/cloudflare-account-isolation-runbook.md` — Plan-B Cloudflare account isolation runbook
- `docs/cloud-infrastructure.md` — Infrastructure audit details
- `docs/system-architecture.md` — System architecture overview
- `docs/deployment-guide.md` — Canonical CI/CD deployment guide
