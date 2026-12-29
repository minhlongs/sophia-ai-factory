#!/bin/bash
# deploy-with-sha.sh — Deploy with COMMIT_SHA/DEPLOYED_AT/DEPLOY_BRANCH secrets injected
# so /api/version returns the actual deployed commit SHA instead of a stale value.
#
# Usage (from repo root or apps/sophia-ai-factory/):
#   ./scripts/deploy-with-sha.sh
#
# Requirements:
#   - wrangler authenticated (npx wrangler whoami should succeed)
#   - CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN env vars, or wrangler.toml auth
#   - Must be run from apps/sophia-ai-factory/ directory or the script relocates automatically
#
# M1 16GB OOM escape hatches (production default = unset / 0):
#   SKIP_PWA=1            Skip service-worker generation (next-pwa webpack plugin).
#                         Cost: offline mode breaks. Only for local dev.
#   SKIP_RC=1             Disable React Compiler. Cost: lose RC perf opts. Local dev only.
# SKIP_SYMBOL_UPLOAD=1 Skip R2 source map upload (saves 30+ min on 3500+ files).
# Cost: Sentry errors remain minified. Allowed per no-tech doctrine.
#   SKIP_SENTRY_BUILD=1   Skip Sentry build-time wrap (no source-map upload).
#                         Cost: prod stack traces remain minified. Doctrine allows it
#                         (sourcemaps optional per sophia-no-tech-doctrine.md), but
#                         next.config.ts logs a warning when set during NODE_ENV=production.
#   ALLOW_UNPUSHED_DEPLOY=1   Bypass HEAD-vs-origin/main precondition. Emergency only.
#   SKIP_NEXT_BUILD=1     Reuse an existing .next build artifact. Emergency only:
#                         verify the artifact was built from the same app source.
#
# Build engine note (2026-05-21):
#   `npm run build` uses Turbopack, NOT webpack. This is forced by M1 16GB
#   hardware — webpack's @vercel/nft trace collector OOM-kills during
#   "Collecting build traces" on this codebase even with 14GB Node heap +
#   SKIP_PWA + SKIP_RC + SKIP_SENTRY_BUILD. Tradeoff accepted: webpack-only
#   plugins (@ducanh2912/next-pwa, @next/bundle-analyzer) are silently
#   skipped by Turbopack. PWA service worker generation is NOT happening
#   in this build pipeline — offline mode degraded. @sentry/nextjs v10
#   supports Turbopack natively so source maps still upload when
#   SKIP_SENTRY_BUILD is unset. To restore webpack: bigger build machine
#   or re-enable GitHub Actions CI (.github/workflows/test.yml.disabled).

set -euo pipefail

# Relocate to apps/sophia-ai-factory/ regardless of invocation location
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
REPO_ROOT="$(cd "$APP_DIR/../.." && pwd)"

cd "$APP_DIR"

# Source shared deploy utilities (logging, retry, curl wrappers, SHA verification)
# shellcheck disable=SC1091  # Sourced path is dynamic; shellcheck can't resolve from CWD.
source "$SCRIPT_DIR/lib/deploy-utils.sh"

# Error trap — logs the line number where an unexpected command failure occurs.
# Does NOT fire for commands guarded by `if` or `|| true`, so expected failures
# (grep no-match, optional file copy, transient network errors) are handled
# explicitly by the call site.
trap 'log_error "Deploy failed unexpectedly at line $LINENO"' ERR

# ─── Unset proxy for CF API calls (local SOCKS5 proxy breaks wrangler fetch) ──
# NO_PROXY list doesn't include Cloudflare API hosts; clear all proxy vars so
# wrangler/opennext can reach api.cloudflare.com/workers directly.
unset HTTP_PROXY HTTPS_PROXY http_proxy https_proxy ALL_PROXY all_proxy

# ─── Step 0.0: CI/CD Guard — Block Local Direct Deploys ───────────────────────
# Local direct deployment is disabled to prevent environment drift, uncommitted
# artifacts, and branch divergence. Canonical deployment is automated via GitHub Actions.
if [ "${GITHUB_ACTIONS:-false}" != "true" ]; then
  if [ "${EMERGENCY_CF_DIRECT:-0}" != "1" ]; then
    echo "================================================================================"
    echo "❌ Local direct deployment is disabled to prevent bugs and environment drift."
    echo "👉 Push your commits to 'main' for automated CI/CD deployment via GitHub Actions."
    echo "================================================================================"
    exit 1
  else
    echo ""
    echo "⚠️ ============================================================================"
    echo "⚠️ BREAK-GLASS PROTOCOL ACTIVE: EMERGENCY_CF_DIRECT=1"
    echo "⚠️ Bypassing CI/CD requirement for local direct deployment to Cloudflare edge."
    echo "⚠️ Operator: $(whoami) on $(hostname) at $(date -u +"%Y-%m-%dT%H:%M:%SZ")"
    echo "⚠️ Ensure all quality gates have passed locally before proceeding!"
    echo "⚠️ ============================================================================"
    echo ""
  fi
fi

# Handle --help flag if passed
if [ "${1:-}" = "--help" ] || [ "${1:-}" = "-h" ]; then
  echo "Usage: ./scripts/deploy-with-sha.sh"
  echo "Deploys Sophia AI Factory to Cloudflare Workers edge."
  echo "Requires GitHub Actions CI/CD environment or EMERGENCY_CF_DIRECT=1."
  exit 0
fi

# ─── Step 0: Push precondition (2026-05-15 — prevent prod/git divergence) ────
# Reject deploy if local HEAD has commits not yet on origin/main. Latent divergence
# is the root cause of incident 2026-05-13/15 where prod ran code that existed
# only in the deployer's local reflog. See plans/260515-0830-gap-91to93/phase-01.
# Emergency bypass: ALLOW_UNPUSHED_DEPLOY=1 npm run deploy:full
if [ "${ALLOW_UNPUSHED_DEPLOY:-0}" != "1" ]; then
  UNPUSHED=$(git -C "$REPO_ROOT" log origin/main..HEAD --oneline 2>>"$DEPLOY_LOG" | wc -l | tr -d ' ')
  if [ "$UNPUSHED" != "0" ]; then
    echo "❌ Refusing to deploy: $UNPUSHED commit(s) on HEAD but not on origin/main."
    echo "Run: git push origin main && git push gitlab main"
    echo "Emergency bypass: ALLOW_UNPUSHED_DEPLOY=1 npm run deploy:full"
    exit 2
  fi
  # Refresh git index before diff check — git caches stat info (mtime/size) per file
  # and treats post-build artifacts with unchanged content as "modified" until the
  # index is refreshed. Without this, a freshly-built tree (where Next.js/OpenNext
  # touched files) reports false-positive uncommitted changes. Cheap (<1s), safe.
  if ! git -C "$REPO_ROOT" update-index --refresh > /dev/null 2>>"$DEPLOY_LOG"; then
    log_info "Git index refresh completed with entries needing update (non-critical — continuing)"
  fi
  # grep returns exit 1 when no match (clean working tree) — this is expected behavior.
  STATUS_PORCELAIN=$(git -C "$REPO_ROOT" status --porcelain 2>>"$DEPLOY_LOG" | grep -vE "^[? ][?MD ] (\.cleo(/)?$|\.claude/(worktrees(/|\.bak/)|agent-memory(/|$))|\.orchestrate(/|$))|^[?m? ][?MD ] (\.cleo(/)?$|\.claude/(worktrees(/|\.bak/)|agent-memory(/|$))|\.orchestrate(/|$))" 2>>"$DEPLOY_LOG") || true
  if [ -n "$STATUS_PORCELAIN" ]; then
    echo "❌ Refusing to deploy: git status reports a dirty working tree."
    echo "Affected files:"
    printf '%s\n' "$STATUS_PORCELAIN" | sed -n '1,10p'
    echo "Commit, stash, or ignore generated files first."
    exit 2
  fi
  if ! git -C "$REPO_ROOT" diff-index --quiet HEAD -- --ignore-submodules=dirty; then
    echo "❌ Refusing to deploy: uncommitted changes in working tree."
    echo "Affected files:"
    git -C "$REPO_ROOT" diff-index --name-only HEAD -- | head -10
    echo "Commit or stash first."
    exit 2
  fi
  # grep returns exit 1 when no match (no untracked files) — this is expected.
  UNTRACKED=$(git -C "$REPO_ROOT" ls-files --others --exclude-standard 2>>"$DEPLOY_LOG" | grep -vE '^\.cleo(/)?$|^\.claude/(worktrees(/|\.bak/)|agent-memory(/|$))|^\.orchestrate(/|$)' 2>>"$DEPLOY_LOG") || true
  if [ -n "$UNTRACKED" ]; then
    echo "❌ Refusing to deploy: untracked files in working tree."
    echo "Affected files:"
    printf '%s\n' "$UNTRACKED" | sed -n '1,10p'
    echo "Commit, stash, or ignore generated files first."
    exit 2
  fi
  echo "✅ Push precondition: HEAD == origin/main, working tree clean"
fi

# Collect version metadata from git before any manifest/attestation step uses it.
COMMIT_SHA=$(git -C "$REPO_ROOT" rev-parse HEAD)
COMMIT_SHORT=$(echo "$COMMIT_SHA" | cut -c1-8)
# Use macOS-compatible date (no GNU-specific flags)
DEPLOYED_AT=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
DEPLOY_BRANCH=$(git -C "$REPO_ROOT" rev-parse --abbrev-ref HEAD)
PROD_URL="${PROD_URL:-https://sophia-ai-factory.minhlong-rice.workers.dev}"
VERSION_BASE_URL="${VERSION_URL:-$PROD_URL/api/version}"
PREVIOUS_VERSION_URL=$(cache_bust_url "$VERSION_BASE_URL" "pre-${COMMIT_SHORT}-$(date +%s)")
VERIFY_VERSION_URL=$(cache_bust_url "$VERSION_BASE_URL" "sha-${COMMIT_SHORT}")

# Initialize approval tracking
APPROVAL_ID=""

# Capture the currently deployed SHA before replacing the worker. This is the
# authoritative migration range for CF-direct deploys: any D1 migration changed
# between previous-live and HEAD must be applied before this script may report
# production green.
PREVIOUS_LIVE_SHA=""
PREVIOUS_VERSION_JSON=""
if ! PREVIOUS_VERSION_JSON=$(fetch_url "$PREVIOUS_VERSION_URL" 2>>"$DEPLOY_LOG"); then
  log_warn "Failed to fetch previous version from $PREVIOUS_VERSION_URL (first deploy or transient)"
fi
if [ -n "$PREVIOUS_VERSION_JSON" ]; then
  PREVIOUS_LIVE_SHA=$(printf '%s' "$PREVIOUS_VERSION_JSON" | extract_short_sha 2>>"$DEPLOY_LOG") || true
fi
if [ -n "$PREVIOUS_LIVE_SHA" ]; then
  echo "Previous live SHA: $PREVIOUS_LIVE_SHA"
else
  echo "⚠️ Could not read previous live SHA from $PREVIOUS_VERSION_URL; deploy will abort before replacing the worker unless SKIP_D1_MIGRATIONS=1"
fi

# ─── Step 0.7: Deploy attestation (SOC 2 CC6.1 — separation-of-duties) ─────
# Audit-mode by default so the canonical CF-direct deploy remains usable.
# Set REQUIRE_DEPLOY_ATTESTATION=1 to enforce at least two distinct operator
# signatures. Emergency bypass remains SKIP_ATTESTATION=1 with documented reason.
if [ "${SKIP_ATTESTATION:-0}" != "1" ]; then
  echo "==> Deploy attestation (separation-of-duties)"

  # Generate deploy manifest
  # git diff may fail on first deploy (no origin/main yet) — provide safe defaults.
  if ! DIFF_STAT=$(git -C "$REPO_ROOT" diff --stat origin/main...HEAD 2>>"$DEPLOY_LOG" | tail -1 2>>"$DEPLOY_LOG"); then
    DIFF_STAT="0 files changed"
  fi
  if ! FILES_CHANGED=$(git -C "$REPO_ROOT" diff --name-only origin/main...HEAD 2>>"$DEPLOY_LOG" | wc -l | tr -d ' '); then
    FILES_CHANGED="0"
  fi
  OPERATOR_HOST=$(hostname)
  OPERATOR_USER=$(whoami)
  MANIFEST=$(node -e "const [commit_sha,branch,timestamp,operator_host,operator_user,diff_summary,files_changed]=process.argv.slice(1); console.log(JSON.stringify({commit_sha,branch,timestamp,operator_host,operator_user,diff_summary,files_changed:Number(files_changed)}));" "$COMMIT_SHA" "$DEPLOY_BRANCH" "$DEPLOYED_AT" "$OPERATOR_HOST" "$OPERATOR_USER" "$DIFF_STAT" "$FILES_CHANGED")

  echo "Deploy manifest:"
  echo "  $MANIFEST"

  # If Deploy Guard API integration is enabled, create approval record
  if [ -n "${DEPLOY_GUARD_API_TOKEN:-}" ]; then
    echo "==> Creating Deploy Guard approval record"
    # Default operator IDs for each key if not provided
    for K in 1 2 3 4 5; do
      VAR="DEPLOY_OPERATOR_${K}"
      if [ -z "${!VAR:-}" ]; then
        eval "export DEPLOY_OPERATOR_${K}=\"operator-${K}\""
      fi
    done
    if ! CREATE_APPROVAL_RESPONSE=$(curl --fail -fsS -X POST "https://sophia-ai-factory.minhlong-rice.workers.dev/api/admin/deploy-guard/create-approval" \
      -H "Content-Type: application/json" \
      -H "X-Deploy-Guard-Token: ${DEPLOY_GUARD_API_TOKEN}" \
      -H "X-Deploy-Operator: ${OPERATOR_USER}" \
      --retry 3 --retry-delay 5 --connect-timeout 10 --max-time 30 \
      -d "{\"commitSha\":\"${COMMIT_SHA}\",\"branch\":\"${DEPLOY_BRANCH}\",\"operatorHost\":\"${OPERATOR_HOST}\",\"operatorUser\":\"${OPERATOR_USER}\",\"diffSummary\":\"${DIFF_STAT}\",\"filesChanged\":${FILES_CHANGED},\"requiredAttestations\":2}" 2>>"$DEPLOY_LOG"); then
      log_info "Failed to create Deploy Guard approval (non-fatal — continuing without UI tracking)"
      APPROVAL_ID=""
    fi
    if [ -n "$CREATE_APPROVAL_RESPONSE" ]; then
      APPROVAL_ID=$(echo "$CREATE_APPROVAL_RESPONSE" | node -e "try{const p=JSON.parse(require('fs').readFileSync(0,'utf8')); process.stdout.write(p.approvalId||'')}catch(e){process.stdout.write('')}")
      if [ -n "$APPROVAL_ID" ]; then
        echo "  ✅ Approval created: ${APPROVAL_ID}"
      else
        echo "  ⚠️ Could not parse approval ID from response"
        APPROVAL_ID=""
      fi
    fi
  fi

  # Require at least two distinct operator attestations
  ATTESTATION_COUNT=0
  for KEY_NUM in 1 2 3 4 5; do
    SECRET_VAR="DEPLOY_KEY_${KEY_NUM}"
    SIGNED_VAR="DEPLOY_ATTESTATION_${KEY_NUM}"
    if [ -n "${!SECRET_VAR:-}" ] && [ -n "${!SIGNED_VAR:-}" ]; then
      EXPECTED=$(printf '%s' "$MANIFEST" | openssl dgst -sha256 -hmac "${!SECRET_VAR}" 2>>"$DEPLOY_LOG" | awk '{print $NF}')
      if [ "$EXPECTED" = "${!SIGNED_VAR}" ]; then
        echo "  ✅ Attestation ${KEY_NUM} verified (operator key ${KEY_NUM})"
        ATTESTATION_COUNT=$((ATTESTATION_COUNT + 1))

        # Record attestation via Deploy Guard API if integration enabled
        if [ -n "${DEPLOY_GUARD_API_TOKEN:-}" ] && [ -n "${APPROVAL_ID:-}" ]; then
          OPERATOR_ID_VAR="DEPLOY_OPERATOR_${KEY_NUM}"
          OPERATOR_ID="${!OPERATOR_ID_VAR:-operator-${KEY_NUM}}"
          echo "  Recording attestation ${KEY_NUM} (operator: ${OPERATOR_ID})..."
          if ! curl --fail -fsS -X POST "https://sophia-ai-factory.minhlong-rice.workers.dev/api/admin/deploy-guard/attest" \
            -H "Content-Type: application/json" \
            -H "X-Deploy-Guard-Token: ${DEPLOY_GUARD_API_TOKEN}" \
            -H "X-Deploy-Operator: ${OPERATOR_ID}" \
            --retry 3 --retry-delay 5 --connect-timeout 10 --max-time 30 \
            -d "{\"approvalId\":\"${APPROVAL_ID}\",\"signature\":\"${!SIGNED_VAR}\"}" 2>>"$DEPLOY_LOG"; then
            log_info "Failed to record attestation ${KEY_NUM} (non-fatal)"
          fi
        fi
      else
        echo "  ❌ Attestation ${KEY_NUM} INVALID — signature mismatch"
        echo "  Bypass: SKIP_ATTESTATION=1 ./scripts/deploy-with-sha.sh (emergency only — document reason)"
        exit 2
      fi
    fi
  done

  if [ "$ATTESTATION_COUNT" -lt 2 ]; then
    if [ "${REQUIRE_DEPLOY_ATTESTATION:-0}" = "1" ]; then
      echo "❌ Deploy requires at least 2 operator attestations (found ${ATTESTATION_COUNT})"
      echo "Setup: export DEPLOY_KEY_1=<key> DEPLOY_ATTESTATION_1=<sig> DEPLOY_KEY_2=<key> DEPLOY_ATTESTATION_2=<sig>"
      echo "Bypass: SKIP_ATTESTATION=1 ./scripts/deploy-with-sha.sh (emergency only — document reason)"
      exit 2
    fi
    echo "⚠️ Deploy attestation audit: ${ATTESTATION_COUNT}/2 signatures verified"
    echo "⚠️ Set REQUIRE_DEPLOY_ATTESTATION=1 to enforce separation-of-duties"
  else
    echo "✅ Attestation passed: ${ATTESTATION_COUNT} operator(s) signed"
  fi
else
  echo "⚠️ SKIP_ATTESTATION=1 — BYPASSING deploy attestation (emergency hotfix)"
  echo "⚠️ Document bypass reason: date, operator, reason, rollback plan"
  echo "⚠️ SOC 2 CC6.1: Re-attest within 24h or next business day"
  # Set defaults for audit payload when skipping attestation
  ATTESTATION_COUNT=0
  OPERATOR_HOST=$(hostname)
  OPERATOR_USER=$(whoami)
  # git diff may fail on first deploy (no origin/main yet) — provide safe defaults.
  if ! DIFF_STAT=$(git -C "$REPO_ROOT" diff --stat origin/main...HEAD 2>>"$DEPLOY_LOG" | tail -1 2>>"$DEPLOY_LOG"); then
    DIFF_STAT="0 files changed"
  fi
  if ! FILES_CHANGED=$(git -C "$REPO_ROOT" diff --name-only origin/main...HEAD 2>>"$DEPLOY_LOG" | wc -l | tr -d ' '); then
    FILES_CHANGED="0"
  fi

  # Record emergency override if Deploy Guard integration enabled
  if [ -n "${DEPLOY_GUARD_API_TOKEN:-}" ]; then
    echo "==> Recording Deploy Guard emergency override"
    # Read reason from environment or prompt? For automation, use SKIP_ATTESTATION_REASON env var
    OVERRIDE_REASON="${SKIP_ATTESTATION_REASON:-Emergency bypass: SKIP_ATTESTATION=1}"
    if ! curl --fail -fsS -X POST "https://sophia-ai-factory.minhlong-rice.workers.dev/api/admin/deploy-guard/override" \
      -H "Content-Type: application/json" \
      -H "X-Deploy-Guard-Token: ${DEPLOY_GUARD_API_TOKEN}" \
      -H "X-Deploy-Operator: ${OPERATOR_USER}" \
      --retry 3 --retry-delay 5 --connect-timeout 10 --max-time 30 \
      -d "{\"commitSha\":\"${COMMIT_SHA}\",\"reason\":\"${OVERRIDE_REASON}\"}" 2>>"$DEPLOY_LOG"; then
      log_info "Failed to record Deploy Guard override (non-fatal)"
    fi
  fi
fi

# ─── Step 0.75: Record deploy audit log entry (SOC 2 immutable audit) ─────────────
# All production deploys must be recorded in raas_audit_logs with hash chain integrity.
# We POST to the internal /api/admin/audit/deploy endpoint which writes the audit entry.
# This is non-fatal: if the endpoint fails, the deploy continues (manual backfill possible).
echo "==> Recording deploy audit log entry"
# Build JSON payload for audit log
AUDIT_PAYLOAD=$(node -e "const fs=require('fs'); const pkg=JSON.parse(fs.readFileSync('package.json','utf8')); const [commit_sha,branch,timestamp,operator_host,operator_user,diff_summary,files_changed]=process.argv.slice(1); var ov=(pkg.dependencies&&pkg.dependencies['@opennextjs/cloudflare'])||''; var om=ov.match(/\^([0-9.]+)/); console.log(JSON.stringify({event:'DEPLOY',commit_sha,branch,timestamp,operator_host,operator_user,diff_summary,files_changed:Number(files_changed),manifest:{commit_sha,branch,timestamp,operator_host,operator_user,diff_summary,files_changed:Number(files_changed),opennext_version:om?om[1]:'unknown',attestation_count:${ATTESTATION_COUNT},skip_attestation:${SKIP_ATTESTATION:-0},skip_tests:${SKIP_TESTS:-0},skip_tsc:${SKIP_TSC:-0}}}));" "$COMMIT_SHA" "$DEPLOY_BRANCH" "$DEPLOYED_AT" "$OPERATOR_HOST" "$OPERATOR_USER" "$DIFF_STAT" "$FILES_CHANGED")
# Fire-and-forget: deploy must not fail if audit endpoint is temporarily unreachable
if ! curl --fail -fsS -X POST "https://sophia-ai-factory.minhlong-rice.workers.dev/api/admin/audit/deploy" \
  -H "Content-Type: application/json" \
  --retry 3 --retry-delay 5 --connect-timeout 10 --max-time 30 \
  -d "$AUDIT_PAYLOAD" 2>>"$DEPLOY_LOG"; then
  log_warn "Deploy audit log POST failed (non-fatal — manual backfill via /admin/audit recommended)"
fi
echo "Deploying SHA $COMMIT_SHORT (branch: $DEPLOY_BRANCH)"
echo "Deployed at: $DEPLOYED_AT"

# ─── Step 0: Generate Supabase migrations manifest (baked into build) ────────
echo "==> generate-supabase-migrations-manifest"
node scripts/generate-supabase-migrations-manifest.mjs


# Snapshot the value that is now in wrangler.toml so Step 4's OpenNext deploy can be
# reverted afterward. This keeps wrangler.toml clean in git and avoids dirty-tree deploys.
WRANGLER_TOML="$APP_DIR/wrangler.toml"
WRANGLER_PRE_DEPLOY_VERSION=""
if [ -f "$WRANGLER_TOML" ] && grep -q 'OPENNEXT_VERSION = "' "$WRANGLER_TOML" 2>>"$DEPLOY_LOG"; then
  WRANGLER_PRE_DEPLOY_VERSION=$(node -e "const fs=require('fs');const f=process.argv[1];const m=fs.readFileSync(f,'utf8').match(/OPENNEXT_VERSION = \"([^\"]*)\"/);process.stdout.write(m?m[1]:'');" "$WRANGLER_TOML")
  [ -n "$WRANGLER_PRE_DEPLOY_VERSION" ] && echo "==> Snapshot OPENNEXT_VERSION=$WRANGLER_PRE_DEPLOY_VERSION for post-deploy restore" || true
fi

# ─── Step 0.5: TypeScript gate (replaces removed ignoreBuildErrors safety) ───
# next.config.ts has `ignoreBuildErrors: true` to dodge an M1 16GB OOM during
# Next's inner typecheck. We MUST run tsc --noEmit externally before next build
# or type errors silently ship to prod. Non-negotiable since TIER-2A reversal.
if [ "${SKIP_TSC:-0}" != "1" ]; then
  echo "==> npm run type-check (TS gate)"
  npm run type-check
else
  echo "⚠️  SKIP_TSC=1 — bypassing TypeScript gate"
fi

# ─── Step 0.6: Test gate (Wave C C-7, 2026-05-22) ────────────────────────────
# Run vitest suite before deploy. CF-direct doctrine removed GitHub Actions CI
# as the test gate, leaving regressions only catchable manually. Skip with
# SKIP_TESTS=1 for emergency hotfixes (documented in deploy log).
if [ "${SKIP_TESTS:-0}" != "1" ]; then
  echo "==> npm test (pre-deploy test gate)"
  npm test
else
  echo "⚠️  SKIP_TESTS=1 — bypassing test gate (emergency hotfix)"
fi

# ─── Step 0.7: Verify commit signatures (Supply Chain Hardening) ───────────────
# Block deploy if any commits since origin/main are not GPG-signed.
if [ "${SKIP_SIGNATURE_CHECK:-0}" != "1" ]; then
  echo "==> verify commit signatures (GPG)"
  node scripts/supply-chain/verify-signed-commits.mjs || {
    echo "❌ Unsigned commits detected — aborting deploy"
    exit 2
  }
else
  echo "⚠️ SKIP_SIGNATURE_CHECK=1 — bypassing commit signature check"
fi

# ─── Step 0.9: Pre-deploy gate (tests, typecheck, secrets, migrations) ────────
# Blocks deploy if critical checks fail. Emergency bypass: SKIP_PRE_DEPLOY_GATE=1
if [ "${SKIP_PRE_DEPLOY_GATE:-0}" != "1" ]; then
  echo "==> pre-deploy gate validation"
  if ! PREVIEW_URL="${PREVIEW_URL:-$PROD_URL}" node scripts/pre-deploy-gate.mjs; then
    echo "❌ Pre-deploy gate failed — aborting deploy"
    echo "Fix the issues above or bypass with SKIP_PRE_DEPLOY_GATE=1 (emergency only)"
    exit 1
  fi
  echo "✅ pre-deploy gate passed"
else
  echo "⚠️ SKIP_PRE_DEPLOY_GATE=1 — bypassing pre-deploy gate"
fi


# ─── Step 1: Next.js build ───────────────────────────────────────────────────
# NEXT_PUBLIC_* vars are baked into the client bundle at build time.
if [ "${SKIP_NEXT_BUILD:-0}" = "1" ]; then
  if [ ! -f .next/BUILD_ID ]; then
    echo "❌ SKIP_NEXT_BUILD=1 but .next/BUILD_ID is missing."
    exit 2
  fi
  echo "⚠️  SKIP_NEXT_BUILD=1 — reusing existing .next build artifact"
else
  echo "==> npm run build"
# SKIP_SENTRY_BUILD=1 suppresses the @sentry/nextjs plugin's source-map upload
# during build (159 .js.map uploads were failing silently on CF Workers).
# Per no-tech doctrine, source-map upload is optional — minified stack traces
# still capture errors via the runtime SDK (sentry.*.config.ts).
SKIP_SENTRY_BUILD=1 SKIP_SYMBOL_UPLOAD=1 npm run build
  # Brief pause to ensure filesystem consistency before subsequent steps
  sleep 5
fi

# ─── Step 1.5: Generate SBOM (Supply Chain Hardening) ──────────────────────
# Create CycloneDX SBOM for traceability. Upload to R2 after deploy succeeds.
if [ "${SKIP_SBOM:-0}" != "1" ]; then
  echo "==> generate SBOM (supply-chain hardening)"
 npm run sbom || echo "⚠️  SBOM generation skipped (non-fatal)"
  echo "⚠️ SKIP_SBOM=1 — skipping SBOM generation"
fi

# ─── Step 1.5: Strip client-only bloat from SSR chunks ──────────────────────
# Turbopack leaks full client-only libraries (recharts, html2canvas, framer-motion,
# sentry-sdk, etc.) into SSR chunks. Replace them with stubs BEFORE OpenNext's
# esbuild bundles everything into handler.mjs. Without this, the final worker.js
# gzip exceeds the CF Workers 10 MiB limit. Added 2026-05-24.
# IMPORTANT: strip runs AFTER fix-instrumentation-standalone (which creates
# .next/standalone/) so both .next/server/ and .next/standalone/ get stripped.

# ─── Step 2: OpenNext + instrumentation fixes ────────────────────────────────
echo "==> ensure instrumentation in standalone"

# Wait for a file (or glob pattern) to appear after build (filesystem consistency fix).
# Uses a for loop with unquoted glob expansion so patterns like "instrumentation_ts_*"
# are matched correctly. Without quotes, the shell expands the glob to matching files,
# or to the literal string if nullglob is unset (default) and nothing matches.
# shellcheck disable=SC2144  # Intentional: glob expansion for pattern matching.
wait_for_file() {
  local file="$1"
  local max_wait="${2:-15}"
  local elapsed=0
  while [ $elapsed -lt "$max_wait" ]; do
    for f in $file; do
      if [ -f "$f" ]; then
        return 0
      fi
    done
    sleep 1
    elapsed=$((elapsed+1))
  done
  return 1
}

# Copy instrumentation files from .next/server to .next/standalone/.next/server
# This is needed because Next.js standalone output does not include instrumentation.js
# SKIP: instrumentation uses OTEL which requires Node.js builtins unavailable in Cloudflare Workers.
# The instrumentation.ts register hook detects Workers and returns early, but the module
# still gets bundled and causes "ReferenceError: __import_unsupported is not defined".
# We create an empty stub file to satisfy OpenNext's copyTracedFiles, which expects it to exist.
mkdir -p ".next/standalone/.next/server/chunks"
echo "  Creating empty instrumentation stub (OTEL incompatible with Workers)"
# Create empty instrumentation.js to satisfy OpenNext's copyTracedFiles
echo "// Instrumentation disabled in Cloudflare Workers (OTEL requires Node.js builtins)" > ".next/standalone/.next/server/instrumentation.js"
echo "  Created instrumentation.js stub"
# Create empty instrumentation.js.map
echo "{}" > ".next/standalone/.next/server/instrumentation.js.map"
echo "  Created instrumentation.js.map stub"

assert_intact_next_chunks() {
  local bad_found=0
  local dir
  for dir in ".next/server/chunks" ".next/standalone/.next/server/chunks"; do
    if [ -d "$dir" ]; then
      while IFS= read -r -d '' f; do
        local size
        size=$(wc -c < "$f" | tr -d ' ')
        if [ "$size" -le 32 ]; then
          echo "❌ Corrupted/truncated SSR chunk detected (${size} bytes): $f" >&2
          bad_found=1
        elif [ "$size" -le 64 ] && [ "$(tr -d '[:space:]' < "$f")" = "module.exports=[];" ]; then
          echo "❌ Stubbed SSR chunk detected (${size} bytes): $f" >&2
          bad_found=1
        fi
      done < <(find "$dir" -name "*.js" -type f -print0 2>/dev/null)
    fi
  done

  if [ "$bad_found" -ne 0 ]; then
    echo "❌ Aborting deploy: .next contains truncated or stubbed JS chunks (<= 32 bytes)." >&2
    echo "👉 Run a clean build first: rm -rf .next && npm run build" >&2
    exit 2
  fi
}

echo "==> verify .next server chunks integrity"
assert_intact_next_chunks

echo "==> patch opennext d3 stubs (export named symbols for esbuild)"
bash scripts/patch-opennext-d3-stubs.sh
echo "==> opennextjs/cloudflare build"
npx @opennextjs/cloudflare build --skipNextBuild --noMinify

echo "==> inject-scheduled-handler"
node scripts/inject-scheduled-handler.mjs

# ─── Step 2.5: Strip bloat from OpenNext output (post-build) ─────────────────
# OpenNext bundles from .next/standalone/ which already has stripped chunks.
# However, esbuild may still include full library code in non-SSR chunks.
# Strip heavy libs from the final .open-next/ output before deploy.
# ─── Step 2.5: Post-build strip on OpenNext output ──────────────────────────
# OpenNext bundles .next/standalone into .open-next/server-functions/default/.
# Strip heavy client-only libs from the bundled handler AFTER OpenNext build
# but BEFORE deploy. This reduces the final worker size.
echo "==> strip-ssr-bloat (post-opennext)"
# Try post-opennext mode first; fall back to default mode if --post-opennext flag not supported.
if ! bash scripts/strip-ssr-bloat.sh --post-opennext 2>>"$DEPLOY_LOG"; then
  log_info "strip-ssr-bloat --post-opennext not supported, falling back to default mode"
  bash scripts/strip-ssr-bloat.sh
fi

# ─── Step 3b: Pre-deploy E2E smoke (opt-in, Phase 03 Track C) ───────────────
# Gate: RUN_PREDEPLOY_E2E=1 ./scripts/deploy-with-sha.sh
# Runs the @smoke suite against a running local dev server (must be already up
# on http://localhost:3000). Disabled by default so existing deploy flow is
# unchanged for operators who have not started a local server.
if [ "${RUN_PREDEPLOY_E2E:-0}" = "1" ]; then
  echo "[deploy] Pre-deploy E2E smoke (localhost:3000)..."
  PLAYWRIGHT_TEST_BASE_URL=http://localhost:3000 npx playwright test --grep "@smoke" || {
    echo "[deploy] ❌ Pre-deploy smoke FAILED — aborting deploy"
    exit 3
  }
  echo "[deploy] ✅ Pre-deploy smoke passed"
fi

# ─── Step 3.7: Apply D1 migrations changed since previous-live SHA ─────────
# SHA/HTTP green is not enough when a deploy includes new D1 migrations. Use
# the live SHA captured before this deploy so multi-commit deploys cannot miss
# migrations that were not in HEAD~1. Apply before replacing the worker so new
# code does not run against an old schema. Emergency bypass: SKIP_D1_MIGRATIONS=1.
if [ "${SKIP_D1_MIGRATIONS:-0}" != "1" ]; then
  if [ -n "$PREVIOUS_LIVE_SHA" ] && git -C "$REPO_ROOT" rev-parse --verify "$PREVIOUS_LIVE_SHA^{commit}" >/dev/null 2>>"$DEPLOY_LOG"; then
    echo "==> apply D1 migrations changed since previous live SHA ($PREVIOUS_LIVE_SHA)"
    bash scripts/apply-migrations.sh "$PREVIOUS_LIVE_SHA"
  elif [ -n "$PREVIOUS_LIVE_SHA" ]; then
    echo "❌ Previous live SHA $PREVIOUS_LIVE_SHA is not present locally; cannot determine D1 migration range"
    echo "Emergency bypass: SKIP_D1_MIGRATIONS=1 npm run deploy:full (document reason)"
    exit 2
  else
    echo "❌ Previous live SHA unavailable; cannot determine D1 migration range"
    echo "Emergency bypass: SKIP_D1_MIGRATIONS=1 npm run deploy:full (document reason)"
    exit 2
  fi
else
  echo "⚠️ SKIP_D1_MIGRATIONS=1 — bypassing D1 migration apply"
fi

# ─── Step 4: Deploy ─────────────────────────────────────────────────────────
# IMPORTANT: explicit `--config wrangler.toml` is required for OpenNext's
# deploy hook (wrangler auto-detects opennext projects and delegates to
# `@opennextjs/cloudflare deploy`, which reads its OWN config via
# retrieveCompiledConfig — without the flag it may miss bindings declared in
# wrangler.toml such as NEXT_TAG_CACHE_D1, BACKUPS_BUCKET, VIDEO_BUCKET).
# Verified Phase 5.1 (2026-05-13): without --config, populate-cache errors
# "No D1 binding NEXT_TAG_CACHE_D1 found"; with --config, all bindings resolve.
echo "==> Capturing pre-deploy Worker Version ID for safe auto-rollback"
PRE_DEPLOY_VERSION_ID=$(npx wrangler deployments list --config wrangler.toml --json 2>>"$DEPLOY_LOG" | node -e "
  let raw = '';
  process.stdin.on('data', c => raw += c);
  process.stdin.on('end', () => {
    try {
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : (parsed.deployments || []);
      const latest = list[list.length - 1] || list[0];
      const vid = latest && latest.versions && latest.versions[0] && latest.versions[0].version_id;
      if (typeof vid === 'string' && vid) process.stdout.write(vid);
    } catch {}
  });
" 2>>"$DEPLOY_LOG" || true)
if [ -n "$PRE_DEPLOY_VERSION_ID" ]; then
  echo "  Pre-deploy Worker Version ID: $PRE_DEPLOY_VERSION_ID"
else
  echo "  ⚠️ Could not determine pre-deploy Worker Version ID (rollback will fall back to default previous version)"
fi

echo "==> OpenNext Cloudflare deploy"
# OpenNext 1.19+ deploys the generated worker from its adapter output.
# Direct wrangler deploy still points at the legacy .open-next/worker.js path.
retry_cf "opennext deploy" env OPEN_NEXT_DEPLOY=true npx wrangler deploy --config wrangler.toml --env "" --upload-source-maps=false

# ── Post-deploy: restore wrangler.toml to pre-inject state ────────────────────
# OpenNext deploy may rewrite OPENNEXT_VERSION. Restore the snapshot we saved
# before Step 4 so the working tree stays clean and wrangler.toml is never
# committed with injected drift.
if [ -n "${WRANGLER_PRE_DEPLOY_VERSION:-}" ] && [ -f "$WRANGLER_TOML" ] && grep -q 'OPENNEXT_VERSION = "' "$WRANGLER_TOML" 2>>"$DEPLOY_LOG"; then
  echo "==> Restoring OPENNEXT_VERSION=$WRANGLER_PRE_DEPLOY_VERSION in wrangler.toml"
  node -e "const fs=require('fs');const f=process.argv[1];const v=process.argv[2];const src=fs.readFileSync(f,'utf8');fs.writeFileSync(f,src.replace(/OPENNEXT_VERSION = \"[^\"]*\"/,'OPENNEXT_VERSION = \"'+v+'\"'));" "$WRANGLER_TOML" "$WRANGLER_PRE_DEPLOY_VERSION"
  if [ -n "${REPO_ROOT:-}" ] && [ -d "$REPO_ROOT/.git" ]; then
    if git -C "$REPO_ROOT" diff --quiet -- "$WRANGLER_TOML"; then
      echo "✅ wrangler.toml restore verified: tree is clean"
    else
      echo "⚠️ wrangler.toml still dirty after restore — manual check recommended"
    fi
  fi
fi

# ─── Step 4.5: Upload SBOM to R2 ───────────────────────────────────────────────
# Store SBOM in BACKUPS_BUCKET for supply chain artifacts.
if [ "${SKIP_SBOM:-0}" != "1" ]; then
  echo "==> upload SBOM to R2"
  # Use nullglob to handle case where no SBOM files exist (glob expands to empty).
  SBOM_FILE=""
  shopt -s nullglob
  sbom_files=(.sbom/sbom-*.json)
  # Filenames are controlled (sbom-*.json) so non-alphanumeric chars not a concern.
  # shellcheck disable=SC2012
  if [ ${#sbom_files[@]} -gt 0 ]; then
    SBOM_FILE=$(ls -t "${sbom_files[@]}" 2>>"$DEPLOY_LOG" | head -1)
  fi
  shopt -u nullglob
  if [ -n "$SBOM_FILE" ] && [ -f "$SBOM_FILE" ]; then
    SBOM_KEY="sbom/$(basename "$SBOM_FILE")"
 echo " Uploading $SBOM_FILE → s3://${BACKUPS_BUCKET:-}/$SBOM_KEY"
 if [ -n "${BACKUPS_BUCKET:-}" ]; then
   if ! npx wrangler r2 object put "$BACKUPS_BUCKET" --key "$SBOM_KEY" --file="$SBOM_FILE" --remote 2>>"$DEPLOY_LOG"; then
     log_warn "SBOM upload to R2 failed (non-fatal)"
   fi
   echo " ✅ SBOM uploaded"
 else
   echo "⚠️ BACKUPS_BUCKET not set — SBOM saved locally at $SBOM_FILE"
 fi
  else
    echo "⚠️ SBOM file not found ($SBOM_FILE); skipping upload"
  fi
fi

# ─── Step 4.5: Inject secrets AFTER deploy ──────────────────────────────────
# Secrets are applied at Worker level; setting them after wrangler deploy
# ensures the running worker version resolves the latest values and circumvents versioning errors.
echo "==> Setting Worker secrets (COMMIT_SHA, DEPLOYED_AT, DEPLOY_BRANCH)"
retry_cf "secret put COMMIT_SHA"   bash -c "echo '$COMMIT_SHA' | npx wrangler secret put COMMIT_SHA"
retry_cf "secret put DEPLOYED_AT"  bash -c "echo '$DEPLOYED_AT' | npx wrangler secret put DEPLOYED_AT"
retry_cf "secret put DEPLOY_BRANCH" bash -c "echo '$DEPLOY_BRANCH' | npx wrangler secret put DEPLOY_BRANCH"

# NOTE: no `--env health` propagation here either. `wrangler.toml` uses
# `[[env]]` array-of-tables, so wrangler exposes only indexed environments
# ("0","1"); a named env `health` does not exist. The old non-fatal `if ! ...`
# block only masked that config error. `/api/health` is a self-contained route
# on the main worker; the standalone `sophia-ai-factory-health` worker
# (wrangler.health.toml) is not deployed by this script and has no consumer.
# The three fail-loud `secret put` calls above remain the metadata contract.
# Regression guard: scripts/__tests__/deploy-env-consistency.test.ts

# ─── Step 5: Upload Sentry source maps (fail-fast) ───────────────────────────
# Bakes symbolicated stack traces into prod errors. Script gracefully skips
# when SENTRY_AUTH_TOKEN is unset. Failure here will fail the deploy — we
# want fail-fast on Sentry upload issues to maintain observability guarantees.
if [ -x scripts/ci/sentry-upload-sourcemaps.sh ]; then
  echo "==> sentry-upload-sourcemaps"
  bash scripts/ci/sentry-upload-sourcemaps.sh

# Post-deploy probe: verify release exists with artifacts (skip if SENTRY_ORG/SENTRY_PROJECT unset)
if [ -n "${SENTRY_ORG:-}" ] && [ -n "${SENTRY_PROJECT:-}" ]; then
RELEASE="${SENTRY_RELEASE:-$COMMIT_SHORT}"
if npx @sentry/cli releases info "$RELEASE" --org "$SENTRY_ORG" --project "$SENTRY_PROJECT" >/dev/null 2>>"$DEPLOY_LOG"; then
echo "✅ Sentry release $RELEASE verified"
else
echo "❌ Sentry release $RELEASE not found or missing artifacts"
exit 2
fi
else
echo "⚠️ SENTRY_ORG/SENTRY_PROJECT not set — skipping Sentry release verification (sourcemaps optional per no-tech doctrine)"
fi

fi
trigger_auto_rollback() {
  local reason="$1"
  if [ "${SKIP_AUTO_ROLLBACK:-0}" = "1" ]; then
    echo "⚠️ SKIP_AUTO_ROLLBACK=1 — skipping automatic wrangler rollback (${reason})"
    return 0
  fi
  echo "🔄 Triggering automatic wrangler rollback: ${reason}"
  if [ -n "${PRE_DEPLOY_VERSION_ID:-}" ]; then
    npx wrangler rollback --config wrangler.toml --yes --message "Auto-rollback: post-deploy SSR smoke failed for $COMMIT_SHORT" "$PRE_DEPLOY_VERSION_ID" || \
      log_error "Automatic wrangler rollback command failed — manual intervention required!"
  else
    npx wrangler rollback --config wrangler.toml --yes --message "Auto-rollback: post-deploy SSR smoke failed for $COMMIT_SHORT" || \
      log_error "Automatic wrangler rollback command failed — manual intervention required!"
  fi
}

# ─── Step 5.2: Mandatory live deploy verification ──────────────────────────
# HTTP 200 alone can be a stale worker. /api/version must expose the exact
# COMMIT_SHA secret injected above before this deploy can be reported GREEN.
echo "==> verify deployed SHA via $VERIFY_VERSION_URL"
if ! verify_deploy_sha "$VERIFY_VERSION_URL" "$COMMIT_SHORT" 12; then
  trigger_auto_rollback "verify_deploy_sha failed for $COMMIT_SHORT"
  exit 2
fi

verify_ssr_endpoint() {
  local route="$1"
  local tmp_body
  tmp_body=$(mktemp)
  local status
  status=$(curl -sS --connect-timeout 10 --max-time 30 -o "$tmp_body" -w "%{http_code}" "${PROD_URL}${route}" 2>>"$DEPLOY_LOG" || true)
  status="${status:-000}"
  if [ "$status" != "200" ]; then
    rm -f "$tmp_body"
    echo "❌ Production SSR check failed: ${route} → HTTP ${status} (expected 200)"
    return 1
  fi
  if grep -qE 'Internal Server Error|id="__next_error__"' "$tmp_body"; then
    rm -f "$tmp_body"
    echo "❌ Production SSR check failed: ${route} returned HTTP 200 with SSR error shell"
    return 1
  fi
  rm -f "$tmp_body"
  echo "✅ Production SSR: ${route} → HTTP 200"
  return 0
}

echo "==> verify production HTTP via specific endpoints"
# Verify /api/health (must be 200) — stale-worker guard; does NOT follow redirects
if ! HTTP_STATUS=$(fetch_status "$PROD_URL/api/health" 2>>"$DEPLOY_LOG"); then
  echo "❌ Production HTTP check failed: /api/health curl error (see deploy log)"
  trigger_auto_rollback "/api/health curl error"
  exit 2
fi
if [ "$HTTP_STATUS" != "200" ]; then
  echo "❌ Production HTTP check failed: /api/health → ${HTTP_STATUS}"
  trigger_auto_rollback "/api/health returned ${HTTP_STATUS}"
  exit 2
fi
# Verify /login (200, 302, 307, or 308 middleware locale redirect) — does NOT follow redirects
LOGIN_STATUS=$(curl -sS --connect-timeout 10 --max-time 30 -o /dev/null -w "%{http_code}" "$PROD_URL/login" 2>>"$DEPLOY_LOG" || true)
LOGIN_STATUS="${LOGIN_STATUS:-000}"
if [ "$LOGIN_STATUS" != "200" ] && [ "$LOGIN_STATUS" != "302" ] && [ "$LOGIN_STATUS" != "307" ] && [ "$LOGIN_STATUS" != "308" ]; then
  echo "❌ Production HTTP check failed: /login → ${LOGIN_STATUS} (expected 200, 302, 307, or 308)"
  trigger_auto_rollback "/login returned ${LOGIN_STATUS}"
  exit 2
fi
echo "✅ Production HTTP: /api/health → ${HTTP_STATUS}, /login → ${LOGIN_STATUS}"

for SSR_ROUTE in /vi/login /en/login /vi/guide; do
  if ! verify_ssr_endpoint "$SSR_ROUTE"; then
    trigger_auto_rollback "SSR probe failed for ${SSR_ROUTE}"
    exit 2
  fi
done

# ─── Step 5.7: Fail-closed post-deploy smoke (health + version + SSR) ─────────
# Runs full post-deploy smoke checks; write report if SMOKE_REPORT_PATH set.
# Bypass: SKIP_SMOKE_TEST=1
if [ "${SKIP_SMOKE_TEST:-0}" != "1" ]; then
  echo "==> post-deploy smoke checks"
  SMOKE_OUTPUT="${SMOKE_REPORT_PATH:-}"
  if node scripts/post-deploy-smoke.mjs "$PROD_URL" "$COMMIT_SHORT" "$SMOKE_OUTPUT"; then
    echo "✅ post-deploy smoke passed"
  else
    echo "❌ post-deploy smoke FAILED — triggering automatic rollback"
    trigger_auto_rollback "post-deploy-smoke.mjs failed"
    exit 2
  fi
else
  echo "⚠️ SKIP_SMOKE_TEST=1 — skipping post-deploy smoke"
fi

echo ""
echo "Deploy complete."
echo "Verified: $VERIFY_VERSION_URL shortSha == $COMMIT_SHORT"

# ─── Step 5.4: Optional MASTER ZAi release notification (non-fatal) ──────────
if [ "${NOTIFY_MASTERS_NOW:-0}" = "1" ] && [ -n "${CRON_SECRET:-}" ]; then
  echo "==> POST ${PROD_URL}/api/admin/zai-release-notify (non-fatal)"
  curl --fail -fsS -X POST "${PROD_URL}/api/admin/zai-release-notify" \
    -H "Authorization: Bearer ${CRON_SECRET}" \
    -H "Content-Type: application/json" \
    --connect-timeout 10 --max-time 20 \
    -d '{"forceImmediate":true}' || \
    echo "warn: non-fatal master release notify skipped"
fi

# ─── Step 5.5: Mirror push to gitlab (non-fatal, Wave C P2-5, 2026-05-22) ────
# Best-effort mirror. Local doctrine docs `git push gitlab main` as a manual
# step; auto-pushing here removes operator drift. Non-fatal: a failed mirror
# (network/auth) MUST NOT fail the deploy because the worker is already live.
if git -C "$REPO_ROOT" remote get-url gitlab >/dev/null 2>>"$DEPLOY_LOG"; then
  echo "==> git push gitlab $DEPLOY_BRANCH (non-fatal mirror)"
  git -C "$REPO_ROOT" push gitlab "$DEPLOY_BRANCH" || \
    echo "warn: gitlab mirror push failed (non-fatal; deploy already live)"
fi

# ─── Step 6: Post-deploy E2E smoke (opt-in, Phase 03 Track C) ───────────────
# Gate: RUN_POSTDEPLOY_E2E=1 ./scripts/deploy-with-sha.sh
# Runs the @smoke suite against PROD after the SHA already verified above.
# SOPHIA_EXPECTED_SHA is passed so the version test asserts the exact new SHA.
# If smoke fails the worker is live but smoke found a regression — operator
# MUST decide rollback manually (see sophia-deploy-verify.md §Rollback).
if [ "${RUN_POSTDEPLOY_E2E:-0}" = "1" ]; then
  echo "[deploy] Post-deploy smoke vs $PROD_URL..."
  LOCAL_SHA=$(git -C "$REPO_ROOT" rev-parse HEAD | cut -c1-8)
  PLAYWRIGHT_TEST_BASE_URL="$PROD_URL" SOPHIA_EXPECTED_SHA="$LOCAL_SHA" \
    npx playwright test --grep "@smoke" || {
      echo "[deploy] ❌ Post-deploy smoke FAILED (DEPLOY MAY NEED ROLLBACK — see sophia-deploy-verify.md)"
      exit 4
    }
  echo "[deploy] ✅ Post-deploy smoke passed"
fi


