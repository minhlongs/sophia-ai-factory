# SOPHIA AI FACTORY — DESIGN ANTI-PATTERNS (G12)

1. **Legacy UI Retrofit:** Never treat existing `src/app/` JSX or `globals.css` as visual authority over Founder-approved Stitch HTML/PNG.
2. **Layout Simplification / Normalization:** Never collapse M01 Desktop Dark 5-card (`md:grid-cols-5`) into 4 cards, or M01 Desktop Light 4-card (`md:grid-cols-4`) into 5 cards; never strip approved gradients.
3. **Monospace Abuse:** Never apply `JetBrains Mono` to large KPI values or marketing numerals just because they are numbers — use `Google Sans Flex` with `tabular-nums`.
4. **Blind Stitch Generation:** Never generate a new Stitch screen using only a design-system ID or prompt without first reading the nearest approved reference HTML and PNG.
5. **Contaminated Shells:** Never copy reference shells, navigation labels, or domain terms from unrelated projects (e.g., DuriOS, SadecBloom).
6. **Fabricated Backend / Metrics:** Never invent Backend features, fake realtime telemetry, or fake revenue numbers to fill decorative Stitch slots.
7. **Untrusted HTML Injection:** Never render raw Stitch HTML via `dangerouslySetInnerHTML` or execute untrusted inline scripts; always port to native React components.
8. **Silent Dead Buttons:** Never ship an async CTA without all 4 visible states (`Idle >= 44px`, `Loading`, `Success`, inline `role="alert"` `Error`).
9. **False Parity Claims:** Never claim visual parity from HTTP 200 or DOM text assertions alone — require PNG vs live screenshot verification.
