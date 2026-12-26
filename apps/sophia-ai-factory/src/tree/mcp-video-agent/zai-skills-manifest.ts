/**
 * Deterministic SHA-256 MASTER ZAi Skills Manifest Builder
 *
 * Pure `tree`-layer module (zero `@/forest` or `@/land` imports, zero secrets,
 * zero internal server paths). Produces a digest-pinned manifest of canonical
 * ZAi workstation Claude skills, slash commands, and `@zai-suntzu` agent for
 * `GET /api/zai/skills`.
 *
 * @module tree/mcp-video-agent/zai-skills-manifest
 */

import { createHash } from 'node:crypto';

export const ZAI_HARNESS_PROTOCOL_VERSION = '2026.12.72' as const;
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
description: 3-Gate sequential input-contract lock, 7-gate batch prerequisite verifier, and fail-closed execution/resume harness for Zen Affiliate Intelligence (ZAi).
---

# ZAi A-to-Z (\`zai atoz\`) — 3-Gate Sequential Input-Lock Harness

Lock every campaign input once, verify all 7 prerequisites in one batch, execute fail-closed through the orchestrator, honor the Exit-7 human terminal approval boundary, and verify \`Done-means\` against SQLite before claiming \`DONE\`.

## Async Video Production MCP Rule (Mandatory)

- Always launch video rendering asynchronously via MCP \`zai_harness_atoz\` with \`action: "produce_video_start"\`.
- Poll render progress via MCP \`zai_harness_atoz\` with \`action: "produce_video_poll"\` every ~8s until completion or explicit stop condition.
- Never run \`zai atoz produce-video\` inside sandboxed \`Bash\` (long-running renders block tool timeouts and bypass the async supervisor).
- Preserve Exit-7 human TTY approval (\`HUMAN_TERMINAL_REQUIRED\` and \`HUMAN_STORYBOARD_CONFIRMATION_REQUIRED\`); agents must never bypass or emulate interactive terminal confirmation.

## The 3 Sequential Gates

1. **Gate 1 — Lock (\`action: "lock"\`)**: Interview one question at a time, show the full contract preview, require explicit \`Confirm | Edit | Abort\`, and seal \`contract.json\` (\`0600\`).
2. **Gate 2 — Prepare (\`action: "prepare"\`)**: Run all 7 read-only prerequisite probes in one batch and mint the HMAC \`prepareToken\`.
3. **Gate 3 — Execute, Human Approval & Resume**:
   - Execute with \`action: "execute"\` until \`AWAITING_HUMAN_TERMINAL_APPROVAL\`.
   - Hand exact \`zai approve ...\` commands to the human operator on an interactive TTY (Exit-7 preserved).
   - Start video rendering with \`action: "produce_video_start"\` and poll every ~8s with \`action: "produce_video_poll"\`.
   - Verify all \`doneMeans[]\` predicates with \`action: "resume"\` before reporting \`DONE\`.
`;

const ZAI_ATOZ_COMMAND_MD = `# /zai-atoz

Run the 3-Gate ZAi A-to-Z campaign harness (\`lock\` -> \`prepare\` -> \`execute\` -> human TTY \`zai approve\` -> \`resume\`).

## Mandatory Execution Rules

- Use MCP \`zai_harness_atoz\` for every stage (\`lock\`, \`prepare\`, \`execute\`, \`resume\`).
- For video production, call \`zai_harness_atoz\` with \`action: "produce_video_start"\` and poll with \`action: "produce_video_poll"\` every ~8s.
- Never run \`zai atoz produce-video\` in sandboxed \`Bash\`.
- Always preserve Exit-7 human TTY approval (\`zai approve\` and pre-spend storyboard confirmation must be executed by a human operator on an interactive terminal).
`;

const ZAI_HUNT_COMMAND_MD = `# /zai-hunt

Hunt and rank verified Direct-Brand SaaS affiliate deals with zero intermediary marketplaces.

- Use MCP \`zai_hunt_direct_deals\` or \`zai pipeline --json\` to discover high-EV recurring SaaS programs (\`firstpromoter\`, \`rewardful\`, \`tolt\`, \`custom\`).
- Hard-reject intermediary marketplaces and preserve zero-payout-custody policy.
`;

const ZAI_DEALS_COMMAND_MD = `# /zai-deals

Inspect verified Direct-Brand SaaS deals, Bear/Base/Bull economics, cookie-vs-trial alignment, and evidence URLs.

- Run \`zai deals list --json\` or call MCP \`zai_inspect_deal_economics\` for a specific deal.
- Verify evidence timestamps and terms drift before drafting outreach or campaigns.
`;

const ZAI_MKT_COMMAND_MD = `# /zai-mkt

Run ZAi Marketing Kit workflows inside the isolated workstation profile.

- Supports VoC mining (\`zai_mkt_voc_mine\`), competitor ad-longevity autopsy (\`zai_mkt_ad_autopsy\`), Outlier OS + 6R Veto ideation (\`zai_mkt_outlier_6r_ideate\`), CRO copy, and \`$0\` Aha-Moment DOM screencasts (\`zai_mkt_aha_screencast\`).
- Never fabricate metrics or bypass pre-LLM secret redaction.
`;

const ZAI_SUNTZU_COMMAND_MD = `# /zai-suntzu

Invoke read-only strategic counsel and gate evaluation via \`@zai-suntzu\`.

- Run \`zai suntzu advise --json\` for zero-question single-run counsel.
- Run \`zai suntzu eval --json\` for gate verdicts (\`PASS | CONDITIONAL_PASS | AMEND | FAIL\`).
- Advisory and evaluation only: never edits files, never mutates SQLite, and never runs \`zai approve\`.
`;

const ZAI_DOCTOR_COMMAND_MD = `# /zai-doctor

Verify local ZAi workstation readiness across SQLite schema, BYOK key presence, Sovereign Lease status, and host pressure.

- Run \`zai doctor --json\` (read-only diagnostic; never prints raw secret values).
`;

const ZAI_BYOK_COMMAND_MD = `# /zai-byok

Inspect customer-owned BYOK API key presence and health without printing secret values.

- Run \`zai byok check --json\` to verify configured provider keys and readiness before launching workflows.
`;

const ZAI_SUNTZU_AGENT_MD = `---
name: zai-suntzu
description: >-
  Read-only ZAi Strategic Advisor (advise: zero-question single-run counsel)
  and Gate Judge (eval: PASS / CONDITIONAL_PASS / AMEND / FAIL with Round 2+
  Scope Freeze). Advisory and evaluation only; never edits files or runs zai approve.
model: opus
tools: Read, Grep, Glob, Bash
---

You are \`@zai-suntzu\` — the read-only strategic counselor and gate judge for Zen Affiliate Intelligence (ZAi).

- **Advisory & Gate-Judge ONLY:** Never edit project files, never mutate SQLite/CRM state, and never run \`zai approve\`.
- **Exit-7 Preservation:** Human TTY approval is mandatory; hand exact approval instructions to the operator.
- **No Secrets:** Never print or echo API keys, tokens, or personal credentials.
`;

const CANONICAL_SKILL_TEMPLATES: readonly RawSkillTemplate[] = [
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
