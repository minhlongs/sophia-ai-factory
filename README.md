# Sophia AI Factory — Open-Source BYOC Affiliate Video Engine (`Apache-2.0`)

> **License & Delivery Model (`NO-SaaS` default active):** Clean `Apache-2.0` Open-Source BYOC Video Engine (`$0` platform fee, `0%` AI API markup) + optional Turnkey Operator Handover SOPs & `ZAI_MCP_KEY`.
> **Canonical Production Origin:** [https://aff.mekongmind.com](https://aff.mekongmind.com) | **Public Repository:** [https://github.com/minhlongs/sophia-ai-factory](https://github.com/minhlongs/sophia-ai-factory)

**Sophia AI Factory** is an edge-native, bilingual (Vietnamese + English) **Affiliate AI Video Engine** built on **Next.js 16**, **Cloudflare Workers / D1 / R2 / KV**, and **Inngest**. Operators bring their own AI keys (`1-Key $10 FAL_KEY` Pay-As-You-Go) and withdraw 100% of affiliate commissions directly from direct-brand SaaS partner portals.

---

## Dual-Track Delivery Model

| Track | Track 1: Community Self-Hosted (`Apache-2.0`) | Track 2: Turnkey Handover SOPs & `ZAI_MCP_KEY` |
|---|---|---|
| **License / Provisioning** | `Apache-2.0` (`$0` platform fee, `0%` AI markup) | Direct B2B Turnkey Handover Contract |
| **Storyboard & Compilation** | `BasicLocalStrategy` (1-hook local storyboard) | Optional `ZAI_MCP_ENDPOINT` + `ZAI_MCP_KEY` via `RemoteZAiMcpAdapter` (`zai_compile_viral_pack`, `4500ms` graceful local fallback) |
| **Video Production Studio** | `4-Tab Video Studio` · `1-Key $10 FAL_KEY` · `HyperFrames 60fps` · 12 buyer locales | Full Track 1 stack + Private ZAi Workstation |
| **GEO & Telegram Ops** | Programmatic Dual-Read GEO Hub (`/review`, `/compare`, `/best`, `/deals` + `/md`) · `@Sophia_Bbot` | Full Track 1 stack + Turnkey Operator SOPs |
| **CLI & MCP Surface** | `15` Sophia `/api/mcp` HTTP tools (MCP `2025-03-26` JSON-RPC 2.0) | `29` ZAi CLI commands (`zai atoz` + `23` `zai mkt` subcommands) + `48` Dual Local/Cloud MCP tools (`33` `zai-local` stdio with `12-Core` progressive profile saving `>= 55%` context bytes + `15` Sophia `/api/mcp`) |

- **Quickstart Guide:** [https://aff.mekongmind.com/en/guide](https://aff.mekongmind.com/en/guide)
- **Turnkey & `ZAI_MCP_KEY` Inquiry:** [https://aff.mekongmind.com/en/contact?intent=turnkey-zai-key](https://aff.mekongmind.com/en/contact?intent=turnkey-zai-key)

---

## 6 Outcome-Level Capability Pillars

1. **Direct-Brand SaaS Deal Radar & Safety Shield v3** — `95.5%` protection ceiling across 6 direct-brand SaaS stacks (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom) with zero intermediary marketplaces, zero Shopify required, 2-hop OAuth/ITP guard, 24/7 sentinel, and 100% direct brand-portal commission withdrawals.
2. **De-AI Realism & Talking-Head Post-Production** — Natural breath-pause trimming, 48kHz procedural diegetic foley audio, face-safe dynamic caption dodge, motion/tempo cadence prefiltering, and 60fps shutter-blur rendering.
3. **Scene-Locked BYOK Budget Guard & 3-in-1 Hook Matrix** — Shared live-UI body with 3-in-1 hook variants saving `38%–55%` BYOK spend, integer-cent cost ceiling, and selective failed-scene auto-repair without re-rendering full videos.
4. **Broadcast Loudness, 4-Edge Safe-Zone Mastering & C2PA Provenance** — `-14 LUFS` / `-1.0 dBTP` 192kHz true-peak audio mastering, platform asymmetric 4-edge safe-zone verification, 3x2 offline visual review contact sheet, 5-pass VLM QA, and C2PA MP4 signing.
5. **YouTube & Short-Form Retention Intelligence** — Bilingual spoken-hook weakest-link scoring, Title x Thumbnail x 160-char fold packaging linter, CSV retention-cliff to `.srt` transcript correlation, and `1-Long -> 3-5 Shorts` clean EDL extraction.
6. **Programmatic Dual-Read GEO Hub & AI Crawler Citability** — `/[locale]/review/[slug]`, `/compare/[slug]`, `/best/[category]`, `/deals/[niche]` + `/md`, `<= 45`-word self-contained Answer-First leads, RFC 9309 search-citation vs model-training bot separation, SHA-256 dated claim discipline, and markdown/skill hidden-content firewall.

---

## 5-Minute Developer Quickstart (Track 1 — `Apache-2.0`)

```bash
# 1. Clone the public Apache-2.0 repository and copy the community template
git clone https://github.com/minhlongs/sophia-ai-factory.git
cd sophia-ai-factory
cp .env.community.example apps/sophia-ai-factory/.env.local

# 2. Install dependencies & run the local development server
cd apps/sophia-ai-factory
npm install
npm run dev
```

1. Ensure `SOPHIA_EDITION=apache2_oss` is set in `apps/sophia-ai-factory/.env.local`.
2. Open `http://localhost:3000/en/setup-wizard` (or `/vi/setup-wizard`) and enter your unified `FAL_KEY` (`$10` Pay-As-You-Go, plus optional WaveSpeed, Replicate, OpenRouter, Anthropic, ElevenLabs, or HeyGen overrides) — encrypted locally with Web Crypto `AES-256-GCM`.
3. Optionally configure `ZAI_MCP_ENDPOINT` and `ZAI_MCP_KEY` to enable `RemoteZAiMcpAdapter` black-box viral pack compilation (`zai_compile_viral_pack` with automatic `4500ms` fallback to `BasicLocalStrategy`).

---

## 4-Layer Architecture, Design System & CI/CD

- **4-Layer Boundary (`seed -> tree -> forest -> land`):** Enforced mechanically by `npm run check:boundaries` (`src/lib/` is permanently deleted; every TS module targets `< 180 LOC`, zero `:any`, zero `console.log`). See [`ARCHITECTURE.md`](ARCHITECTURE.md).
- **Design System (Zen Design OS V2 — `DS-MKT-01`):** `Google Sans Flex` (UI/Display/KPIs) + `JetBrains Mono` (technical hashes/telemetry), Cinema Dark Room (`#090A10`, default) × Executive Studio Ivory (`#F8F9FC`).
- **Deployment Contract:** Automated via `.github/workflows/deploy.yml` on push to `main`. Every release verifies bit-for-bit `/api/version` `shortSha` parity against `https://aff.mekongmind.com/api/version`.

---

## Licensing & Governance

- **Open-Source License (`Apache-2.0`):** [`LICENSE`](LICENSE)
- **Trademarks:** [`TRADEMARKS.md`](TRADEMARKS.md)
- **Architecture & Project Scope:** [`ARCHITECTURE.md`](ARCHITECTURE.md) · [`PROJECT.md`](PROJECT.md)
