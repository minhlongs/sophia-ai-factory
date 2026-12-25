# PROJECT.md

**Canonical Origin:** `https://aff.mekongmind.com` · **Public Repository:** `https://github.com/minhlongs/sophia-ai-factory`

## Overview

**Sophia AI Factory** (`apps/sophia-ai-factory/`) is an open-source **`Apache-2.0` BYOC Affiliate Video Engine** built on Next.js 16 App Router and Cloudflare Workers (`OpenNext`), designed for short-form affiliate video production (YouTube Shorts, TikTok, Instagram Reels), Direct-Brand SaaS attribution, `@Sophia_Bbot` Telegram operations, and Programmatic Dual-Read GEO publishing.

## Dual-Track Scope (`NO-SaaS` Default Active)

- **Track 1 — Community Open-Source (`Apache-2.0`, `SOPHIA_EDITION=apache2_oss`):**
  - `$0` platform fee, `0%` AI API markup, `1-Key $10 FAL_KEY` Pay-As-You-Go (plus optional WaveSpeed, Replicate, OpenRouter, Anthropic, ElevenLabs, HeyGen overrides).
  - `BasicLocalStrategy` 1-hook local storyboard, `4-Tab Video Studio`, `HyperFrames 60fps`, `12` buyer video locales, Programmatic Dual-Read GEO Hub (`/review`, `/compare`, `/best`, `/deals` + `/md`), `@Sophia_Bbot`, and `15` Sophia `/api/mcp` HTTP tools.
- **Track 2 — Turnkey Operator Handover & `ZAI_MCP_KEY`:**
  - Optional `ZAI_MCP_ENDPOINT` + `ZAI_MCP_KEY` wired to `RemoteZAiMcpAdapter` (`zai_compile_viral_pack`, `4500ms` graceful local fallback).
  - Turnkey Operator SOPs + Private ZAi Workstation (`29` ZAi CLI commands including `zai atoz` and `23` `zai mkt` subcommands, `33` `zai-local` stdio MCP tools with `12-Core` progressive profile saving `>= 55%` context bytes, `48` Dual Local/Cloud MCP tools total).

## Active Platform Surfaces

- **Core Operator Workflows:**
  - `/[locale]/guide` — 5-Minute Quickstart & BYOC Setup Guide
  - `/[locale]/video-studio` — 4-Tab Unified Video Studio (`HyperFrames 60fps`, 3-in-1 Hook Matrix, 12 buyer locales)
  - `/[locale]/setup-wizard` — AES-256-GCM BYOK Credential Onboarding
  - `/[locale]/dashboard` — Workspace Overview, Direct-Brand SaaS Attribution & Ops
  - `/[locale]/contact?intent=turnkey-zai-key` — Turnkey Handover SOPs & `ZAI_MCP_KEY` Request
  - `/[locale]/login` — Operator Authentication
- **Public Machine & GEO Surfaces:**
  - `/llms.txt`, `/llms-full.txt`, `/.well-known/agent.json`, `/api/openapi.json`, `/api/mcp` (`15` tools), `/api/version`
  - `/[locale]/review/[slug]`, `/[locale]/compare/[slug]`, `/[locale]/best/[category]`, `/[locale]/deals/[niche]` (+ `/md` companions)

## Technical Guarantees

- **4-Layer Clean Architecture:** `seed -> tree -> forest -> land` (`npm run check:boundaries`; zero `src/lib/`).
- **Code Discipline:** `< 180 LOC` target per TS module, zero `:any`, zero `@ts-ignore`, zero `console.log` in production code.
- **Design System:** Zen Design OS V2 (`DS-MKT-01`, `Google Sans Flex` + `JetBrains Mono`, Cinema Dark Room `#090A10` × Executive Studio Ivory `#F8F9FC`), validated by `validate-design-authority.mjs` (`DESIGN_AUTHORITY_PASS`).
- **Bilingual Parity:** 100% Vietnamese (`vi`) + English (`en`) via `next-intl`.
- **Verified CI/CD:** `.github/workflows/deploy.yml` with bit-for-bit `/api/version` `shortSha` parity on `https://aff.mekongmind.com/api/version`.
