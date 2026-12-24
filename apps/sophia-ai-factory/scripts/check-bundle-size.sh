#!/usr/bin/env bash
# check-bundle-size.sh — CF Workers bundle size guard
# Thresholds: WARN at 9.5 MiB compressed, FAIL at 10.0 MiB compressed (CF limit)
# Exit code: 0 = OK/WARN, 1 = FAIL

set -euo pipefail

HANDLER_FILE=".open-next/server-functions/default/handler.mjs"
ENTRY_WORKER_FILE=".open-next/worker.js"
WARN_MB=9.5
FAIL_MB=10.0
WARN_BYTES=9961472   # 9.5 * 1048576
FAIL_BYTES=10485760  # 10.0 * 1048576

if [ ! -f "$HANDLER_FILE" ]; then
  echo "⚠️  Bundle file not found: $HANDLER_FILE (run npm run build first)"
  exit 0
fi

# Compute gzipped size in exact bytes and binary MiB (1048576 bytes = 1 MiB)
HANDLER_GZIP_BYTES=$(gzip -c "$HANDLER_FILE" | wc -c | tr -d ' ')
HANDLER_GZIP_MB=$(LC_ALL=C awk -v bytes="$HANDLER_GZIP_BYTES" 'BEGIN { printf "%.2f", bytes / 1048576 }')

COMBINED_GZIP_BYTES="$HANDLER_GZIP_BYTES"
COMBINED_GZIP_MB="$HANDLER_GZIP_MB"
WORKER_GZIP_MB=""

if [ -f "$ENTRY_WORKER_FILE" ]; then
  WORKER_GZIP_BYTES=$(gzip -c "$ENTRY_WORKER_FILE" | wc -c | tr -d ' ')
  WORKER_GZIP_MB=$(LC_ALL=C awk -v bytes="$WORKER_GZIP_BYTES" 'BEGIN { printf "%.2f", bytes / 1048576 }')
  COMBINED_GZIP_BYTES=$((HANDLER_GZIP_BYTES + WORKER_GZIP_BYTES))
  COMBINED_GZIP_MB=$(LC_ALL=C awk -v bytes="$COMBINED_GZIP_BYTES" 'BEGIN { printf "%.2f", bytes / 1048576 }')
  echo "ℹ️  Bundle telemetry: handler.mjs=${HANDLER_GZIP_MB} MiB gzip | worker.js=${WORKER_GZIP_MB} MiB gzip | combined=${COMBINED_GZIP_MB} MiB gzip (limit ${FAIL_MB} MiB)"
else
  echo "ℹ️  Bundle telemetry: handler.mjs=${HANDLER_GZIP_MB} MiB gzip (worker.js absent; limit ${FAIL_MB} MiB)"
fi

if (( HANDLER_GZIP_BYTES >= FAIL_BYTES )); then
  echo "❌ Bundle: handler.mjs ${HANDLER_GZIP_MB} MiB gzip (combined ${COMBINED_GZIP_MB} MiB) — EXCEEDED CF ${FAIL_MB} MiB limit!"
  exit 1
elif (( HANDLER_GZIP_BYTES >= WARN_BYTES )) || (( COMBINED_GZIP_BYTES >= WARN_BYTES )); then
  echo "⚠️  Bundle: handler.mjs ${HANDLER_GZIP_MB} MiB gzip (combined ${COMBINED_GZIP_MB} MiB) — APPROACHING LIMIT (${FAIL_MB} MiB)"
  exit 0
else
  echo "✅ Bundle: handler.mjs ${HANDLER_GZIP_MB} MiB gzip (combined ${COMBINED_GZIP_MB} MiB; limit ${FAIL_MB} MiB)"
  exit 0
fi
