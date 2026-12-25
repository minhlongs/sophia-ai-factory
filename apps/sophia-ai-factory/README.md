# Sophia AI Factory (`apps/sophia-ai-factory`)

Edge-native, bilingual (Vietnamese + English) **Open-Source BYOC Affiliate Video Engine (`Apache-2.0`)** running on Next.js 16 App Router and Cloudflare Workers.

## Canonical Endpoints & Production Parity

| Item | Value |
|---|---|
| **Canonical Production Origin** | `https://aff.mekongmind.com` |
| **Public Repository** | `https://github.com/minhlongs/sophia-ai-factory` |
| **Live SHA Parity Check** | `curl -s https://aff.mekongmind.com/api/version \| jq .shortSha` |
| **CI/CD Pipeline** | `.github/workflows/deploy.yml` (push to `main` or `workflow_dispatch`) |

## Dual-Track Model (`NO-SaaS` Default Active)

- **Track 1 — Open-Source BYOC (`Apache-2.0`, `SOPHIA_EDITION=apache2_oss`):** `$0` platform fee, `0%` AI API markup, `1-Key $10 FAL_KEY` Pay-As-You-Go (optional WaveSpeed, Replicate, OpenRouter, Anthropic, ElevenLabs, HeyGen overrides), `BasicLocalStrategy` 1-hook local storyboard, `4-Tab Video Studio`, `HyperFrames 60fps`, Programmatic Dual-Read GEO Hub, `@Sophia_Bbot`, and `15` Sophia `/api/mcp` HTTP tools.
- **Track 2 — Turnkey Operator Handover & `ZAI_MCP_KEY`:** Optional `ZAI_MCP_ENDPOINT` + `ZAI_MCP_KEY` wired through `RemoteZAiMcpAdapter` (`zai_compile_viral_pack` with `4500ms` graceful local fallback), plus Turnkey SOPs and Private ZAi Workstation (`29` ZAi CLI commands, `23` `zai mkt` subcommands, `33` `zai-local` stdio MCP tools with `12-Core` progressive profile saving `>= 55%` context bytes, `48` Dual Local/Cloud MCP tools total).

## Stack & Governance

- **Framework & Runtime:** Next.js 16 (App Router, React 19, TypeScript strict, zero `:any`), OpenNext on Cloudflare Workers (`D1`, `R2`, `KV`), Inngest durable workflows.
- **Authentication:** Better Auth v1.6.2 (email/password, magic link, organization RBAC).
- **Design System:** Zen Design OS V2 (`DS-MKT-01`, `Google Sans Flex` + `JetBrains Mono`, Cinema Dark Room `#090A10` × Executive Studio Ivory `#F8F9FC`). Validate with `node scripts/validate-design-authority.mjs` (`DESIGN_AUTHORITY_PASS`).
- **Architecture:** Strict 4-layer one-way imports (`seed -> tree -> forest -> land`, enforced by `npm run check:boundaries`; zero `src/lib/`).
- **i18n:** `next-intl` with `[locale]` (`vi` + `en` parity).

## Local Development & Verification

```bash
# From repository root:
cp .env.community.example apps/sophia-ai-factory/.env.local
cd apps/sophia-ai-factory
npm install
npm run dev
```

Core verification gates:

```bash
npm run type-check
npm run check:boundaries
node scripts/validate-design-authority.mjs
npx vitest run
```

## Key References

- Root Overview: [`../../README.md`](../../README.md)
- System Architecture: [`../../ARCHITECTURE.md`](../../ARCHITECTURE.md) · [`docs/system-architecture.md`](./docs/system-architecture.md)
- Quickstart Guide: [`docs/QUICKSTART.md`](./docs/QUICKSTART.md)
- Code Standards: [`docs/code-standards.md`](./docs/code-standards.md)
- Public Product Truth: [`src/seed/config/public-product-truth.ts`](./src/seed/config/public-product-truth.ts)
