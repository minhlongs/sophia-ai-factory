# SOPHIA AI FACTORY — EXPERIENCE-SPECIFIC RULES (G3)

All experience layers inherit `DESIGN_DNA.md` (`DS-MKT-01`, `Google Sans Flex` + `JetBrains Mono`, Cinema Dark Room `#090A10` × Executive Studio Ivory `#F8F9FC`). Do **not** create independent visual languages per experience.

## 1. Marketing (`M01–M12`, 48 variants)
- **Approved Shell:** Public marketing top bar + full-bleed hero + multi-section narrative + footer (Desktop); compact top bar + `m01-mob-bottom-nav` (Mobile).
- **Layout Grid:** Preserve per-variant topology (e.g., M01 Desktop Light `md:grid-cols-4` 4-card vs M01 Desktop Dark `md:grid-cols-5` 5-card).
- **Copy & Truthfulness:** Strictly `VISUAL_LAYOUT_ONLY_NO_STITCH_COPY`. Zero banned claims (`SOC 2`, `SG-01-VPC`, `$0.042`).
- **Role Boundary:** Public unauthenticated visitors; CTAs route to `/[locale]/login`, `/[locale]/register`, `/[locale]/pricing`.
- **Approved Reference Screens:** `MKT_M01_DESK_DARK` (`f4cbb5649e7f`), `MKT_M01_DESK_LIGHT` (`acd8db3ad483`), `MKT_M01_MOB_DARK` (`0b9d9087a3ca`), `MKT_M01_MOB_LIGHT` (`d3cda8441165`) through `M12`.

## 2. Acquisition & Authentication (`U01–U03`, 12 variants)
- **Approved Shell:** Focused centered auth card on DS-MKT-01 surface (`Cinema Dark Room` / `Executive Studio Ivory`), zero sidebar clutter.
- **Form Grammar:** Accessible labels, 44px+ inputs/buttons, 4-state `AsyncActionButton` (`Idle`, `Loading`, `Success`, inline `role="alert"` `Error`).
- **Role Boundary:** Public → Better Auth v1.6.2 session (`emailAndPassword`).
- **Approved Reference Screens:** `USER_U01_*`, `USER_U02_*`, `USER_U03_*`.

## 3. First Value & Setup Wizard (`U05–U06`, 8 variants)
- **Approved Shell:** Guided tonal stepper with `aria-current="step"`, BYOK credential inputs (OpenRouter, ElevenLabs, D-ID, HeyGen).
- **Protected Flow Lock:** Must never break end-to-end BYOK onboarding.
- **Approved Reference Screens:** `USER_U05_*`, `USER_U06_*`.

## 4. User Creator & Revenue Workspace (`U09–U23`+, 64 variants)
- **Approved Shell:** M3 adaptive dashboard shell (navigation rail/sidebar on Desktop, bottom bar/drawer on Mobile), `ShellAccessEnvelope` hiding unauthorized CTAs.
- **KPI & Data Grammar:** Large KPI numerals in `Google Sans Flex` (`tabular-nums`), hashes/IDs/telemetry in `JetBrains Mono`; `FinancialTruthBadge` for real D1 revenue states (`NO_FAKE_REVENUE = TRUE`).
- **Role Boundary:** Authenticated `BASIC | PREMIUM | ENTERPRISE | MASTER` users; workspace-isolated D1 queries.
- **Approved Reference Screens:** `USER_U09_*` through `USER_U23_*` and remaining User variants in `ROUTE_SCREEN_MAP.json`.

## 5. Admin / Founder OS (`A01–A11`, 44 variants)
- **Approved Shell:** Identical DS-MKT-01 token system with higher information density, `QuiescencePhaseBadge` for publishing quiescence, and **explicit Desktop-Gated destructive controls on Mobile**.
- **Role Boundary:** Admin/Founder RBAC enforced in `src/middleware.ts` + server-side `getCurrentUser()`; Pilot fail-closed isolation preserved.
- **Approved Reference Screens:** All 44 Admin variants in `ROUTE_SCREEN_MAP.json`.
