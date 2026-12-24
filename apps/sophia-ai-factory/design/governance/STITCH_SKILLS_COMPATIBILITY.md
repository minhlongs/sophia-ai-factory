# Stitch Skills Compatibility Contract (Project-Scoped)

> **Status:** ACTIVE — Project-Scoped Compatibility Integration (Candidate-Evidence-Only)
> **Upstream Pinned Commit:** `73941662988b4a04752ad0fe9f44d6a29a42bd3f` (`google-labs-code/stitch-skills`)
> **License Attribution:** Apache-2.0 — Portions of the compatibility methodology and TSX structural validation concepts are adapted from Google Labs `stitch-skills` (Copyright Google LLC, licensed under the Apache License, Version 2.0).
> **Authority Order:** Subordinate to `DESIGN_DNA.md` (`DS-MKT-01`, `2.0.0-FE-R06.1`), `APPROVAL_MANIFEST.json`, `ROUTE_SCREEN_MAP.json`, and verified Functional DNA.

---

## 1. Scope & Non-Authority Guarantee

This integration enables project-scoped AST structural validation and loopback-only capture verification for Sophia AI Factory Stitch TSX components **without** installing global skills, adding external dependencies, mutating Stitch artifacts, changing MCP configuration, or introducing a competing Design OS.

- **Candidate-Evidence-Only:** Every output from `scripts/validate-stitch-tsx.mjs` carries `verification_scope: "AST_STRUCTURAL_EVIDENCE_ONLY_NOT_BEHAVIORAL_OR_VISUAL_PARITY"`.
- **No Parity Claim:** Passing AST validation proves syntactic and static hygiene only. It **never** claims behavioral parity, authenticated flow correctness, or visual fidelity against approved Stitch exports.
- **Dual Inheritance Lock Preserved:**
  - `VISUAL AUTHORITY = APPROVED STITCH` (`APPROVAL_MANIFEST.json` SHA-256 `78abcaab4c9095a14c93c12ae25885095616e20909fc30df933f714559611bc1`).
  - `FUNCTIONAL AUTHORITY = VERIFIED EXISTING CONTRACTS` (D1 loaders, Server Actions, auth/session, RBAC, Pilot isolation, i18n, SEO).

---

## 2. Kongming Conditions (C1–C3 — Mandatory Enforcement)

### C1 — Candidate-Evidence-Only & Non-Authority Boundary
- Compatibility tooling MUST emit explicit non-authority metadata (`AST_STRUCTURAL_EVIDENCE_ONLY_NOT_BEHAVIORAL_OR_VISUAL_PARITY`).
- It MUST NOT auto-approve routes, mutate `APPROVAL_MANIFEST.json`, or override `DESIGN_DNA.md` / `ROUTE_SCREEN_MAP.json`.
- Independent QC (Kongming) remains required for behavioral and visual acceptance.

### C2 — Loopback-Only Capture & Output Path Containment
- Any local visual capture or verification harness MUST restrict:
  1. **Primary navigation URL** to loopback hosts only (`127.0.0.1`, `localhost`, `[::1]`) over `http:` or `https:`.
  2. **Redirect chain targets** to loopback hosts only (no off-host 301/302/307/308 redirects).
  3. **Subresource requests** (scripts, stylesheets, fonts, images, XHR/fetch) to loopback hosts or `data:` / `blob:` URIs only — blocking external network calls during deterministic capture.
  4. **Output file paths** to resolve strictly inside the repository's whitelisted evidence root (rejecting `..` path traversal, null bytes, and escapes outside the allowed root).

### C3 — Zero External Dependencies & Zero Global Mutation
- Use **only** existing pinned repository dependencies (`typescript` compiler API for AST parsing, `vitest` for tests).
- **Prohibited:**
  - Global skill installation (`~/.claude/skills` or global npm installs).
  - External dependency additions in `package.json` or lockfile mutations.
  - Stitch artifact mutations under `design/stitch/`.
  - MCP configuration changes.
  - Any competing Design OS or token authority.

---

## 3. Deterministic Validator & Tests

- **AST & Loopback Validator:** `apps/sophia-ai-factory/scripts/validate-stitch-tsx.mjs`
- **Targeted Positive & Negative Tests:** `apps/sophia-ai-factory/scripts/__tests__/validate-stitch-tsx.test.mts`

Run locally from `apps/sophia-ai-factory/`:

```bash
node scripts/validate-stitch-tsx.mjs src/components/stitch/v2
npx vitest run scripts/__tests__/validate-stitch-tsx.test.mts
```
