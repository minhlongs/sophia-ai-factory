# Zen Design OS V2 — Unconditional Bootstrap (Sophia AI Factory)

> Loaded unconditionally at repository root for every session, BEFORE opening application source files or generating any Google Stitch screen.

## Mandatory Bootstrap Order (Every Design / UI / Frontend Task)

Before designing, modifying UI, or calling Stitch, you **MUST** load:
1. `apps/sophia-ai-factory/design/governance/DESIGN_DNA.md` — Canonical `DS-MKT-01` Project Design DNA (`2.0.0-FE-R06.1`).
2. `apps/sophia-ai-factory/design/governance/EXPERIENCE_RULES.md` — Experience layer rules (Marketing, Auth, First Value, Creator/Revenue Workspace, Admin/Founder OS).
3. `apps/sophia-ai-factory/design/governance/APPROVAL_MANIFEST.json` — Immutable 176-variant / 352-file SHA-256 manifest (`78abcaab4c9095a14c93c12ae25885095616e20909fc30df933f714559611bc1`).
4. `apps/sophia-ai-factory/design/governance/ROUTE_SCREEN_MAP.json` — Canonical route-to-screen contract.
5. `apps/sophia-ai-factory/design/stitch/fe-r06-unified-handoff/FE_R07_IMPLEMENTATION_CHECKPOINT.json` — Current implementation checkpoint.
6. `apps/sophia-ai-factory/design/governance/DESIGN_DECISIONS.md` & `DESIGN_ANTI_PATTERNS.md`.
7. `apps/sophia-ai-factory/design/governance/STITCH_SKILLS_COMPATIBILITY.md` — Project-scoped Stitch TSX AST & loopback capture compatibility contract (pinned `73941662988b4a04752ad0fe9f44d6a29a42bd3f`, Apache-2.0, candidate-evidence-only; validator: `apps/sophia-ai-factory/scripts/validate-stitch-tsx.mjs`).

## Deterministic Guard (Fail-Closed for Design Tasks)

Run `node apps/sophia-ai-factory/scripts/validate-design-authority.mjs` before design/UI work.
- Required status: `DESIGN_AUTHORITY_PASS`.
- Any failure (`DESIGN_AUTHORITY_MISSING`, `DESIGN_AUTHORITY_STALE`, `DESIGN_AUTHORITY_CONFLICT`, `DESIGN_ARTIFACT_HASH_MISMATCH`) **blocks design/UI tasks** (unrelated Backend work is not blocked).

## Non-Negotiable Locks (Dual Inheritance Law)

- **VISUAL AUTHORITY = APPROVED STITCH.**
- **FUNCTIONAL AUTHORITY = VERIFIED EXISTING CONTRACTS.**
- **IMPLEMENTATION = LOSSLESS COMPOSITION OF BOTH.**
- **NEW SESSION DOES NOT GRANT NEW DESIGN AUTHORITY.**
- **Typography:** `Google Sans Flex` (UI/Display/KPIs) + `JetBrains Mono` (technical codes/hashes/telemetry only). Never `Plus Jakarta Sans`, `Space Grotesk`, `Satoshi`, or `Instrument Serif`.
- **Dual-Theme:** Cinema Dark Room (`#090A10`, default) × Executive Studio Ivory (`#F8F9FC`). Preserve distinct variant topologies (e.g., M01 Desktop Light 4-card vs Dark 5-card).
- **Copy Clause:** `VISUAL_LAYOUT_ONLY_NO_STITCH_COPY` — never copy placeholder Stitch copy or fake metrics.
- **No Bulk Overwrite / No Static Dumps:** Never bulk-overwrite canonical `page.tsx` routes with static HTML-to-JSX dumps; always preserve Server Actions, D1 loaders, RBAC, i18n, and SEO contracts.
- **No Self-Approval:** Agents never self-approve Stitch artifacts or close their own audit findings.
