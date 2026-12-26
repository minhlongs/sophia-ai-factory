#!/bin/bash
# strip-ssr-bloat.sh — Remove *.map sourcemaps from Next.js / OpenNext build artifacts
# without mutating any .js/.mjs/.cjs runtime chunks.
#
# Bundle size externalization is handled at compile time via next.config.ts
# (serverExternalPackages + turbopack.resolveAlias). Overwriting Turbopack-hashed
# .js chunks post-build destroys valid application modules when hashes match
# substrings (e.g. "d3-"), causing SSR "module factory is not available" 500s.

set -euo pipefail

BUILD_ROOT="${BUILD_ROOT:-.}"
MODE="default"

for arg in "$@"; do
  case "$arg" in
    --post-opennext)
      MODE="post-opennext"
      ;;
  esac
done

echo "Stripping sourcemaps from build artifacts (mode: ${MODE}, root: ${BUILD_ROOT})..."

REMOVED_COUNT=0
for target in "$BUILD_ROOT/.next" "$BUILD_ROOT/.open-next"; do
  if [ -d "$target" ]; then
    count=$({ find "$target" -name "*.map" -type f 2>/dev/null || true; } | wc -l | tr -d ' ')
    if [ "${count:-0}" -gt 0 ]; then
      find "$target" -name "*.map" -type f -delete 2>/dev/null || true
      REMOVED_COUNT=$((REMOVED_COUNT + count))
    fi
  fi
done

echo "Removed ${REMOVED_COUNT} sourcemap file(s); 0 JS chunks modified."
echo "Done."
