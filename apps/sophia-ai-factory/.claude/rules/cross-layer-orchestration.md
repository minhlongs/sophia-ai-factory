# Cross-Layer Orchestration Rule

> Exception policy for `seed → tree → forest → land`. Violations are enforced mechanically by `bash scripts/check-layer-boundaries.sh` (`npm run check:boundaries`).

## Single Allowed Exception

**`forest → land` orchestration (one-way only)** — e.g., Inngest/cron/quota jobs in `forest/` dispatching business workflows in `land/` (`dunning-handler` → `dunning-state-machine`, `quota-enforcer` → `usage-aggregator`, `conversion-to-ledger` → `commission-ledger`).

## Forbidden Directions

- `seed → tree/forest/land` (foundational layer stays domain-agnostic)
- `tree → forest` or `tree → land` (reusable domain logic never depends on orchestrators or business workflows)
- `land → forest` (creates circular dependency)

## Placement & Remediation

- Needs both `forest` and `land` logic → place in `forest` (natural orchestration boundary).
- Shared across 2+ domains or duplicated between `forest`/`land` → extract to `seed` (primitive) or `tree` (reusable domain).
- If `land/X` imports `forest/Y`: move pure data/util to `seed`, or invert orchestration so `forest` calls `land` via event/Inngest.
