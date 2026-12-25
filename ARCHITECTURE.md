# ARCHITECTURE.md

**Canonical Origin:** `https://aff.mekongmind.com` · **Public Repository:** `https://github.com/minhlongs/sophia-ai-factory`

## System Summary

**Sophia AI Factory** is a Next.js 16 App Router application compiled for Cloudflare Workers via OpenNext (`@opennextjs/cloudflare`), located in `apps/sophia-ai-factory/`. It ships under a clean **`Apache-2.0` BYOC** license (`NO-SaaS` default active) with an air-gapped remote intelligence bridge (`RemoteZAiMcpAdapter`) for optional Turnkey `ZAI_MCP_KEY` operators.

- **Production Worker:** `sophia-ai-factory` (`apps/sophia-ai-factory/wrangler.toml`) → `https://aff.mekongmind.com` · D1 `sophia-raas-db` · R2 `NEXT_INC_CACHE_R2_BUCKET`.
- **Dual-Track Runtime Boundary:**
  - **Track 1 (`SOPHIA_EDITION=apache2_oss`):** Self-hosted `Apache-2.0` BYOC engine using `BasicLocalStrategy` (1-hook local storyboard), `1-Key $10 FAL_KEY`, `4-Tab Video Studio`, `HyperFrames 60fps`, Programmatic Dual-Read GEO Hub, `@Sophia_Bbot`, and `15` Sophia `/api/mcp` HTTP tools.
  - **Track 2 (Optional Air-Gapped Remote Bridge):** When `ZAI_MCP_ENDPOINT` and `ZAI_MCP_KEY` are configured, `RemoteZAiMcpAdapter` invokes `zai_compile_viral_pack` with a `4500ms` timeout and graceful automatic fallback to `BasicLocalStrategy`. Private ZAi Workstation operators pair `33` `zai-local` stdio MCP tools (`12-Core` progressive profile saving `>= 55%` context bytes) with the `15` Sophia `/api/mcp` cloud tools (`48` Dual Local/Cloud MCP tools total) and `29` ZAi CLI commands (`23` `zai mkt` subcommands).

## 4-Layer Clean Architecture (`seed -> tree -> forest -> land`)

`src/lib/` is permanently deleted. All modules under `apps/sophia-ai-factory/src/` obey strict one-way boundaries enforced by `npm run check:boundaries` and target `< 180 LOC` per file with zero `:any` and zero `console.log`:

| Layer | Role | Dependency Rule |
|---|---|---|
| `seed/` | Pure primitives: `PUBLIC_PRODUCT_TRUTH`, auth session, sync D1 client, tier config, AEO/GEO ground-truth catalog, Policy-as-Code compliance, circuit breaker | Importable by all layers; zero upward imports |
| `tree/` | Reusable domain logic: BYOK `AES-256-GCM` vault, D1 repositories, Dual-Read Markdown/JSON-LD serializers, Telegram bot, MCP handlers, `RemoteZAiMcpAdapter` | Imports `seed/` only |
| `forest/` | Infrastructure orchestrators & shared UI shells: Inngest durable workflows, RaaS gateway, quota enforcement, dashboard portals | Imports `seed/`, `tree/` (one-way `forest -> land` orchestration allowed) |
| `land/` | Business workflows & Server Actions: affiliate attribution, video generation orchestration, studio actions | Imports `seed/`, `tree/` (never `forest/`) |

## Canonical Imports

- Public Product Truth: `import { PUBLIC_PRODUCT_TRUTH } from '@/seed/config/public-product-truth'`
- Auth session: `import { getCurrentUser } from '@/seed/auth/better-auth-session'`
- DB client (sync, never `await`): `import { createServerClient } from '@/seed/db/client'`
- Tier lookup & config: `import { getUserTier } from '@/seed/db/get-user-tier'` · `import { TIER_CONFIGS } from '@/seed/config/tiers'`
- Policy Preflight: `import { runPolicyPreflight } from '@/seed/compliance/policy-preflight-engine'`

## Core Subsystems

1. **4-Tab Video Studio & `HyperFrames 60fps`:** `1-Key $10 FAL_KEY` Pay-As-You-Go (with optional WaveSpeed, Replicate, OpenRouter, Anthropic, ElevenLabs, HeyGen overrides), 12 buyer video locales, 3-in-1 shared-body hook matrix (`38%–55%` BYOK cost reduction), De-AI realism post-production, `-14 LUFS` / `-1.0 dBTP` mastering, 4-edge safe-zone checks, and C2PA provenance.
2. **Direct-Brand SaaS Attribution & Safety Shield v3:** `95.5%` protection ceiling across 6 direct-brand SaaS stacks (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom) with zero intermediary marketplaces, zero Shopify dependency, `<4KB` Edge Coupon-Lock Micro-Bridge (`/api/track/[id]`), and 100% direct brand-portal withdrawals.
3. **Programmatic Dual-Read GEO Hub & `/api/mcp`:** `/[locale]/review/[slug]`, `/compare/[slug]`, `/best/[category]`, `/deals/[niche]` + `/md` companions, `<= 45`-word Answer-First leads, RFC 9309 bot separation, `/.well-known/agent.json`, `/llms.txt`, `/llms-full.txt`, and `15` MCP `2025-03-26` JSON-RPC 2.0 tools.
4. **Zen Design OS V2 (`DS-MKT-01`):** `Google Sans Flex` + `JetBrains Mono`, Cinema Dark Room (`#090A10`) × Executive Studio Ivory (`#F8F9FC`), guarded by `node apps/sophia-ai-factory/scripts/validate-design-authority.mjs` (`DESIGN_AUTHORITY_PASS`).

## Deployment Contract

- **Canonical CI/CD:** `.github/workflows/deploy.yml` on push to `main` (or `workflow_dispatch`).
- **Green Proof:** CI exits `0` AND live `https://aff.mekongmind.com/api/version` `shortSha` matches `git rev-parse --short=8 HEAD` bit-for-bit, with `/api/health` returning HTTP `200`.
