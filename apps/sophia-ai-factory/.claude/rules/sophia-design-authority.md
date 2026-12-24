# Sophia Design Authority

> Authoritative source-of-truth order for all design and frontend decisions in Sophia AI Factory.
> Effective: 2026-11-30 (Wave B1 — SadecBloom Global Design Law & Stitch Authority Lock).

## Authority Order (highest to lowest)

1. **Founder-approved product scope** + non-negotiable security, WCAG 2.2 AA accessibility, Protected Flows (Setup Wizard, Telegram Bot, NOWPayments/PayOS), Pilot fail-closed isolation, RBAC, BYOK, workspace isolation, and data-integrity constraints.

2. **Canonical Global Design Law** — SadecBloom `f1554161` `Category A — UNIVERSAL_OPC_LAW` only, preserving Sophia's dark-default polarity (`Cinema Dark Room` `#090A10` × `Executive Studio Ivory` `#F8F9FC`) and tenant `WhiteLabelThemeStyle` subject to automated WCAG 2.2 AA contrast checks.

3. **Founder-approved Sophia Stitch references & Founder Design Decisions (FDD-01..FDD-04)** — recorded exclusively in `FOUNDER_STITCH_APPROVAL_REGISTER.md` with human approver sign-off, approval date, and exact HTML/PNG SHA-256 bindings.

4. **Locked 3-layer semantic tokens & approved component contracts** — `--md-ref-*` → `--md-sys-*` (via CSS `color-mix(in oklab, ...)` supporting `WhiteLabelThemeStyle`) → `--sophia-*`. Whitelisted artifact roots: `apps/sophia-ai-factory/design/stitch/` and `src/seed/design-tokens/`.

5. **Application implementation (`src/app/globals.css` and UI components)** — `globals.css` implements the locked token layers and can **no longer** independently override Founder-approved Stitch visual authority.

## Canonical Typography & Dual-Theme Polarity

- **Product UI & Display (`--font-sans` / `--font-display`)**: `Google Sans Flex` (variable axes `[ROND, opsz, slnt, wdth, wght]`; Vietnamese line-height `>= 1.32` Display/Headline, `>= 1.40` Title/Label; `lining-nums tabular-nums` for telemetry/metrics).
- **Technical / Code Readouts (`--font-mono`)**: `JetBrains Mono`.
- **Legacy / Non-Canonical Fonts**: Never introduce `Plus Jakarta Sans`, `Space Grotesk`, `Satoshi`, or `Instrument Serif`.
- **Dual-Theme Surfaces**:
  - `.dark` (**Cinema Dark Room**, default first-visit theme): surface `#090A10`, Indigo primary `#6366F1`, Amber highlight `#F59E0B`.
  - `:root` (**Executive Studio Ivory**): surface `#F8F9FC`, Indigo primary `#4338CA`, Amber highlight `#B45309`.

## Integrity vs. Approval Separation

- **Checksums != Approval**: `EVIDENCE_MANIFEST_SHA256.json` proves disk byte integrity only (`INTEGRITY_ONLY_NOT_APPROVAL`).
- **Human-Only Sign-Off**: Agents must never self-approve Stitch exports. Every unlocked route group must reference a Founder-signed entry (`APPROVE` or `DIRECTION_APPROVED_IMPLEMENTATION_HOLD` for Wave B foundation) in `FOUNDER_STITCH_APPROVAL_REGISTER.md`.
- **Stitch Skills Compatibility (Candidate-Evidence-Only)**: Project-scoped TSX AST and loopback-only capture rules live in `apps/sophia-ai-factory/design/governance/STITCH_SKILLS_COMPATIBILITY.md` and `apps/sophia-ai-factory/scripts/validate-stitch-tsx.mjs` (pinned upstream `73941662988b4a04752ad0fe9f44d6a29a42bd3f`, Apache-2.0). AST validation never claims behavioral or visual parity and remains strictly subordinate to this Authority Order.

## 15-Archetype-to-43-Route Slot Grammar

- **Allowed without re-approval**: Bilingual VN+EN copy length variations, server-entitled row/column counts, real D1 data states, hiding unauthorized CTAs per `ShellAccessEnvelope`.
- **Forbidden without a new Stitch export or explicit Founder exception**: Changing pane topology, card anatomy, navigation rail/bar structure, or Layer 2/3 semantic tokens.

## Prohibited Operations

- **`--design-system` / `--persist` flags in `ui-ux-pro-max`**: Forbidden in this repo.
- **Ad-hoc `design-system/` directories outside whitelisted roots**: Forbidden.
- **Silent dead buttons**: Every async CTA must render all 4 states visibly adjacent to the control (`Idle >= 44px`, `Loading`, `Success`, inline `role="alert"` `Error`).
- **Fake realtime / fake revenue**: Forbidden (`NO_FAKE_REALTIME = TRUE`, `NO_FAKE_REVENUE = TRUE`).
