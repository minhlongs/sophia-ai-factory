# Sophia AI Factory — Roadmap 2028

> **Version:** 1.1 · **Effective:** 2026-12-07 · **Supersedes:** `SOPHIA_2027_ROADMAP.md` (no version header — see Escrow MED-3 lineage note below)
> **Product North Star (NON-NEGOTIABLE):** Sophia AI Factory is **STRICTLY an Autonomous AI Affiliate Video Factory ONLY**:
> 1. **BYOK AI Video Studio** (script -> voice -> avatar/video render via OpenRouter / ElevenLabs / HeyGen / D-ID)
> 2. **Short-Form Video Distribution** (YouTube Shorts, TikTok, Instagram Reels + `@Sophia_Bbot` Telegram ops)
> 3. **Affiliate Link Attribution, Conversion Tracking & Payouts** (including Partner-Resell Kit)
> 4. **SaaS Billing & Onboarding** (Setup Wizard, NOWPayments USDT primary, PayOS VN optional backup)
>
> **Vision:** Từ nền tảng sản xuất video affiliate AI đã được xác nhận kiến trúc → hệ thống Affiliate Video Factory được xác nhận bằng dữ liệu thực tế — hardening, vận hành phân phối video ngắn đa kênh, attribution & chi trả affiliate, và mở rộng quy mô multi-tenant.
> From an architecturally validated AI affiliate video platform → an empirically validated Affiliate Video Factory — hardening, short-form video distribution operations, affiliate attribution & payouts, and multi-tenant scale.

---

## Lineage / Tổ tiên

`SOPHIA_2027_ROADMAP.md` (effective 2026-08-22, **no explicit Version header** — this was Escrow MED-3 in the Sun Tzu plan-gate verdict lineage). 2028 roadmap adds the explicit `Version` header to make lineage auditable. Version 1.1 (2026-12-07) realigns all forward-looking phases strictly to **Affiliate AI Video Factory ONLY** and marks legacy off-mission drift as **OUT OF SCOPE / DEPRECATED**. 2027 phases 0–5 are reclassified as **historical foundation** below; 2028 phases 1–4 are forward-looking with measurable exit criteria only.

---

## Baseline / Cơ sở

- **Production URL:** `https://sophia-ai-factory.agencyos-openclaw.workers.dev` (canonical Cloudflare Workers edge URL)
- **Deploy Pipeline:** Automated GitHub Actions CI/CD (`.github/workflows/deploy.yml`), SHA-verified via `/api/version`
- **Historical 2026-09-01 Baseline SHA:** `d7ba0c83` (killer-test GREEN, escrows MED-3 + LOW-1 closed, 8679 tests)
- **Protected flows:** Setup Wizard (BYOK), Telegram Bot `@Sophia_Bbot`, NOWPayments IPN webhook -> tier activation — zero regressions allowed

---

## Phase 0 — Recon + Constitution + Production Hardening (2026-09)

> Giai đoạn hiện tại / Current phase

### Muc Tieu / Objective
Nâng nền tảng từ "đã xác nhận kiến trúc" lên "đã xác nhận bằng dữ liệu thực tế" — hardening không xâm lấn, refresh hiến chương, và vận hành thực tế Reality Loop.
Raise the platform from "architecturally validated" to "empirically validated" — non-invasive hardening, constitution refresh, and Reality Loop production operations.

### Deliverables — Trạng thái đã xác minh / Verified status

> Chỉ đánh dấu những gì đã được xác minh bằng bằng chứng (build/test/grep). Không đánh dấu kỳ vọng.
> Only mark what has been verified with evidence (build/test/grep). No aspirational checkmarks.

- [x] **Reconnaissance** — `docs/architecture/REPO_RECONNAISSANCE_2026-08-17.md` + refresh `REPO_RECONNAISSANCE_2026-08-22-REFRESH.md` *(done 2026-08-17, refreshed 2026-08-22)*
- [x] **Constitution v1.1** — `docs/strategy/SOPHIA_2027_CONSTITUTION.md` *(done 2026-08-25, versioned)*
- [x] **Reality Loop v1 — 13 canonical event types** — `src/tree/performance/loop-events.ts:40-54` *(done 2026-08-29, 11 wired / 2 deferred by design: `creative.edited`, `memory.corrected`)*
- [x] **Reality Loop — 11 emitters wired to production call sites** — `land/creative-mission/actions.ts`, `forest/inngest/functions/production-graph-runner.ts`, `agent-context.ts`, `tree/mission/repository.ts` *(done 2026-08-29, verified by grep)*
- [x] **Structured human feedback (4 checkpoints)** — `land/reality-loop/feedback-store.ts` + migration `0262_reality_feedback.sql` *(done 2026-08-29, 9/9 tests, idempotent, privacy-safe)*
- [x] **Design Partner archetypes (FOUNDER / AGENCY / CREATOR)** — `src/tree/production-graph/design-partner-bundles.ts` *(done 2026-08-29, 17 tests, pure-data metadata route)*
- [x] **Economic snapshot writer** — `src/land/creative-economy/snapshot-writer.ts` + migration `0263_creative_economic_snapshot.sql` *(done 2026-08-29, NULL-propagating, no fabricated ROI)*
- [x] **12-class autonomy failure taxonomy** — `src/tree/performance/loop-events.ts` `classifyAutonomyFailure()` + `docs/reality-loop/AUTONOMY_FAILURE_TAXONOMY.md` *(done 2026-08-29)*
- [x] **Creative Memory validation suite** — `src/tree/creative-memory/__tests__/reality-loop-validation.test.ts` *(done 2026-08-29, 8/8 tests)*
- [x] **3 deterministic reality missions** — `src/forest/inngest/functions/__tests__/reality-loop-missions.test.ts` *(done 2026-08-29)*
- [x] **Internal product-learning dashboard** — `src/app/[locale]/dashboard/reality-loop/page.tsx` + `src/land/reality-loop/insights.ts` *(done 2026-08-29, admin-gated, bilingual)*
- [x] **Killer Test acceptance flight** — `src/forest/inngest/functions/__tests__/killer-mission-e2e.test.ts` *(done 2026-08-29, 12/12 tests, 10 success criteria)*
- [x] **Circuit breaker — 4-state machine** — `src/seed/types/failure-kind.ts:28-37` (CLOSED/DEGRADED/OPEN/HALF_OPEN) + `src/seed/security/circuit-breaker.ts` *(pre-existing, verified in `/api/health` authenticated component view)*
- [x] **Health endpoint** — `src/app/api/health/route.ts` *(pre-existing, reports DB + KV + R2 + circuit breaker components)*
- [x] **Alert dispatch path** — `src/tree/alerts/realtime-alert-mutations.ts:7` `createRealtimeAlert()` → `user_alerts` D1 table *(pre-existing, verified)*
- [x] **Governance docs** — `docs/INCIDENT_RESPONSE.md`, `docs/disaster-recovery.md`, `docs/apm-runbook.md`, `docs/observability-runbook.md`, `docs/ops-runbook.md` *(pre-existing, refresh status TBD in Phase 1)*
- [x] **Escrow MED-3 closed** — insights.ts rewritten to read `creative_missions` status (source of truth) instead of non-existent `performance_events` event_type *(done 2026-09-01, `land/reality-loop/insights.ts:69-80`)*
- [x] **Escrow LOW-1 closed** — `listFeedbackByMission` now workspace-scoped (`feedback-store.ts:209,216`)*(done 2026-09-01)*
- [x] **Sentry symbolication opt-in path** — `apps/sophia-ai-factory/src/seed/observability/sentry-symbolication-opt-in.ts:1-60` + `src/seed/observability/__tests__/sentry-symbolication-opt-in.test.ts` *(verified in repo)*
- [x] **CF-native alert wrappers (3)** — `src/forest/alerts/circuit-breaker-alert.ts`, `src/forest/alerts/billing-anomaly-alert.ts`, `src/forest/alerts/mission-abandon-alert.ts` + cron routes `src/app/api/cron/{circuit-breaker-scan,billing-anomaly-scan,mission-abandon-scan}/route.ts` + `src/forest/alerts/__tests__/alert-throttle.test.ts` *(verified in repo; dedicated unit tests for billing-anomaly & mission-abandon remain open in Phase 1)*
- [x] **Reality Loop emitter-health endpoint** — `src/app/api/reality-loop/health/route.ts:1-30` + `src/tree/performance/emitter-health.ts` + `src/tree/performance/__tests__/emitter-health.test.ts` *(verified in repo)*
- [x] **Constitution v2.0 -> v2.1** — `docs/SOPHIA_2028_CONSTITUTION.md` *(ratified v2.0 2026-09-01, realigned to Affiliate-Video-Only v2.1 2026-12-07)*

### Dependencies
- 2027 phases 0–10 complete (evidence-backed below)
- Reality Loop v1 shipped (11/13 wired)
- No-tech doctrine ceiling 91.5/100 (no operator-side creds)

### Risks
- R1: Alert storm (no throttle) → KV throttle: 1 alert/service/15min
- R2: Sentry opt-in accidentally becomes blocker → regression test asserts deploy-success-without-token
- R3: New crons overload CF Worker → within existing 23-cron budget
- R4: ESLint suppression creep → freeze enforced, 0 new eslint-disable
- R5: Protected flow regression → explicit smoke: Setup Wizard, Telegram, NOWPayments
- R6: Docs aspirational checkmarks → rule: only mark verified-with-evidence
- R7: `:any` / `console.log` in new code → quality gate + code-reviewer
- R8: Deploy on broken base → pre-deploy gate (type-check + test + build) blocks

### KPIs
- 0 production behavior change on protected flows
- 13 canonical event types registered, 11 wired / 2 deferred (by design)
- 0 new eslint-disable comments
- 0 `:any` types in new code
- Test count ≥ 8679 (no regression)

### Exit Criteria
- Constitution v2.0 ratified (supersedes v1.1)
- 3 CF-native alert wrappers shipped + tested
- Sentry symbolication = optional (absent token never fails build/deploy)
- Emitter-health endpoint reports wired/deferred/lag per event type
- Governance docs refreshed to 2028 baseline
- `npm run build` 0 errors, `npm test` 0 failed, `npm run lint` 0 errors in touched files

---

## Phase 1 — Foundation Hardening (2026-Q4)

### Muc Tieu / Objective
Củng cố nền tảng kỹ thuật: quan sát khả nụng hoàn chỉnh, cảnh báo tự động, quản trị vận hành, và đo lường Reality Loop ổn định.
Solidify the technical foundation: complete observability, automated alerting, operations governance, and stable Reality Loop measurement.

### Deliverables
- [x] **Sentry symbolication opt-in** — `src/seed/observability/sentry-symbolication-opt-in.ts` + `sentry-symbolication-opt-in.test.ts`: sourcemap upload only when `SENTRY_AUTH_TOKEN` present; skip (not error) when absent
- [x] **CF-native alert wrappers (3)** — `src/forest/alerts/{circuit-breaker-alert,billing-anomaly-alert,mission-abandon-alert}.ts` wired into `src/app/api/cron/*-scan/route.ts`
- [x] **Reality Loop emitter-health endpoint** — `src/app/api/reality-loop/health/route.ts` (public status + authenticated `HEALTH_TOKEN` component view)
- [ ] **Governance docs refresh** — `INCIDENT_RESPONSE.md`, `disaster-recovery.md`, `apm-runbook.md` updated to 2028 baseline *(still dated 2026-05/06)*
- [x] **Constitution v2.0 / v2.1** — `docs/SOPHIA_2028_CONSTITUTION.md` (Affiliate-Video-Only vision, product doctrine, architecture principles, layer governance)
- [x] **Reality Loop emitter-lag metric** — `src/tree/performance/emitter-health.ts` + `emitter-health.test.ts` report lag & stale detection
- [x] **Alert throttle tests** — `src/forest/alerts/__tests__/alert-throttle.test.ts` asserts KV throttle suppresses duplicates
- [ ] **Billing anomaly unit tests** — dedicated unit test file for `src/forest/alerts/billing-anomaly-alert.ts`
- [ ] **Mission-abandon spike unit tests** — dedicated unit test file for `src/forest/alerts/mission-abandon-alert.ts`

### Dependencies
- Phase 0 exit criteria met
- Reality Loop v1 stable (11/13 wired)
- `tree/alerts/` dispatch path verified

### Risks
- R1: Alert fatigue from over-sensitive thresholds → start conservative, tune after 30 days
- R2: Sentry token accidentally committed → pre-commit hook + CI guard
- R3: Governance docs drift from code reality → quarterly refresh cadence

### KPIs
- Alert latency < 5 min from incident to `user_alerts` write
- Emitter-health endpoint p95 < 200ms
- 0 false-positive billing alerts in 30-day window
- Governance docs 100% cite current file:line (no stale refs)

### Exit Criteria
- 3 alert wrappers shipped with passing tests
- Sentry opt-in regression: deploy-without-token succeeds
- Emitter-health endpoint live + authenticated component accurate
- Constitution v2.0 ratified
- All governance docs refreshed to 2028 baseline

---

## Phase 2 — Short-Form Video Distribution Operations (2027-Q1)

### Muc Tieu / Objective
Vận hành hệ thống phân phối video ngắn đa kênh ổn định — từ BYOK AI Video Studio đến publish thực tế trên YouTube Shorts, TikTok, Instagram Reels và điều phối qua `@Sophia_Bbot`.
Operate the short-form affiliate video distribution system reliably — from BYOK AI Video Studio to live publishing on YouTube Shorts, TikTok, Instagram Reels, and `@Sophia_Bbot` Telegram ops.

### Deliverables
- [ ] **Short-form video adapter hardening** — YouTube Shorts, TikTok, Instagram Reels adapters (plus `@Sophia_Bbot` Telegram ops) with retry + circuit breaker
- [ ] **Publish pipeline monitoring** — track video publish success rate, latency, failure taxonomy per short-form channel
- [ ] **Affiliate audience targeting v1** — short-form video hook/retention & market targeting (≥ 3 major markets)
- [ ] **Video distribution analytics dashboard** — per-channel views, retention, affiliate click-through metrics
- [ ] **Cross-channel video deduplication** — prevent duplicate video publishes across YT Shorts / TikTok / IG Reels

### Dependencies
- Phase 1 hardening complete
- BYOK AI Video Studio pipeline stable (script -> voice -> avatar/video render via OpenRouter / ElevenLabs / HeyGen / D-ID)
- Social direct publisher (`src/tree/social/publisher/platform-adapters.ts`) & Inngest publish jobs operational

### Risks
- R1: Platform API changes break adapters → adapter abstraction layer + circuit breaker
- R2: Rate limiting across platforms → per-channel rate limiter + organic pacing engine
- R3: Content policy violations per platform → pre-publish FTC `#ad` / disclosure check

### KPIs
- Publish success rate > 95%
- Distribution across all 3 core short-form video platforms (YouTube Shorts, TikTok, Instagram Reels) + `@Sophia_Bbot`
- Publish latency < 30s (p95)
- 0 cross-channel duplicate video publishes

### Exit Criteria
- YouTube Shorts, TikTok, and Instagram Reels adapters operational with circuit breaker
- Publish pipeline monitoring live
- Audience targeting covers ≥ 3 major markets
- Video distribution analytics dashboard operational

---

## Phase 3 — Affiliate Attribution, Conversion Tracking & Payouts (2027-Q2)

### Muc Tieu / Objective
Kết nối nhà máy video AI với doanh thu affiliate — từ video ngắn đến link tracking, ghi nhận chuyển đổi, Partner-Resell Kit, và chi trả USDT tự động.
Connect the AI video factory to affiliate revenue — from short-form videos to link attribution, conversion tracking, Partner-Resell Kit, and automated USDT payouts.

### Deliverables
- [ ] **Affiliate conversion & revenue event pipeline** — signed postback/webhook ingestion for affiliate networks (TikTok Shop, ClickBank, Awin, AccessTrade, Amazon)
- [ ] **Partner-Resell Kit & affiliate attribution v1** — tenant-scoped affiliate link generation, click-to-conversion attribution, and commission ledger reconciliation
- [ ] **Video-to-Affiliate ROI v2** — per-video cost vs. verified affiliate commission ROI modeling
- [ ] **SaaS billing consolidation** — 4-tier support (BASIC/PREMIUM/ENTERPRISE/MASTER) via NOWPayments USDT primary + PayOS VN optional backup with usage metering
- [ ] **Automated affiliate payout operations** — 14-day clawback enforcement, payout batches, and NOWPayments USDT mass-payout reconciliation

### Dependencies
- Phase 2 short-form video distribution operations stable
- NOWPayments + PayOS billing operational
- Economic snapshot writer (mig 0263) & commission ledger stable

### Risks
- R1: Affiliate network postback accuracy → reconcile against network reports monthly
- R2: Privacy & tenant boundaries → strict `tenant_id` / `user_id` isolation on all affiliate & payout queries
- R3: Attribution complexity → deterministic last-touch click-ID attribution first, iterate

### KPIs
- Affiliate conversion attribution accuracy > 95% (vs network reports)
- Billing system handles 4 tiers via NOWPayments/PayOS without manual intervention
- Video-to-Affiliate ROI model validated against ≥ 3 months actual conversions
- Revenue attribution covers ≥ 80% of tracked affiliate commissions

### Exit Criteria
- Affiliate conversion pipeline operational with verified HMAC/signed postbacks
- Partner-Resell Kit & commission ledger reconciled end-to-end
- Billing consolidation complete (4 tiers, NOWPayments primary + PayOS backup)
- Video-to-Affiliate ROI validated against actual affiliate revenue

---

## Phase 4 — Multi-Tenant Scale (2027-Q3/Q4)

### Muc Tieu / Objective
Mở rộng quy mô — multi-tenant isolation nghiêm ngặt, hiệu năng, và public affiliate-video APIs.
Scale the Affiliate Video Factory — strict multi-tenant isolation, performance, and public video/affiliate APIs.

### Deliverables
- [ ] **Multi-tenant scaling** — support multiple affiliate video operators/agencies with strict tenant data isolation
- [ ] **Performance optimization** — p95 response time < 200ms, throughput ≥ 100 concurrent video jobs
- [ ] **Affiliate-Video APIs v1** — versioned, tenant-scoped public APIs for video generation, short-form publish, and affiliate reporting
- [ ] **Affiliate video blueprint expansion** — ≥ 10 proven short-form affiliate video script/hook blueprints
- [ ] **Observability maturity** — mature monitoring, alerting, governance policies

### Dependencies
- Phase 3 affiliate revenue & payout operations stable
- All previous phases exit criteria met
- Infrastructure scaling ready (CF Workers + D1 + R2 + KV)

### Risks
- R1: Multi-tenant complexity increases exponentially → strict data isolation regression tests
- R2: Public API requires strict auth + Zod validation → API-first schema enforcement
- R3: Performance degradation at scale → load testing + circuit breaker tuning

### KPIs
- Multi-tenant supports ≥ 100 concurrent organizations
- System response time < 200ms (p95)
- Public API uptime > 99.9%
- Video blueprint library covers ≥ 10 affiliate niches
- 0 cross-tenant data leakage incidents

### Exit Criteria
- Multi-tenant isolated (0 cross-tenant leakage, regression-tested)
- Performance targets met (p95 < 200ms, ≥ 100 concurrent video jobs)
- Public API documented + tested + versioned
- Video blueprint library validated by ≥ 3 real affiliate operators
- Observability + governance policies enforced

---

## 2027 Phases — Historical Foundation / Nền tảng lịch sử

> SOPHIA_2027_ROADMAP.md khai báo 6 giai đoạn (0–5). Ghi nhận dưới đây là bằng chứng lịch sử; mọi phạm vi ngoài Affiliate Video Factory (commerce storefront, blog/article-factory, text social networks) đã bị đóng băng và đánh dấu **DEPRECATED / OUT OF SCOPE** từ v1.1 (2026-12-07).
> SOPHIA_2027_ROADMAP.md declared 6 phases (0–5). Recorded below as historical evidence; all off-mission scope outside Affiliate Video Factory (e-commerce storefronts, blog/article-factory, text social networks) is frozen and marked **DEPRECATED / OUT OF SCOPE** as of v1.1 (2026-12-07).

| Phase | Period | Focus | Status | Evidence |
|-------|--------|-------|--------|----------|
| 0 | 2026-08 | Recon + Constitution | ✅ Complete | `REPO_RECONNAISSANCE_2026-08-17.md`, `SOPHIA_2027_CONSTITUTION.md v1.1`, `SOPHIA_2027_ROADMAP.md` Step B/C/D ✅ |
| 1 | 2026-Q3/Q4 | Domain Foundation | ✅ Complete | SHA `1df573d8` — identity/memory/mission/agent-protocol models |
| 2 | 2027-Q1 | Signal & Experiment Foundation | ✅ Complete | SHA `7f0b33347` — signals/trend/graphs/experiment-rescue, migs 0254-0256, 8213 tests |
| 3 | 2027-Q2 | Autonomous Production Pipeline | ✅ Complete | SHA `90bb9d0e` — production graph engine + runner wiring (`production-graph-runner.ts`), approval gates, autonomy levels |
| 4 | 2027-Q3 | Distribution + Revenue Ingestion | ✅ Complete *(off-mission adapters/commerce frozen)* | SHA `fd37f3534` — YT/TikTok/IG adapters kept active; X/Bluesky/Threads/Facebook & generic commerce frozen as OUT OF SCOPE |
| 5 | 2027-Q4 | Reality Loop & Hardening *(legacy "Creative Economy OS" label retired)* | ✅ Complete | Reality Loop v1 (13 canonical events, 11 wired), Killer Test (8679 tests), economic snapshot (mig 0262+0263) |

---

## NON-GOALS & OUT OF SCOPE / DEPRECATED (binding)

> Những gì Sophia AI Factory KHÔNG làm và KHÔNG mở rộng. Không ngoại trừ.
> What Sophia AI Factory does NOT build, promote, or expand. No exceptions.

- ❌ **OUT OF SCOPE / DEPRECATED: Generic "Creative Economy OS" sprawl** — Sophia is strictly an Autonomous AI Affiliate Video Factory ONLY
- ❌ **OUT OF SCOPE / DEPRECATED: Blog / `article-factory` publishing** — short-form affiliate video only, no long-form blogging or CMS
- ❌ **OUT OF SCOPE / DEPRECATED: E-commerce digital-product storefronts** — affiliate link attribution & payouts only, no storefront/checkout builder
- ❌ **OUT OF SCOPE / DEPRECATED: Shopify / WooCommerce / WordPress integrations** — permanently out of scope
- ❌ **OUT OF SCOPE / DEPRECATED: B2B cold-lead scraping (Apollo / Hunter)** — legacy integrations frozen, never expand or promote
- ❌ **OUT OF SCOPE / DEPRECATED: Mastodon & generic text social networks (X, Bluesky, Threads)** — distribute strictly to YouTube Shorts, TikTok, Instagram Reels + `@Sophia_Bbot`
- ❌ **OUT OF SCOPE / DEPRECATED: Creator marketplaces / exchanges** — no marketplace, no exchange
- ❌ **No operator-side credentials** — no-tech doctrine: operator manages PLATFORM ONLY
- ❌ **No new orchestration engine** — Inngest + existing pipeline only

---

## Timeline Summary / Tóm tắt thời gian

| Phase | Period | Focus |
|-------|--------|-------|
| 0 | 2026-09 | Recon + Constitution + Production Hardening |
| 1 | 2026-Q4 | Foundation Hardening |
| 2 | 2027-Q1 | Distribution Operations |
| 3 | 2027-Q2 | Commerce |
| 4 | 2027-Q3/Q4 | Scale |

> **Luu y / Note:** Timeline thay đổi tùy thuộc velocity và discovery trong mỗi phase.
> Timeline may shift depending on velocity and discovery in each phase.

---

## Escrow Log / Nhật ký Escrow

| Escrow | Severity | Status | Resolution |
|--------|----------|--------|------------|
| MED-1 | MEDIUM | ✅ Closed | `learning.emit` + `feedback.received` declared only, no emitter — by design |
| MED-3 | MEDIUM | ✅ Closed | insights.ts rewritten to read `creative_missions` status (2026-09-01) |
| LOW-1 | LOW | ✅ Closed | `listFeedbackByMission` workspace-scoped (2026-09-01) |

---

## Cross-references / Tham chéo

- `SOPHIA_2027_ROADMAP.md` — 2027 lineage (no version header)
- `SOPHIA_2027_CONSTITUTION.md` v1.1 — superseded by v2.0 in Phase 1
- `docs/reality-loop/REALITY_LOOP_REPORT.md` — Reality Loop v1 measurement report
- `docs/reality-loop/SOPHIA_VALUE_SCORECARD.md` — 8-group metric scorecard
- `.claude/rules/sophia-no-tech-doctrine.md` — no-tech doctrine (91.5/100 ceiling)
- `.claude/rules/sophia-handover-rules.md` — bilingual client-facing quality rules
