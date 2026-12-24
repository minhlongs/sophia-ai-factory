#!/usr/bin/env bash
# Gate 9 — Sun Tzu SOP Business Loop (D1 SQLite end-to-end + anti-fabrication guards)
# Sources: scripts/harness/lib/gates.sh
# Evidence: plans/evidence/business-loop.log

set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HARNESS_LIB="$SCRIPT_DIR/../lib/gates.sh"
source "$HARNESS_LIB"

gate_register "business-loop"

cd "$APP_DIR"
START_MS=$(python3 -c 'import time; print(int(time.time()*1000))' 2>/dev/null || echo "0")

GATE_EXIT=0
LOG_FILE="$EVIDENCE_DIR/business-loop.log"
: > "$LOG_FILE"

{
  echo "=== Gate 09a: Anti-fabrication & fail-closed static guards ==="
  FAIL_GUARD=0

  if grep -rn "recordCount \* 100" src/ --include="*.ts" --exclude="*.test.ts" --exclude-dir="__tests__" >/dev/null 2>&1; then
    echo "FAIL: fabricated 'recordCount * 100' found in production source"
    FAIL_GUARD=1
  fi

  if grep -rn "Math\.max(attribution\.clicks, attribution\.conversions)" src/ --include="*.ts" --exclude="*.test.ts" --exclude-dir="__tests__" >/dev/null 2>&1; then
    echo "FAIL: fabricated views from clicks/conversions found in production source"
    FAIL_GUARD=1
  fi

  if grep -rn "forceTier2Override" src/forest/ src/seed/inngest/ --include="*.ts" --exclude="*.test.ts" --exclude-dir="__tests__" >/dev/null 2>&1; then
    echo "FAIL: forceTier2Override bypass found in event payload or dispatcher source"
    FAIL_GUARD=1
  fi

  if grep -rn "scheduleSyndicationJob\|publishVideoJob" src/ --include="*.ts" --exclude="*.test.ts" --exclude-dir="__tests__" >/dev/null 2>&1; then
    echo "FAIL: dead unregistered syndication job found in production source"
    FAIL_GUARD=1
  fi

  if grep -rn "default('sophia_partner')\|affiliateCode = 'sophia_partner'" src/ --include="*.ts" --exclude="*.test.ts" --exclude-dir="__tests__" >/dev/null 2>&1; then
    echo "FAIL: hardcoded sophia_partner affiliateCode fallback found in production source"
    FAIL_GUARD=1
  fi

  if [ "$FAIL_GUARD" -ne 0 ]; then
    exit 1
  fi
  echo "PASS: static business-loop guards clean"

  echo ""
  echo "=== Gate 09b: D1 SQLite end-to-end business-loop integration test ==="
  npx vitest run src/__tests__/suntzu-business-loop-gate09.sqlite.test.ts
} > "$LOG_FILE" 2>&1 || GATE_EXIT=$?

END_MS=$(python3 -c 'import time; print(int(time.time()*1000))' 2>/dev/null || echo "0")
DURATION=$(( END_MS - START_MS ))

if [ "$GATE_EXIT" -eq 0 ]; then
  gate_run "business-loop" "$DURATION" '{"suite":"suntzu-business-loop-gate09"}' "false"
else
  cat "$LOG_FILE"
  gate_fail "business-loop" "$DURATION" '{"suite":"suntzu-business-loop-gate09"}' "false"
fi

gate_summary
exit $GATE_EXIT
