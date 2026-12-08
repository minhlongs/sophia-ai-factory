# Incident Response Runbook — Sophia AI Factory

**Baseline:** 2028 Affiliate-Video-Only Foundation (Phase 1 Hardening)
**Last Updated:** 2026-12-08
**Canonical Production URL:** `https://sophia-ai-factory.agencyos-openclaw.workers.dev`
**Product Scope:** Affiliate Video ONLY — BYOK AI Video generation -> Short-Form distribution (YouTube Shorts, TikTok, Instagram Reels) + `@Sophia_Bbot` -> Affiliate Attribution/Payouts -> NOWPayments (primary) / PayOS (Vietnam backup).

This runbook outlines procedures for diagnosing, containing, and resolving production incidents on the Sophia AI Factory platform while preserving the three Protected Flows (Setup Wizard BYOK onboarding, `@Sophia_Bbot` Telegram Bot, and NOWPayments/PayOS IPN tier activation).

---

## 1. Severity Levels

| Level | Description | SLA (Response / Resolution) | Actions |
|---|---|---|---|
| **P0 — Critical** | Platform offline (HTTP `500`/`503`, CF Worker `1102`), Cloudflare account billing hold (`[code: 10042]` / `[code: 10089]`), NOWPayments/PayOS IPN broken, or active cross-tenant data exposure. | 15 min / 1 hour | Convene emergency response channel. Freeze deploys if CF billing hold active; otherwise rollback or hotfix. |
| **P1 — High** | Core Affiliate Video flows failing for multiple tenants (BYOK Setup Wizard, short-form video generation/rendering, `@Sophia_Bbot` fail-closed `500`, affiliate attribution). | 30 min / 4 hours | Assign triage lead. Inspect `wrangler tail` and `user_alerts`. Post status updates. |
| **P2 — Medium** | Intermittent provider circuit-breaker trips, Inngest job delays, billing anomaly alerts, or single-tenant failures. | 2 hours / 24 hours | File tracking issue. Schedule fix for next patch release. |
| **P3 — Low** | Non-blocking UI anomalies or documentation drift. | 24 hours / Next release | Address in standard sprint cycles. |

---

## 2. Immediate Diagnostic Checks (First Responder)

Run these checks within the first 60 seconds of a suspected incident:

```bash
# 1. Check edge HTTP status (canonical production URL)
curl -sI https://sophia-ai-factory.agencyos-openclaw.workers.dev | head -5

# 2. Check system health endpoint (must return HTTP 200)
curl -s https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/health | jq .

# 3. Verify deployed edge SHA matches commit SHA bit-for-bit
curl -s "https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/version?t=$(date +%s)" | jq .shortSha

# 4. Verify localized login flow (/login -> 307, /vi/login -> 200)
curl -s -o /dev/null -w "/login=%{http_code}\n" https://sophia-ai-factory.agencyos-openclaw.workers.dev/login
curl -s -o /dev/null -w "/vi/login=%{http_code}\n" https://sophia-ai-factory.agencyos-openclaw.workers.dev/vi/login

# 5. Stream live Worker logs (read-only)
cd apps/sophia-ai-factory && npx wrangler tail --name sophia-ai-factory
```

---

## 3. Cloudflare Account Billing Hold & Edge `503 (1102)` Triage

### Symptoms
- Cloudflare API or GitHub Actions `.github/workflows/deploy.yml` fails with **`[code: 10042]`** or **`[code: 10089]`** (account billing/payment hold, restricted Workers/D1/R2 mutations).
- Production edge (`https://sophia-ai-factory.agencyos-openclaw.workers.dev`) returns **HTTP `503`** with Cloudflare Workers error **`1102`** (Worker exceeded CPU/resource limit or account-level execution restriction).

### Immediate Containment (HOLD Doctrine)
1. **DO NOT mutate Cloudflare resources** while a billing hold or active Cloudflare Support case is open:
   - Do **not** run `wrangler deploy`, `npm run deploy:full`, or `wrangler secret put`.
   - Hold merges to `main` so `.github/workflows/deploy.yml` does not trigger failing production deploys; keep ready PRs **OPEN & CI-green** (Gate 1, Gate 2, Gate 4 passing).
2. **Verify blast radius (read-only):**
   ```bash
   curl -sI https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/health
   curl -s https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/version | jq .
   ```
   - If `/api/health` returns `200`, live edge traffic is still served while deploys are paused.
   - If edge returns `503` (error `1102`), classify as **P0** immediately.
3. **Check Cloudflare Support Case & Billing Portal:** Confirm invoice/payment method status and active support ticket updates.
4. **Execute Plan-B Account Isolation (if hold persists or edge is `503 (1102)`):**
   - Follow the Plan-B cutover procedure in `docs/admin-ops/cloudflare-account-isolation-runbook.md` (clean Cloudflare account provisioning, D1/R2/KV/secret migration, and DNS/Worker verification).
5. **Post-clearance verification:** Once Cloudflare lifts the hold, merge queued PRs, observe `.github/workflows/deploy.yml`, and verify `/api/version` `shortSha` matches `git rev-parse HEAD | cut -c1-8` bit-for-bit.

---

## 4. Telegram Webhook Fail-Closed `500` (`TELEGRAM_WEBHOOK_SECRET` Unset)

### Root Cause & Verified Code Path
`apps/sophia-ai-factory/src/app/api/webhooks/telegram/route.ts:45-54` enforces fail-closed webhook authentication whenever `TELEGRAM_BOT_TOKEN` is configured:
- If `TELEGRAM_WEBHOOK_SECRET` is unset, `POST /api/webhooks/telegram` logs `[telegram-webhook] TELEGRAM_WEBHOOK_SECRET not configured` and returns **HTTP `500`** (`{"error":"Webhook secret not configured"}`).
- If `X-Telegram-Bot-Api-Secret-Token` is missing or fails `timingSafeEqual`, it returns **HTTP `401`** (`{"error":"Unauthorized"}`).

This protects `@Sophia_Bbot` (`/campaign`, `/status`, `/results` and inline campaign approval callbacks) from forged webhook deliveries.

### Triage & Recovery
1. **Confirm symptom in Worker logs:**
   ```bash
   cd apps/sophia-ai-factory
   npx wrangler tail --name sophia-ai-factory | grep "telegram-webhook"
   ```
2. **Verify secret presence (names only — never echo values):**
   ```bash
   cd apps/sophia-ai-factory
   npx wrangler secret list --name sophia-ai-factory | grep TELEGRAM
   ```
   Both `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET` must be present.
3. **Restore fail-closed secret parity (only when Cloudflare account is not on billing hold):**
   - Generate a 32-byte hex secret and set it via `npx wrangler secret put TELEGRAM_WEBHOOK_SECRET --name sophia-ai-factory`.
   - Re-register the Telegram webhook with the identical `secret_token` targeting `https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/webhooks/telegram`.
4. **Verify Protected Flow recovery:**
   - Send `/status` to `@Sophia_Bbot` and confirm HTTP `200` delivery in logs and valid bot reply.
   - Verify unauthenticated `POST /api/webhooks/telegram` still returns `401` (never `200`).

---

## 5. Reversion / Rollback Steps

Canonical deployments run through GitHub Actions (`.github/workflows/deploy.yml`) on push to `main`. Direct local deploy (`npm run deploy:full`) is blocked without `EMERGENCY_CF_DIRECT=1`.

If a newly deployed commit causes a production regression (and Cloudflare is not under billing hold):

```bash
# Option A (Fastest — Cloudflare Workers instant rollback)
cd apps/sophia-ai-factory
npx wrangler rollback --name sophia-ai-factory --message "Incident rollback" --yes

# Option B (Canonical git-tracked revert via CI/CD)
git revert <bad-commit-sha>
git push origin main
gh run watch || gh run list --workflow=deploy.yml

# Verify rollback via /api/version bit-for-bit SHA match
curl -s "https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/version?t=$(date +%s)" | jq .shortSha
```

---

## 6. D1 Database Restore Procedure

In the event of D1 database (`sophia-raas-db`) corruption or accidental deletion, restore from snapshots stored in Cloudflare R2 (`BACKUPS_BUCKET` / `sophia-backups`, written by `apps/sophia-ai-factory/src/app/api/cron/d1-backup/route.ts`):

1. **Snapshot current state first** (forensic safety):
   ```bash
   cd apps/sophia-ai-factory
   npx wrangler d1 export sophia-raas-db --remote --output /tmp/pre-restore-backup.sql
   ```
2. **Download target backup** from R2 (`d1-YYYY-MM-DD.sql`).
3. **Execute SQL recovery** against production D1:
   ```bash
   cd apps/sophia-ai-factory
   npx wrangler d1 execute sophia-raas-db --file=/tmp/sophia-d1-target.sql --remote
   ```
4. **Verify health and row integrity** via `/api/health` and core table counts.

---

## 7. Deploy Guard Incidents

Deploy Guard enforces separation-of-duties approval for controlled deployments (`docs/admin-ops/deploy-guard-sop.md`).

| Type | Description | Severity | SLA |
|------|-------------|----------|-----|
| **Blocked Deploy** | `apps/sophia-ai-factory/scripts/deploy-with-sha.sh` fails due to insufficient attestations | P2 | 4 hours |
| **Rejected Approval** | Admin rejects a pending deployment | P2 | Next business day |
| **Emergency Override** | Operator bypasses guard with emergency reason (`EMERGENCY_CF_DIRECT=1`) | P1 | 1 hour audit review |
| **Quorum Not Reached** | Approval pending with insufficient signatures | P3 | Next maintenance window |

### Diagnostic Commands

```bash
# Pending approvals
curl -s https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/admin/deploy-guard/pending \
  -H "Authorization: Bearer $INTROSPECT_TOKEN" | jq .

# Approval history (last 24h)
curl -s https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/admin/deploy-guard/history \
  -H "Authorization: Bearer $INTROSPECT_TOKEN" | jq .

# Query D1 directly
cd apps/sophia-ai-factory
npx wrangler d1 execute sophia-raas-db --remote --command \
  "SELECT id, commit_sha, status, attestation_count, required_attestations, created_at FROM deploy_guard_approvals WHERE status = 'pending' ORDER BY created_at DESC LIMIT 10;"
```

### Resolution
- **Missing attestations:** Operators attest via `https://sophia-ai-factory.agencyos-openclaw.workers.dev/dashboard/admin/deploy-guard` until quorum is reached.
- **Break-glass emergency override:** Use `EMERGENCY_CF_DIRECT=1 ./scripts/deploy-with-sha.sh --override "P0 incident reason"` (only during CI outage and outside CF billing holds). Audit override in `admin_audit_log` within 24 hours.
- **Quarterly access review:** Follow `docs/admin-ops/quarterly-access-review.md`.

---

## 8. Platform Alert Triage (`src/forest/alerts/`)

Automated platform alerts write to `user_alerts` via `createRealtimeAlert` and use KV-backed deduplication (`apps/sophia-ai-factory/src/forest/alerts/alert-throttle.ts:38`):

| Alert Module | Trigger | Recipient | Triage Action |
|---|---|---|---|
| `apps/sophia-ai-factory/src/forest/alerts/billing-anomaly-alert.ts:20` | Workspace 24h spend exceeds `3x` 7-day baseline | Workspace owner (`userId`) | Inspect `production_graph_runs` for runaway video jobs; notify tenant. |
| `apps/sophia-ai-factory/src/forest/alerts/mission-abandon-alert.ts:21` | `mission.abandoned` spike above baseline | `SYNTHETIC_USER_ID` (platform SLO) | Check BYOK provider latency, Inngest queue health, and render pipeline errors. |
| `apps/sophia-ai-factory/src/forest/alerts/circuit-breaker-alert.ts:20` | External provider circuit transitions to `OPEN` / `HALF_OPEN` | `SYNTHETIC_USER_ID` (platform-level) | Check upstream provider status (OpenRouter, ElevenLabs, D-ID, HeyGen, NOWPayments) and `circuit_breaker_state` in D1. |

---

## 9. Security Incident Mitigation

### Cross-Tenant Data Access
1. **Revoke Active Sessions:** Terminate active Better Auth sessions for the affected organization.
2. **Lock Tenant Accounts:** Disable logins to the compromised organization via the Admin dashboard.
3. **Audit Log Forensics:** Query `audit_logs` and `admin_audit_log` in D1 for unauthorized org access patterns.

### BYOK Master Key Exposure
If `BYOK_MASTER_KEY` is suspected of exposure:
1. **Rotate Master Key** (when Cloudflare account is active):
   ```bash
   cd apps/sophia-ai-factory
   npx wrangler secret put BYOK_MASTER_KEY --name sophia-ai-factory
   ```
2. **Verify preflight & re-encryption:** Run `npm run byok:preflight:prod` and re-encrypt stored credentials.
3. **Customer Notification:** Notify affected CEOs to rotate and re-save their BYOK keys (OpenRouter, ElevenLabs, D-ID, HeyGen) in the Setup Wizard.

---

## Related Documentation
- `docs/disaster-recovery.md` — RPO/RTO targets, backup & restore procedures
- `docs/apm-runbook.md` — OpenTelemetry, SLOs, and observability runbook
- `docs/admin-ops/cloudflare-account-isolation-runbook.md` — Plan-B Cloudflare account isolation & cutover runbook
- `docs/admin-ops/deploy-guard-sop.md` — Deploy Guard operational SOP
- `docs/admin-ops/quarterly-access-review.md` — Quarterly admin access review
