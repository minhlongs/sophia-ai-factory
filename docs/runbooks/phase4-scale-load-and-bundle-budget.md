# Phase 4 Scale Load & Cloudflare Worker Bundle Budget Runbook
# Sổ Tay Vận Hành Kiểm Thử Tải & Ngân Sách Gzip Cloudflare Worker (Phase 4)

**Scope / Phạm vi:** Sophia AI Factory (Affiliate Video Factory — BYOK AI Video, `@Sophia_Bbot`, Affiliate Attribution/Payouts, NOWPayments/PayOS)  
**Canonical Production Origin (HARD-BLOCKED for load tests / CẤM chạy load test trực tiếp):** `https://sophia-ai-factory.agencyos-openclaw.workers.dev`  
**Phase 4 Exit Criteria / Tiêu chí hoàn thành Phase 4:**
- API & Health latency: **`p95 < 200ms`**
- Validated concurrency: **`1..100` concurrent workers/jobs** (staging/local only)
- Cloudflare Worker `.open-next/worker.js` compressed upload budget: **Warning `>= 9.5 MiB`**, **Critical `>= 10.0 MiB`**

---

## 1. Safety Lock / Khóa An Toàn Production

- **EN:** Never run synthetic load tests against production (`https://sophia-ai-factory.agencyos-openclaw.workers.dev`). `scripts/load-test-target.mjs` unconditionally blocks production origins even if confirmation environment variables are set. Always run against `http://localhost:3000` or an approved HTTPS staging origin with `SOPHIA_STAGING_LOAD_CONFIRM=run-staging-load`.
- **VI:** Tuyệt đối không chạy kiểm thử tải lên môi trường production (`https://sophia-ai-factory.agencyos-openclaw.workers.dev`). Script `scripts/load-test-target.mjs` tự động chặn cứng mọi domain production. Luôn chạy trên `http://localhost:3000` hoặc domain staging HTTPS được phê duyệt kèm biến môi trường `SOPHIA_STAGING_LOAD_CONFIRM=run-staging-load`.

---

## 2. Running Staging / Local Load Tests (`<= 100` Concurrency, `p95 < 200ms`)
## Chạy Kiểm Thử Tải Staging / Local

All commands run from `apps/sophia-ai-factory/`:

```bash
cd apps/sophia-ai-factory

# Local verification (100 concurrent workers, 10 req/worker, strict p95 < 200ms, JSON summary)
node scripts/load-test.mjs http://localhost:3000 100 10 --target-p95-ms=200 --json

# Approved remote HTTPS staging verification (never production)
SOPHIA_STAGING_LOAD_CONFIRM=run-staging-load \
  node scripts/load-test.mjs https://staging-sophia.example.com 100 10 --phase4 --json
```

**Pass Criteria / Tiêu chí đạt:**
- Exit code `0`
- `errors === 0`
- `p95Passed === true` (`latencyMs.p95 < 200`)

---

## 3. Phase 4 Scale SLO Gate (`scripts/perf-check.ts`)
## Kiểm Tra SLO Phase 4 (`p95 < 200ms`)

```bash
cd apps/sophia-ai-factory

# Legacy SLO profile (800ms API / 500ms Health — default for backward compatibility)
npm run perf:check

# Phase 4 Scale SLO profile (strict p95 < 200ms for API and Health; fails closed on D1 query errors)
npx tsx scripts/perf-check.ts --profile=phase4-scale --json

# Fail closed even when monthly slo_burn baseline is missing
npx tsx scripts/perf-check.ts --profile=phase4-scale --strict --json
```

- **EN:** Supports `PERF_SLO_PROFILE=phase4-scale` and optional `PERF_TARGET_URL` metadata (local HTTP or staging HTTPS only; rejects production/retired hosts and embedded credentials).
- **VI:** Hỗ trợ biến `PERF_SLO_PROFILE=phase4-scale` và metadata `PERF_TARGET_URL` tùy chọn (chỉ chấp nhận localhost HTTP hoặc staging HTTPS; chặn domain production/cũ và URL chứa mật khẩu).

---

## 4. Cloudflare Worker `.open-next/worker.js` Gzip Bundle Budget
## Kiểm Tra Ngân Sách Gzip Bundle Cloudflare Worker

```bash
cd apps/sophia-ai-factory

# Local analysis (.next chunks + .open-next/worker.js & handler.mjs gzip budget)
npx tsx scripts/perf/bundle-analyzer.ts --json

# CI release gate (fails if .open-next/worker.js is missing or >= 10.0 MiB gzipped)
npx tsx scripts/perf/bundle-analyzer.ts --require-worker --json
```

| Status / Trạng thái | Compressed `.open-next/worker.js` Size | Action / Hành động |
|---|---|---|
| `ok` | `< 9.5 MiB` | Safe to deploy / An toàn để deploy |
| `warning` | `9.5 MiB – < 10.0 MiB` | Audit top server chunks, prune heavy transitive imports / Kiểm tra chunk lớn nhất, loại bỏ import nặng |
| `critical` | `>= 10.0 MiB` | **Blocks release** — exceeds Cloudflare Workers 10 MiB compressed upload limit / **Chặn phát hành** — vượt giới hạn 10 MiB nén của Cloudflare Workers |

**Remediation / Cách xử lý khi vượt ngưỡng:**
1. Inspect `oversizedServerChunks` and `cfWorkerEntryBudget` in `.orchestrate/latest/bundle-analysis.json`.
2. Move heavy dev/Node-only utilities out of App Router server bundles, lazy-load optional providers, and verify `serverExternalPackages` in `next.config.ts`.
3. Re-run OpenNext build and verify `cfWorkerEntryBudget.status === "ok"` before opening a release PR.

---

## 5. Deterministic Unit Test Gate (Offline / No Live Network)
## Chạy Bộ Test Đơn Vị (Không Gọi Mạng Thật)

```bash
cd apps/sophia-ai-factory
npx vitest run scripts/__tests__/perf-load-gates.test.ts scripts/__tests__/load-test-target.test.ts
```

- **EN:** Verifies production host blocking, `1..100` concurrency bounds, `p95 < 200ms` pass/fail math, and Worker gzip `9.5 MiB` / `10.0 MiB` thresholds with zero live network or Cloudflare calls.
- **VI:** Kiểm tra khóa chặn domain production, giới hạn concurrency `1..100`, phép tính `p95 < 200ms`, và ngưỡng cảnh báo gzip `9.5 MiB` / `10.0 MiB` hoàn toàn offline.
