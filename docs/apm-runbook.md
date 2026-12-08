# APM & Observability Runbook — Sophia AI Factory

**Baseline:** 2028 Affiliate-Video-Only Foundation (Phase 1 Hardening)
**Last Updated:** 2026-12-08
**Canonical Production URL:** `https://sophia-ai-factory.agencyos-openclaw.workers.dev`
**Service Name:** `sophia-api`
**Product Scope:** Affiliate Video ONLY — BYOK AI Video generation -> Short-Form YT Shorts/TikTok/IG Reels + `@Sophia_Bbot` -> Affiliate Attribution/Payouts -> NOWPayments/PayOS.

---

## Overview

Sophia AI Factory combines Cloudflare Worker real-time logs (`wrangler tail`), structured logging (`apps/sophia-ai-factory/src/seed/utils/logger-utility.ts`), D1-backed platform alerts (`apps/sophia-ai-factory/src/forest/alerts/`), `/api/metrics`, and optional OpenTelemetry OTLP export (`apps/sophia-ai-factory/src/seed/telemetry/`) to Honeycomb.

Per the No-Code / No-Tech doctrine (`apps/sophia-ai-factory/.claude/rules/sophia-no-tech-doctrine.md`), third-party APM tokens (`HONEYCOMB_API_KEY`, `SENTRY_AUTH_TOKEN`) are **optional** platform enhancements — core observability (`wrangler tail`, `/api/health`, `/api/version`, `/api/metrics`, and `user_alerts`) functions out of the box with zero operator third-party credentials.

---

## Environment Variables (Optional OTLP Export)

| Variable | Where | Description | Required |
|----------|-------|-------------|----------|
| `HONEYCOMB_API_KEY` | CF Worker secret | Honeycomb OTLP API key | Optional |
| `HONEYCOMB_DATASET` | `wrangler.toml` `[vars]` | Dataset name (default: `sophia-prod`) | Optional |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | `wrangler.toml` `[vars]` | OTLP endpoint (default: `https://api.honeycomb.io`) | Optional |
| `OTEL_SERVICE_NAME` | `wrangler.toml` `[vars]` | Service name (default: `sophia-api`) | Optional |
| `OTEL_SAMPLERATE` | `wrangler.toml` `[vars]` | Trace sampling rate `0`-`1` (default: `0.01` = 1%) | Optional |

**Production defaults:** `HONEYCOMB_DATASET=sophia-prod`, `OTEL_SAMPLERATE=0.01`.
**Staging defaults (`apps/sophia-ai-factory/wrangler.staging.toml`):** `HONEYCOMB_DATASET=sophia-staging`, `OTEL_SAMPLERATE=1.0`.

---

## Deployment & Verification

Canonical production deployment runs via GitHub Actions (`.github/workflows/deploy.yml`) on push to `main`. Local `npm run deploy:full` is blocked without `EMERGENCY_CF_DIRECT=1` and must **never** be executed while a Cloudflare account billing hold is active.

### Canonical Verification Commands

```bash
# 1. Verify production edge version & SHA parity
LOCAL_SHA=$(git rev-parse HEAD | cut -c1-8)
LIVE_SHA=$(curl -s "https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/version?t=$(date +%s)" | jq -r .shortSha)
echo "Local: $LOCAL_SHA  Live: $LIVE_SHA"

# 2. Verify production health
curl -s https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/health | jq .

# 3. Verify localized entry routes (/login -> 307, /vi/login -> 200)
curl -s -o /dev/null -w "/login=%{http_code}\n" https://sophia-ai-factory.agencyos-openclaw.workers.dev/login
curl -s -o /dev/null -w "/vi/login=%{http_code}\n" https://sophia-ai-factory.agencyos-openclaw.workers.dev/vi/login

# 4. Stream live Worker logs
cd apps/sophia-ai-factory && npx wrangler tail --name sophia-ai-factory
```

Staging verification uses `https://sophia-ai-factory-staging.agencyos-openclaw.workers.dev/api/version` (deployed via `apps/sophia-ai-factory/scripts/deploy-staging.sh`).

---

## Code Instrumentation (Verified Paths)

- **OTel setup:** `apps/sophia-ai-factory/src/seed/telemetry/opentelemetry-setup.ts`
- **API route instrumentation:** `apps/sophia-ai-factory/src/seed/telemetry/instrument-api.ts` (`instrumentRoute`)
- **Inngest workflow instrumentation:** `apps/sophia-ai-factory/src/seed/telemetry/instrument-inngest.ts` (`instrumentInngest`)
- **Metrics endpoint:** `apps/sophia-ai-factory/src/app/api/metrics/route.ts`
- **Structured logger:** `apps/sophia-ai-factory/src/seed/utils/logger-utility.ts`

```typescript
import { instrumentRoute } from '@/seed/telemetry/instrument-api';

export const GET = instrumentRoute(
  { route: '/api/campaigns', method: 'GET' },
  async (request) => {
    // handler logic
  },
);
```

---

## Platform Alerting & KV Throttling (`src/forest/alerts/`)

Platform alerts dispatch to `user_alerts` in D1 via `createRealtimeAlert` and suppress duplicate storms using `EXPERIMENT_KV` (`apps/sophia-ai-factory/src/forest/alerts/alert-throttle.ts:38`). When `EXPERIMENT_KV` is unavailable, throttling degrades safely to unthrottled dispatch so observability is never silently dropped.

| Alert | Module | Cron Scanner | Throttle Key / Window | Recipient |
|---|---|---|---|---|
| **Billing Anomaly** | `apps/sophia-ai-factory/src/forest/alerts/billing-anomaly-alert.ts:20` | `apps/sophia-ai-factory/src/app/api/cron/billing-anomaly-scan/route.ts` | `billing_alert:<workspaceId>` (6h) | Workspace owner (`userId`) |
| **Mission Abandon Spike** | `apps/sophia-ai-factory/src/forest/alerts/mission-abandon-alert.ts:21` | `apps/sophia-ai-factory/src/app/api/cron/mission-abandon-scan/route.ts` | `abandon_alert:global` (2h) | `SYNTHETIC_USER_ID` |
| **Circuit Breaker OPEN** | `apps/sophia-ai-factory/src/forest/alerts/circuit-breaker-alert.ts:20` | `apps/sophia-ai-factory/src/app/api/cron/circuit-breaker-scan/route.ts` | `cb_alert:<service>:<keyRef>` (15m) | `SYNTHETIC_USER_ID` |

---

## SLO Definitions

| SLO | Target | Measurement | Window |
|-----|--------|-------------|--------|
| **Availability** | 99.9% | Successful HTTP responses (`2xx`, `3xx`) on `https://sophia-ai-factory.agencyos-openclaw.workers.dev` | 30 days |
| **Latency p95** | < 1000ms | API endpoint response time | 7 days |
| **Latency p99** | < 2000ms | API endpoint response time | 7 days |
| **Error Budget** | 0.1% | Server error rate (`5xx`) | 30 days |
| **Protected Flow Integrity** | 100% | Setup Wizard BYOK, `@Sophia_Bbot`, NOWPayments/PayOS IPN | Continuous |

### Error Budget Burn Rate
- `burn_rate > 2` -> warning (investigate top failing routes)
- `burn_rate > 14` -> critical (page on-call / initiate incident response)

---

## Incident Triage Playbooks

### 1. Cloudflare Billing Hold (`[code: 10042]` / `[code: 10089]`) or Edge `503 (1102)`
1. Confirm error signature:
   - CI/Wrangler errors containing `[code: 10042]` or `[code: 10089]` indicate Cloudflare account billing/restriction hold.
   - HTTP `503` with Cloudflare error `1102` on `https://sophia-ai-factory.agencyos-openclaw.workers.dev` indicates Worker execution limit or account suspension.
2. **Freeze Cloudflare mutations immediately:** Do not run `wrangler deploy`, `npm run deploy:full`, or mutate secrets; hold merges to `main` (keep PRs open & CI-green).
3. Verify edge health read-only (`/api/health` and `/api/version`).
4. Cross-reference `docs/INCIDENT_RESPONSE.md` (Section 3) and execute Plan-B cutover via `docs/admin-ops/cloudflare-account-isolation-runbook.md` if edge availability is impacted.

### 2. Telegram Webhook Fail-Closed `500` (`TELEGRAM_WEBHOOK_SECRET` Unset)
1. **Detection:** `POST /api/webhooks/telegram` returns HTTP `500` (`{"error":"Webhook secret not configured"}`) and logs `[telegram-webhook] TELEGRAM_WEBHOOK_SECRET not configured` (`apps/sophia-ai-factory/src/app/api/webhooks/telegram/route.ts:45-54`).
2. **Diagnosis:** Verify `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET` exist in `npx wrangler secret list --name sophia-ai-factory` (never print secret values).
3. **Mitigation:** Configure `TELEGRAM_WEBHOOK_SECRET` on the Worker and register matching `secret_token` on `@Sophia_Bbot` webhook URL `https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/webhooks/telegram` (outside CF billing hold). Confirm `/status` succeeds and unauthenticated requests return `401`.

### 3. High Error Rate (`5xx` > 5% over 5m)
1. Inspect `wrangler tail --name sophia-ai-factory` (and Honeycomb error-rate board if `HONEYCOMB_API_KEY` is configured).
2. Isolate failing `http.route` (check D1 connectivity, BYOK AI provider circuit breakers, Inngest video-generation steps).
3. If caused by a recent commit, rollback via `npx wrangler rollback --name sophia-ai-factory --yes` or revert on `main`.

### 4. Elevated Latency (p95 > 2000ms)
1. Check `/api/metrics` and slowest spans in Honeycomb (if enabled).
2. Inspect external BYOK AI video calls (OpenRouter, ElevenLabs, D-ID, HeyGen) and D1 query indexes.
3. Confirm long-running video generation runs in Inngest (`apps/sophia-ai-factory/src/forest/inngest/`) and never in the synchronous request path.

### 5. No Traces in Honeycomb (> 2m, when OTLP enabled)
1. Check worker liveness:
   ```bash
   curl -s https://sophia-ai-factory.agencyos-openclaw.workers.dev/api/version | jq .
   ```
2. Verify `HONEYCOMB_API_KEY` is listed in `npx wrangler secret list --name sophia-ai-factory`.
3. Check `OTEL_SAMPLERATE` (`0.01` exports 1% of traces; low-traffic periods may show zero traces).
4. Inspect `wrangler tail` for `[OTel]` exporter errors and check https://status.honeycomb.io.

---

## Multi-Layer Observability Summary

| Layer | Mechanism | Purpose |
|-------|-----------|---------|
| **Live Logs** | `wrangler tail` + `src/seed/utils/logger-utility.ts` | Canonical real-time structured JSON logs |
| **Metrics** | `apps/sophia-ai-factory/src/app/api/metrics/route.ts` | Per-route p50/p95/p99 latency & status counts |
| **Platform Alerts** | `apps/sophia-ai-factory/src/forest/alerts/` + `user_alerts` D1 | Billing anomaly, mission abandon spike, circuit-breaker OPEN |
| **Traces (Optional)** | OpenTelemetry OTLP -> Honeycomb | Distributed tracing across API + Inngest video jobs |
| **Errors (Optional)** | Sentry SDK | Exception grouping (source maps optional) |

---

## Cost Management (Honeycomb OTLP)

1. Keep `OTEL_SAMPLERATE=0.01` in production; use `1.0` only in staging.
2. Avoid high-cardinality span attributes (raw user IDs, request payloads, PII).
3. Keep dataset retention at 7-30 days and set Honeycomb usage alert at 80% of plan limit.

---

## Monthly APM Review Cadence

**Schedule:** First Monday of each month.
1. Review `user_alerts` volume (billing anomalies, mission abandon spikes, circuit trips).
2. Review top error-prone and slowest endpoints from `/api/metrics` and OTel traces.
3. Verify SLO compliance and error budget burn rate.
4. Confirm canonical production URL (`https://sophia-ai-factory.agencyos-openclaw.workers.dev`) parity and validate Protected Flow health.

---

## References

- `apps/sophia-ai-factory/src/seed/telemetry/` — OTel setup and instrumentation helpers
- `apps/sophia-ai-factory/src/forest/alerts/` — Platform alert dispatchers and KV throttle
- `docs/INCIDENT_RESPONSE.md` — Incident response & containment runbook
- `docs/disaster-recovery.md` — Disaster recovery plan
- `docs/admin-ops/cloudflare-account-isolation-runbook.md` — Plan-B Cloudflare account isolation runbook
- `docs/observability-runbook.md` — Observability stack overview
