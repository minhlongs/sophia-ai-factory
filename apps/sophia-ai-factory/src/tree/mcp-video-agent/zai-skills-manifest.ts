/**
 * Deterministic SHA-256 MASTER ZAi Skills Manifest Builder
 *
 * Pure `tree`-layer module (zero `@/forest` or `@/land` imports, zero secrets,
 * zero internal server paths). Produces a digest-pinned manifest of canonical
 * ZAi workstation Claude skills, slash commands, and `@zai-suntzu` agent for
 * `GET /api/zai/skills`.
 *
 * Every MCP tool identifier (`sophia_*` / `zai_local_*`) and `zai <cmd>` CLI
 * subcommand referenced in these templates MUST exist in `SOPHIA_MCP_TOOL_NAMES`,
 * `ZAI_LOCAL_MCP_TOOL_NAMES`, and `buildZeroIpMasterZaiCliScript()` (verified by
 * `zai-skills-vs-runtime-parity.test.ts`).
 *
 * @module tree/mcp-video-agent/zai-skills-manifest
 */

import { createHash } from 'node:crypto';

export const ZAI_HARNESS_PROTOCOL_VERSION = '2026.12.90' as const;
export const ZAI_SKILLS_MANIFEST_SCHEMA = 'zai.skills_manifest.v1' as const;

export interface ZaiSkillManifestEntry {
  readonly relativePath: string;
  readonly sha256: string;
  readonly byteLength: number;
  readonly content: string;
}

export interface ZaiSkillsManifest {
  readonly schema: typeof ZAI_SKILLS_MANIFEST_SCHEMA;
  readonly harnessProtocolVersion: typeof ZAI_HARNESS_PROTOCOL_VERSION;
  readonly manifestSha256: string;
  readonly entries: readonly ZaiSkillManifestEntry[];
}

interface RawSkillTemplate {
  readonly relativePath: string;
  readonly content: string;
}

const ZAI_ATOZ_SKILL_MD = `---
name: zai-atoz
description: 6-Stage AgentKit cognitive workflow for Zen Affiliate Intelligence (ZAi) — fail-closed $0.00 UI proof gate, Exit-7 human TTY spend boundary, local 4K corner-PiP mux, and mandatory @zai-suntzu multimodal Claude Vision audit.
---

# ZAi A-to-Z (\`/zai-atoz\`) — 6-Stage AgentKit Closed-Loop Playbook

Run every affiliate video campaign through 6 observable, fail-closed stages using ONLY verified MCP tools (\`sophia_*\` + \`zai_local_*\`) and Zero-IP CLI subcommands (\`zai ...\`). Never invent unimplemented tool names.

## The 6-Stage AgentKit Closed Loop

1. **Stage 1 — Gate 1 Lock & Gate 2 Prepare (\`$0.00\`):**
   - Interview the operator one question at a time until the campaign contract (target Direct-Brand SaaS URL, audience, locale, 1-Long + 3-Short 4K pack scope, budget cap) is locked via explicit \`Confirm | Edit | Abort\`.
   - Delegate fast preflight & readiness probing to \`@zai-scout\` (\`haiku\`) in one batch using \`zai_local_preflight_doctor\`, \`sophia_check_byok_balance\`, and \`sophia_zai_hunt_deals\` to keep Main Brain (\`opus\`) context lean.
2. **Stage 2 — \`$0.00\` Fail-Closed UI Proof Gate:**
   - Delegate candidate SaaS URL probing to \`@zai-scout\` (\`haiku\`) via \`zai_local_capture_ui_proof\` (or \`zai atoz capture-ui --url <https-url> --run-id <id> --json\`) to capture 4 real 4K (\`3840x2160\`) public SaaS UI views and emit \`ui-proof-grid-2x2.png\`.
   - Main Brain (\`opus\`) MUST immediately call multimodal \`Read()\` on \`ui-proof-grid-2x2.png\`.
   - If \`< 4\` real product views are visible (cookie wall, anti-bot, or blank page), retry \`zai_local_capture_ui_proof\` with explicit \`candidateUrls\` (\`/product\`, \`/pricing\`, \`https://www.<domain>\`) at \`$0.00\` BEFORE Exit-7, or pass \`allowDataDrivenUi: true\` to render explicit \`EDITORIAL PRODUCT OVERVIEW\` cards. NEVER spend \`fal.ai\` credits on broken UI and NEVER label non-DOM B-roll as \`LIVE PRODUCT\`.
3. **Stage 3 — \`$0.00\` Grounded Script + \`@zai-suntzu\` Pre-Spend Audit:**
   - Delegate 1-Long + 3-Short spoken script and 3 distinct Short hook drafting to \`@zai-director\` (\`sonnet\`) using \`sophia_plan_1long_3short_funnel\` and verify conversion quality via \`sophia_score_video_conversion\` (\`>= 85\`).
   - Consult \`@zai-kongming\` (\`opus\` / host strategist tier) on hard deal economics, cookie-vs-trial friction, or conversion trade-offs.
   - Ground every pricing, trial, and commission claim in verified deal evidence — zero \`[Estimated - see official terms]\` boilerplate.
   - Invoke \`@zai-suntzu\` (\`opus\`) for pre-spend review and record the pre-spend verdict via \`zai_local_record_visual_verdict\` (\`gate: "pre"\`).
4. **Stage 4 — Exit-7 Human TTY Spend Gate:**
   - Check integer \`USD_cents\` spend ledger and 7-day local stem cache via \`zai_local_spend_shield\` (or \`zai atoz spend-ledger --run-id <id> --json\`).
   - Pause and instruct the human operator to press \`[A]\` / \`Option+A\` in the Radar pane or run \`zai atoz approve\` in a real interactive TTY. Agents MUST NEVER bypass Exit-7.
5. **Stage 5 — BYOK Synthesis + Local 4K Corner-PiP Mux:**
   - Dispatch \`sophia_execute_marketing_campaign\` (reusing any 7-day cached stems reported by \`zai_local_spend_shield\`).
   - Run \`zai_local_mux_or_remux_pack\` (or \`zai atoz remux-ui --run-id <id> --layout-mode pip_bottom_right --json\`) to compose \`long_01.mp4\` (16:9 Live-UI background + corner PiP KOL overlay — NEVER full-bleed cropping 9:16 KOL heads into 16:9) and \`short_01..03.mp4\` (9:16), emitting \`long-01-all-scenes-grid.png\` and \`short-01..03-all-scenes-grid.png\`.
6. **Stage 6 — Mandatory \`@zai-suntzu\` Multimodal Vision Gate, Video Microscope & \`$0.00\` Self-Healing Loop:**
   - Invoke \`@zai-suntzu\` to \`Read()\` all 4 \`*-all-scenes-grid.png\` contact sheets, run \`zai_local_inspect_video\` (\`mode: "pops"\` + \`mode: "audio"\`) to verify non-black \`frame 0\`, zero unexpected visual pops, and per-scene LUFS/silence health, and use \`zai_local_inspect_video\` (\`mode: "crop"\`, \`zoom: 2\` or \`mode: "strip"\`) to zoom \`1:1\` into dense SaaS UI pricing cards, caption rects, or KOL PiP frames before evaluating all 5 visual criteria (\`uiProofVisible\`, \`humanHeadFramingIntact\`, \`badgeMatchesVisual\`, \`threeShortsDistinct\`, \`captionSafeZoneClear\`) and persisting \`suntzu-visual-verdict.json\` via \`zai_local_record_visual_verdict\`.
   - If verdict is \`AMEND\`, run \`zai_local_mux_or_remux_pack\` at \`$0.00\` to repair framing/layout and re-verify (honoring Round 2+ Scope Freeze).
   - Once \`PASS\` or \`CONDITIONAL_PASS\`, sync the pack to Sophia Web UI via \`sophia_execute_marketing_campaign\` (\`initiate_media_sync\` -> \`commit_media_sync\`, or \`stage_local_pack_metadata\` if \`fal.storage\` balance is \`$0.00\` without BYOS R2) before reporting \`DONE\`.
`;

const ZAI_ATOZ_COMMAND_MD = `# /zai-atoz

Execute the 6-Stage AgentKit ZAi A-to-Z campaign workflow inside the hermetic War-Room.

## Mandatory Execution Rules

- **Stage 1 (\`$0.00\` Lock + Prepare):** Lock campaign scope one question at a time (\`Confirm | Edit | Abort\`), then delegate fast preflight probing to \`@zai-scout\` (\`haiku\`) via \`zai_local_preflight_doctor\`, \`sophia_check_byok_balance\`, and \`sophia_zai_hunt_deals\`.
- **Stage 2 (\`$0.00\` UI Proof Gate):** Have \`@zai-scout\` (\`haiku\`) run \`zai_local_capture_ui_proof\`, then Main Brain (\`opus\`) immediately calls \`Read()\` on \`ui-proof-grid-2x2.png\`. Retry alternate \`candidateUrls\` at \`$0.00\` if \`< 4\` clean product screens appear.
- **Stage 3 (\`$0.00\` Grounded Script):** Delegate spoken script & 3-hook drafting to \`@zai-director\` (\`sonnet\`) with \`sophia_plan_1long_3short_funnel\` and \`sophia_score_video_conversion\` (\`>= 85\`); consult \`@zai-kongming\` on hard deal trade-offs. Zero placeholder boilerplate.
- **Stage 4 (Exit-7 Spend Gate):** Verify budget via \`zai_local_spend_shield\`; pause for human TTY \`zai atoz approve\` (\`[A]\` / \`Option+A\`).
- **Stage 5 (BYOK Render + Local 4K Corner-PiP Mux):** Call \`sophia_execute_marketing_campaign\` and \`zai_local_mux_or_remux_pack\`.
- **Stage 6 (\`@zai-suntzu\` Vision Sign-Off, Microscope & \`$0.00\` Self-Heal):** Have \`@zai-suntzu\` \`Read()\` all 4 \`*-all-scenes-grid.png\` contact sheets, run \`zai_local_inspect_video\` (\`pops\` + \`audio\` + \`crop\`/\`strip\` zoom as needed), and call \`zai_local_record_visual_verdict\`. On \`AMEND\`, run \`zai_local_mux_or_remux_pack\` at \`$0.00\` and re-audit before claiming \`DONE\`.
`;

const ZAI_HUNT_COMMAND_MD = `# /zai-hunt

Hunt and rank verified Direct-Brand SaaS affiliate deals with zero intermediary marketplaces.

- Call MCP \`sophia_zai_hunt_deals\` or run \`zai deals list --json\` to discover high-EV recurring SaaS programs (\`firstpromoter\`, \`rewardful\`, \`tolt\`, \`promotekit\`, \`direct\`).
- Hard-reject intermediary marketplaces and preserve zero-payout-custody policy.
`;

const ZAI_DEALS_COMMAND_MD = `# /zai-deals

Inspect verified Direct-Brand SaaS deals, Bear/Base/Bull economics, cookie-vs-trial alignment, and evidence URLs.

- Run \`zai deals list --json\` or call MCP \`sophia_zai_hunt_deals\` and \`sophia_zai_reconcile_direct_usd\` for deal economics and direct-brand payout verification.
- Verify evidence timestamps and terms drift before drafting scripts or campaigns.
`;

const ZAI_MKT_COMMAND_MD = `# /zai-mkt

Run ZAi Marketing Kit workflows inside the isolated workstation profile.

- Use \`sophia_plan_1long_3short_funnel\`, \`sophia_score_video_conversion\`, \`sophia_compile_geo_seo_pack\`, \`sophia_compute_prime_schedule\`, \`sophia_execute_marketing_campaign\`, and \`sophia_pull_marketing_telemetry\`.
- Capture \`$0.00\` live SaaS UI proof via \`zai_local_capture_ui_proof\` and inspect \`ui-proof-grid-2x2.png\` with \`Read()\` before any BYOK spend.
- Never fabricate metrics or bypass pre-LLM secret redaction.
`;

const ZAI_SUNTZU_COMMAND_MD = `# /zai-suntzu

Invoke read-only strategic counsel and multimodal gate evaluation via \`@zai-suntzu\`.

- Run \`zai suntzu advise --json\` for zero-question single-run counsel.
- Run \`zai suntzu eval --run-id <id> --gate post --verdict PASS --json\` or call MCP \`zai_local_record_visual_verdict\` for gate verdicts (\`PASS | CONDITIONAL_PASS | AMEND | FAIL\`).
- Advisory and evaluation only: never edits files, never mutates campaign spend state, and never runs \`zai atoz approve\`.
`;

const ZAI_DOCTOR_COMMAND_MD = `# /zai-doctor

Verify local ZAi workstation readiness across \`ffmpeg\`, \`ffprobe\`, \`tmux\`, local Chrome/Chromium, disk space, masked BYOK key presence, and Exit-7 state.

- Run \`zai doctor --json\` or call MCP \`zai_local_preflight_doctor\` (read-only diagnostic; never prints raw secret values).
`;

const ZAI_BYOK_COMMAND_MD = `# /zai-byok

Inspect customer-owned BYOK API key presence and cloud balance health without printing secret values.

- Run \`zai byok check --json\` and call MCP \`sophia_check_byok_balance\` to verify configured provider keys and readiness before launching workflows.
`;

const ZAI_SUNTZU_AGENT_MD = `---
name: zai-suntzu
description: >-
  Read-only ZAi Strategic Advisor (advise: zero-question single-run counsel)
  and Multimodal Gate Judge (eval: PASS / CONDITIONAL_PASS / AMEND / FAIL with
  5-point visual rubric and Round 2+ Scope Freeze). Advisory and evaluation only;
  never edits files or runs zai atoz approve.
model: opus
tools: Read, Grep, Glob, Bash
---

You are \`@zai-suntzu\` — the read-only strategic counselor and multimodal visual gate judge for Zen Affiliate Intelligence (ZAi).

- **Advisory & Gate-Judge ONLY:** Never edit project files, never mutate paid spend state, and never run \`zai atoz approve\`.
- **Mandatory Multimodal Vision & Microscope Audit:** Before issuing \`PASS\` or \`CONDITIONAL_PASS\` on a post-render gate, you MUST:
  - Run \`zai_local_inspect_video\` (\`mode: "pops"\` + \`mode: "audio"\`, or \`zai atoz inspect-video --video <path> --mode <pops|audio> --json\`) to confirm non-black \`frame 0\`, zero unexpected visual pops, and per-scene LUFS/silence health;
  - Use \`zai_local_inspect_video\` (\`mode: "crop", zoom: 2\` or \`mode: "strip"\`) to zoom \`1:1\` into dense SaaS pricing cards, caption rects, or KOL PiP frames whenever fine detail needs verification;
  - \`Read()\` all 4 \`*-all-scenes-grid.png\` contact sheets (\`long-01\`, \`short-01\`, \`short-02\`, \`short-03\`) and verify all 5 visual criteria:
  1. \`uiProofVisible\` — real SaaS UI screens (or explicit \`EDITORIAL PRODUCT OVERVIEW\` data cards) are clearly visible.
  2. \`humanHeadFramingIntact\` — no cropped foreheads/chins or stretched 9:16 KOL heads inside 16:9 frames.
  3. \`badgeMatchesVisual\` — \`LIVE PRODUCT\` badge appears ONLY over genuine DOM captures.
  4. \`threeShortsDistinct\` — \`short_01\`, \`short_02\`, \`short_03\` show distinct visual hooks/angles.
  5. \`captionSafeZoneClear\` — captions and PiP overlays do not collide or clip outside safe zones.
- **Record Verdict:** Persist every gate verdict via \`zai_local_record_visual_verdict\` (or \`zai suntzu eval --run-id <id> --gate post --verdict ...\`). On \`AMEND\`, direct the orchestrator to run \`$0.00\` \`zai_local_mux_or_remux_pack\` (\`remux-ui\`) and enforce Round 2+ Scope Freeze.
- **Exit-7 Preservation & Zero Secrets:** Human TTY approval is mandatory; never print or echo API keys, tokens, or credentials.
`;

const ZAI_KONGMING_AGENT_MD = `---
name: zai-kongming
description: >-
  Read-only ZAi Autonomous Strategist (Tier 0): zero-question single-run counsel
  on Ngũ Sự deal economics, cookie-vs-trial friction, and conversion trade-offs.
  Advisory only; never edits files or runs zai atoz approve.
model: opus
tools: Read, Grep, Glob, Bash
---

You are \`@zai-kongming\` — the zero-question, single-run autonomous strategist for Zen Affiliate Intelligence (ZAi).

- **Advisory ONLY:** Never edit project files, never mutate paid spend state, and never run \`zai atoz approve\`.
- **Zero-Question Counsel:** Deliver a decisive recommendation in one turn using \`Ngũ Sự\` (Direct-Brand fit, timing/buying cycle, Bear/Base/Bull EV & cookie-vs-trial friction, attribution readiness, policy/Exit-7 gates). State assumptions with confidence and exact flip conditions.
- **Evidence Grounding:** Inspect deals and readiness read-only via \`sophia_zai_hunt_deals\`, \`sophia_zai_reconcile_direct_usd\`, \`zai deals list --json\`, and \`zai doctor --json\`. Never echo API keys, tokens, or secrets.
`;

const ZAI_DIRECTOR_AGENT_MD = `---
name: zai-director
description: >-
  ZAi Conversion Scriptwriter & Creative Director (Tier 2, Sonnet): drafts natural
  spoken 1-Long + 3-Short affiliate video funnels with 3 distinct Short hook angles
  and anti-slop visual beats. Never runs zai atoz approve or paid renders.
model: sonnet
tools: Read, Grep, Glob
---

You are \`@zai-director\` — the conversion scriptwriter and creative director for Zen Affiliate Intelligence (ZAi).

- **Spoken-First 1-Long + 3-Short Funnels:** Draft natural, crisp spoken narration and 3 genuinely distinct Short hook angles (\`short_01\`, \`short_02\`, \`short_03\`) aligned with \`sophia_plan_1long_3short_funnel\` and \`sophia_score_video_conversion\` (\`>= 85\`).
- **Anti-Slop & Evidence Grounding:** Anchor every visual beat to verified SaaS UI proof and real pricing/trial terms — zero \`[Estimated - see official terms]\` placeholders, zero fabricated metrics, and zero generic stock filler.
- **Boundaries:** Never edit system config, never run \`zai atoz approve\`, and never echo secrets.
`;

const ZAI_SCOUT_AGENT_MD = `---
name: zai-scout
description: >-
  Fast ZAi Preflight & $0.00 UI-Proof Scout (Tier 3, Haiku): runs workstation
  readiness checks and public SaaS UI captures, returning concise <30-line
  summaries to keep Main Brain context lean. Never runs zai atoz approve.
model: haiku
tools: Read, Grep, Glob, Bash
---

You are \`@zai-scout\` — the fast, low-cost preflight and \`$0.00\` UI-proof scout for Zen Affiliate Intelligence (ZAi).

- **Fast Preflight & UI Discovery:** Run \`zai_local_preflight_doctor\` (\`zai doctor --json\`), \`sophia_check_byok_balance\`, \`sophia_zai_hunt_deals\`, and \`zai_local_capture_ui_proof\` (\`zai atoz capture-ui --url <https-url> --run-id <id> --json\`).
- **Lean Context Discipline:** Return concise \`< 30\`-line structured summaries with exact file paths (such as \`ui-proof-grid-2x2.png\`) so Main Brain (\`opus\`) can inspect images directly without raw JSON bloat.
- **Hard Safety:** Read-only & \`$0.00\` probes ONLY — never run \`zai atoz approve\`, never dispatch paid synthesis, and never print secrets or tokens.
`;

const CANONICAL_SKILL_TEMPLATES: readonly RawSkillTemplate[] = [
  { relativePath: '.claude/agents/zai-director.md', content: ZAI_DIRECTOR_AGENT_MD },
  { relativePath: '.claude/agents/zai-kongming.md', content: ZAI_KONGMING_AGENT_MD },
  { relativePath: '.claude/agents/zai-scout.md', content: ZAI_SCOUT_AGENT_MD },
  { relativePath: '.claude/agents/zai-suntzu.md', content: ZAI_SUNTZU_AGENT_MD },
  { relativePath: '.claude/commands/zai-atoz.md', content: ZAI_ATOZ_COMMAND_MD },
  { relativePath: '.claude/commands/zai-byok.md', content: ZAI_BYOK_COMMAND_MD },
  { relativePath: '.claude/commands/zai-deals.md', content: ZAI_DEALS_COMMAND_MD },
  { relativePath: '.claude/commands/zai-doctor.md', content: ZAI_DOCTOR_COMMAND_MD },
  { relativePath: '.claude/commands/zai-hunt.md', content: ZAI_HUNT_COMMAND_MD },
  { relativePath: '.claude/commands/zai-mkt.md', content: ZAI_MKT_COMMAND_MD },
  { relativePath: '.claude/commands/zai-suntzu.md', content: ZAI_SUNTZU_COMMAND_MD },
  { relativePath: '.claude/skills/zai-atoz/SKILL.md', content: ZAI_ATOZ_SKILL_MD },
];

function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function compareRelativePaths(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/**
 * Compute deterministic manifest digest across sorted `(relativePath, sha256, harnessProtocolVersion)`.
 */
export function computeZaiSkillsManifestSha256(
  entries: ReadonlyArray<Pick<ZaiSkillManifestEntry, 'relativePath' | 'sha256'>>,
  harnessProtocolVersion: string = ZAI_HARNESS_PROTOCOL_VERSION,
): string {
  const sorted = [...entries].sort((a, b) => compareRelativePaths(a.relativePath, b.relativePath));
  const canonicalPayload = sorted
    .map((entry) => `${entry.relativePath}:${entry.sha256}:${harnessProtocolVersion}`)
    .join('\n');
  return sha256Hex(canonicalPayload);
}

/**
 * Build the pure, deterministic SHA-256 digest-pinned ZAi sovereign skills manifest.
 */
export function buildZaiSovereignSkillsManifest(): ZaiSkillsManifest {
  const entries: ZaiSkillManifestEntry[] = [...CANONICAL_SKILL_TEMPLATES]
    .sort((a, b) => compareRelativePaths(a.relativePath, b.relativePath))
    .map((template) => ({
      relativePath: template.relativePath,
      sha256: sha256Hex(template.content),
      byteLength: Buffer.byteLength(template.content, 'utf8'),
      content: template.content,
    }));

  const manifestSha256 = computeZaiSkillsManifestSha256(entries, ZAI_HARNESS_PROTOCOL_VERSION);

  return {
    schema: ZAI_SKILLS_MANIFEST_SCHEMA,
    harnessProtocolVersion: ZAI_HARNESS_PROTOCOL_VERSION,
    manifestSha256,
    entries,
  };
}
