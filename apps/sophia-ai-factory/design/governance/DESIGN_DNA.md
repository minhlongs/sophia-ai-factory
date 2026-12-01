# SOPHIA AI FACTORY — PROJECT DESIGN DNA (ZEN DESIGN OS V2)

- **PROJECT:** `SOPHIA_AI_FACTORY`
- **DESIGN_DNA_VERSION:** `2.0.0-FE-R06.1`
- **CANONICAL_DESIGN_AUTHORITY:** `DS-MKT-01` (Zen Design OS × Material 3 Expressive)
- **APPROVAL_CLAUSE:** `VISUAL_LAYOUT_ONLY_NO_STITCH_COPY`
- **APPROVED_REGISTER_PATH:** `apps/sophia-ai-factory/design/stitch/fe-r06-unified-handoff/FOUNDER_STITCH_APPROVAL_REGISTER.md`
- **APPROVED_REGISTER_SHA256:** `78abcaab4c9095a14c93c12ae25885095616e20909fc30df933f714559611bc1`
- **FOUNDER_APPROVAL_PROVENANCE:** `EXPLICIT_FOUNDER_CHAT_DECISION` (`a duyệt FE-R06.1 FINAL DELTA`, 176 variants / 352 immutable HTML+PNG files)
- **PRESERVED_LOCKS:** S04/S06 holds, PR #366 typography hold, PR #369 D1 schema guard, PR #370 Pilot isolation, Protected Flows (Setup Wizard, Telegram Bot, NOWPayments/PayOS).

---

## 1. Brand

| Rule | OBSERVED_VALUE | SOURCE_ARTIFACT | SOURCE_VERSION | SCREEN_ID | SOURCE_SHA256 | APPROVAL_STATUS | CONFIDENCE |
|---|---|---|---|---|---|---|---|
| Official Wordmark | `Sophia AI Factory` | `m01-desk-dark.html` | `FE-R06-UNIFIED-V1` | `mkt-v2-m01_d` | `f4cbb5649e7f` | `FOUNDER_APPROVED` | `HIGH` |
| Icon System | `Material Symbols Outlined` (`opsz 20..48, wght 100..700, FILL 0..1`) | `m01-desk-dark.html` | `FE-R06-UNIFIED-V1` | `mkt-v2-m01_d` | `f4cbb5649e7f` | `FOUNDER_APPROVED` | `HIGH` |
| Brand Placement | Top-left header anchor (Desktop & Mobile) + footer anchor | `m01-desk-dark.html`, `m01-desk-light.html` | `FE-R06-UNIFIED-V1` | `mkt-v2-m01_d` | `f4cbb5649e7f` / `acd8db3ad483` | `FOUNDER_APPROVED` | `HIGH` |
| Brand Proportions | `UNKNOWN` (exact SVG logo lockup geometry deferred to brand asset spec; preserve Stitch header height) | `UNIFIED_DESIGN_INHERITANCE_CONTRACT.md` | `FE-R06` | `N/A` | `N/A` | `OBSERVED_GAP` | `MEDIUM` |

---

## 2. Typography

- **Primary Font (`--font-sans` / `--font-display`):** `Google Sans Flex` (variable axes `[ROND, opsz, slnt, wdth, wght]`; Vietnamese line-height `>= 1.32` Display/Headline, `>= 1.40` Title/Label).
- **Technical Font (`--font-mono`):** `JetBrains Mono` (wght `400;500;600`).
- **Secondary Font:** None (`UNKNOWN` / not used; legacy `Plus Jakarta Sans`, `Space Grotesk`, `Satoshi`, `Instrument Serif` are **BANNED** even where raw Light Stitch HTML exports still contained `<link>` for `Plus Jakarta Sans`).
- **Fallback Stack:** `system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` (UI); `ui-monospace, SFMono-Regular, Menlo, monospace` (mono).
- **Font Loading Method:** Google Fonts / `next/font` in `apps/sophia-ai-factory/src/app/layout.tsx` (gated on PR #366 resolution for global override).

### Exact Typography Roles (Never use monospace merely because a value is numerical)

| Role | Font Family | Weight | Numerals | Source Evidence |
|---|---|---|---|---|
| H1–H6 / Page Titles / Section Headings | `Google Sans Flex` | `600–700` | `lining-nums` | `sophia-design-authority.md`, `m01-desk-dark.html` (`f4cbb5649e7f`) |
| Body Text / Descriptions | `Google Sans Flex` | `400–500` | `lining-nums` | `sophia-design-authority.md`, `m01-desk-dark.html` (`f4cbb5649e7f`) |
| Button Labels / Navigation / Filter Pills / Badges | `Google Sans Flex` | `500–600` | `lining-nums` | `sophia-design-authority.md` |
| Large Display KPI Values / Financial Numerals | `Google Sans Flex` (with `tabular-nums lining-nums`) | `600–700` | `tabular-nums` | `sophia-design-authority.md` |
| Telemetry Readouts / Table Codes / Hashes / IDs / Technical Codes / Terminal Output | `JetBrains Mono` | `400–600` | `tabular-nums` | `UNIFIED_DESIGN_INHERITANCE_CONTRACT.md`, `sophia-design-authority.md` |
| Table Headers & Standard Text Cells | `Google Sans Flex` | `500` (header) / `400` (cell) | `lining-nums` | `sophia-design-authority.md` |

---

## 3. Color & Surfaces (Dual-Theme Polarity)

3-layer semantic token chain: `--md-ref-*` → `--md-sys-*` (via `color-mix(in oklab, ...)` supporting tenant `WhiteLabelThemeStyle`) → `--sophia-*`.

| Token Role | Cinema Dark Room (`.dark`, Default) | Executive Studio Ivory (`:root`, Light) | SOURCE_ARTIFACT | APPROVAL_STATUS |
|---|---|---|---|---|
| Canvas / Background | `#090A10` | `#F8F9FC` | `UNIFIED_DESIGN_INHERITANCE_CONTRACT.md` | `FOUNDER_APPROVED` |
| Elevated Surface / Card | `#121319` / `#1A1B22` | `#FFFFFF` (ghost border `#E2E8F0`) | `UNIFIED_DESIGN_INHERITANCE_CONTRACT.md` | `FOUNDER_APPROVED` |
| Primary Action | `#6366F1` (Electric Indigo) | `#4338CA` (Indigo) | `sophia-design-authority.md` | `FOUNDER_APPROVED` |
| Governance / Warning Highlight | `#F59E0B` (Amber) | `#B45309` (Amber) | `sophia-design-authority.md` | `FOUNDER_APPROVED` |
| M01 Hero / Accent Gradient | `bg-gradient-to-r from-primary via-indigo-400 to-tertiary` | `bg-gradient-to-r from-primary to-secondary` | `m01-desk-dark.html` (`f4cbb5649e7f`) / `m01-desk-light.html` (`acd8db3ad483`) | `FOUNDER_APPROVED` |
| Shape Scale (MD3 Expressive) | `8px` sm / `12px` md / `16px` lg / `28px` xl / `9999px` pill | Identical | `UNIFIED_DESIGN_INHERITANCE_CONTRACT.md` | `FOUNDER_APPROVED` |

---

## 4. Layout & Variant-Specific Topologies (DO NOT NORMALIZE)

Approved differences between Light, Dark, Desktop, and Mobile variants **MUST** be preserved:

| Variant | Screen ID | HTML SHA-256 (12) | Sections | Primary Topology / Grid | Container Width | Mobile Nav |
|---|---|---|---|---|---|---|
| `MKT_M01_DESK_LIGHT` | `mkt-v2-m01_d` | `acd8db3ad483` | `8` | **4-card topology** (`md:grid-cols-4`) | `max-w-[1440px]` | N/A |
| `MKT_M01_DESK_DARK` | `mkt-v2-m01_d` | `f4cbb5649e7f` | `7` | **5-card topology** (`md:grid-cols-5`) | `max-w-7xl` | N/A |
| `MKT_M01_MOB_LIGHT` | `mkt-v2-m01_m` | `d3cda8441165` | `6` | `grid-cols-2` | Mobile fluid | `m01-mob-bottom-nav` |
| `MKT_M01_MOB_DARK` | `mkt-v2-m01_m` | `0b9d9087a3ca` | `7` | `grid-cols-2` + `grid-cols-4` nav | Mobile fluid | `m01-mob-bottom-nav` |

- **Responsive & i18n:** Desktop, Tablet (`UNKNOWN` dedicated Stitch export — derives from Desktop/Mobile breakpoints), Mobile (`>= 44px` touch targets), Dark (default), Light, `vi` (default locale), `en`.

---

## 5. Design Generation Inheritance Protocol (G5)

Before generating any new Google Stitch screen:
1. Load `DESIGN_DNA.md`, `EXPERIENCE_RULES.md`, `APPROVAL_MANIFEST.json`, and `ROUTE_SCREEN_MAP.json`.
2. Identify the nearest approved reference screen and read its **actual HTML, CSS, and PNG**.
3. Bind the exact DS-MKT-01 design-system ID (`assets/9430953596251420181` Dark / `assets/209afa3f8c9548e8ae7f45252672b1b3` Light).
4. Verify relevant Backend/D1 contracts before adding interactive controls.
5. Reject any candidate with wrong fonts, wrong shell, or unrelated domain contamination; never declare a timed-out generation successful (record `UNKNOWN` and reconcile).

---

## 6. Strict Design-to-Code (G7) & Backend Semantic Contract (G8)

- **Authority Split:** Approved Stitch HTML = structural & styling authority; Approved PNG = visual acceptance authority; Application source = Backend & behavior authority.
- **Allowed Changes:** Verified `messages/{vi,en}.json` copy (`VISUAL_LAYOUT_ONLY_NO_STITCH_COPY`), real D1/API bindings, real navigation destinations, WCAG 2.2 AA & security hardening, 4-state async CTA feedback.
- **Forbidden:** Legacy UI retrofit, unauthorized simplification, removing gradients, changing card counts, `dangerouslySetInnerHTML` on untrusted Stitch HTML, fake metrics/revenue (`NO_FAKE_REALTIME = TRUE`, `NO_FAKE_REVENUE = TRUE`).
- **Backend Contract Classification:** Every interactive control must be classified as `LIVE_VERIFIED`, `SOURCE_IMPLEMENTED`, `GATED`, `PROPOSED`, `MOCK_OR_STUB`, or `UNAVAILABLE`.

---

## 7. Visual Regression Contract (G11)

- Compare original approved PNG vs actual browser screenshot under matching **theme, viewport, locale, font loading, and consent state**.
- Verify measurable section count, card count, grid topology, typography role, spacing, colors, and zero horizontal overflow.
- Never claim pixel-perfect parity from DOM assertions or HTTP 200 alone; require targeted visual review where automated checks cannot establish fidelity.
