/**
 * ZAiKit Layer 4 & 5 Continuity, Strategy & Operations Templates
 * (`zai-watzup`, `zai-handoff`, `zai-sowat`, `zai-predict`, `zai-loop`, `zai-hunt`,
 *  plus operational commands `zai-deals`, `zai-mkt`, `zai-suntzu`, `zai-doctor`, `zai-byok`)
 *
 * Pure `tree`-layer module (zero imports from forest/land, zero secrets, zero phantom tools).
 *
 * @module tree/mcp-video-agent/zai-skills-continuity-and-ops-templates
 */

import type { RawZaiManifestTemplate } from './zai-skills-rules-and-agents-templates';

const SKILL_WATZUP_MD = `---
name: zai-watzup
description: $0.00 Session Orientation & Campaign Hygiene — scans local profile runs, pending Exit-7 approvals, unreviewed MP4 packs, and unsynced runs via zai_local_session_watzup and ranks the top 5 next actions.
---

# ZAi Watzup (\`/zai-watzup\`) — \`$0.00\` Session Orientation

Call \`zai_local_session_watzup\` (\`mode: "watzup"\`) or run \`zai watzup --json\` to inspect:
- Active profile runs, free disk space, and Exit-7 approval status;
- Any rendered packs awaiting isolated \`/zai-review\` (\`@zai-suntzu\`);
- Any verified packs awaiting \`/zai-ship\` Web UI sync;
- The top 5 ranked next actions so you resume in seconds without guessing.
`;

const CMD_WATZUP_MD = `# /zai-watzup

Inspect current workstation state (\`zai-watzup\` skill): call \`zai_local_session_watzup\` (\`mode: "watzup"\`) or run \`zai watzup --json\` to list pending Exit-7 approvals, unreviewed MP4s, unsynced packs, and the top 5 next actions.
`;

const SKILL_HANDOFF_MD = `---
name: zai-handoff
description: $0.00 Secret-Redacted 9-Section Session Continuation Contract — writes <runDir>/handoff.md via zai_local_session_watzup (mode="handoff") so the next session resumes cleanly with zero lost context or leaked secrets.
---

# ZAi Handoff (\`/zai-handoff\`) — \`$0.00\` Continuation Contract

Call \`zai_local_session_watzup\` (\`mode: "handoff"\`, passing \`runId\`, \`focus\`, and \`summary\`) to write a secret-redacted 9-section Markdown continuation contract to \`<runDir>/handoff.md\` (\`0600\`). Never paste raw API keys into the summary.
`;

const CMD_HANDOFF_MD = `# /zai-handoff

Write a secret-redacted 9-section continuation contract (\`zai-handoff\` skill) via \`zai_local_session_watzup\` (\`mode: "handoff"\`) so the next session can resume seamlessly.
`;

const SKILL_SOWAT_MD = `---
name: zai-sowat
description: $0.00 Portfolio ROI Priority Owner — ranks Direct-Brand SaaS affiliate opportunities and active campaigns using sophia_zai_hunt_deals, sophia_pull_marketing_telemetry, sophia_zai_reconcile_direct_usd, and zai_local_session_watzup.
---

# ZAi SoWat (\`/zai-sowat\`) — \`$0.00\` Portfolio ROI Prioritization

Answer "what deserves my next \`$2.17\` and 10 minutes?" with empirical data:
1. Pull active local queue via \`zai_local_session_watzup\` (\`mode: "watzup"\`).
2. Compare candidate Direct-Brand SaaS deals via \`sophia_zai_hunt_deals\`, live funnel metrics via \`sophia_pull_marketing_telemetry\`, and verified USD payouts via \`sophia_zai_reconcile_direct_usd\`.
3. Recommend the single highest-EV next action (or escalate complex trade-offs to \`@zai-kongming\`).
`;

const CMD_SOWAT_MD = `# /zai-sowat

Prioritize highest-ROI Direct-Brand affiliate work (\`zai-sowat\` skill) using \`sophia_zai_hunt_deals\`, \`sophia_pull_marketing_telemetry\`, \`sophia_zai_reconcile_direct_usd\`, and \`zai_local_session_watzup\`.
`;

const SKILL_PREDICT_MD = `---
name: zai-predict
description: $0.00 5-Persona Affiliate Pre-Mortem Debate — stress-tests hook retention, cookie-vs-trial friction, claim discipline, and SaaS ToS risk before spending BYOK credits.
---

# ZAi Predict (\`/zai-predict\`) — \`$0.00\` 5-Persona Pre-Mortem

Before spending BYOK credits, run a structured 5-persona pre-mortem on the proposed campaign:
1. **Skeptical Buyer:** Would a real SaaS buyer click after 3 seconds?
2. **SaaS Compliance Officer:** Are pricing, trial, and affiliate claims grounded in verified evidence from \`sophia_zai_hunt_deals\`?
3. **Attribution Auditor:** Does cookie window exceed trial length?
4. **Short-Form Retention Critic:** Are the 3 Shorts genuinely distinct angles?
5. **Conversion Scorer:** Verify via \`sophia_score_video_conversion\` (\`>= 85\`) and \`@zai-kongming\` if needed.
`;

const CMD_PREDICT_MD = `# /zai-predict

Run a \`$0.00\` 5-persona affiliate pre-mortem (\`zai-predict\` skill) to stress-test hooks, cookie-vs-trial friction, and claim discipline via \`sophia_zai_hunt_deals\` and \`sophia_score_video_conversion\` before BYOK spend.
`;

const SKILL_LOOP_MD = `---
name: zai-loop
description: $0.00 Bounded Script Conversion-Score Hill-Climber — iteratively refines 1-Long + 3-Short scripts against sophia_score_video_conversion with a strict keep/discard log until target score >= 85 or iteration budget is reached.
---

# ZAi Loop (\`/zai-loop\`) — \`$0.00\` Script Conversion Hill-Climber

Run a bounded \`$0.00\` optimization loop (default max 5 iterations):
1. Baseline the current funnel via \`sophia_plan_1long_3short_funnel\` and \`sophia_score_video_conversion\`.
2. Mutate ONE dimension per iteration (hook specificity, proof beat timing, CTA clarity) via \`@zai-director\`.
3. Score the candidate with \`sophia_score_video_conversion\`: **KEEP** only if score improves strictly; otherwise **DISCARD** and log iteration, delta, and verdict in a compact TSV table.
4. Stop immediately once score \`>= 85\` or iteration cap is reached. Never spend BYOK credits inside \`/zai-loop\`.
`;

const CMD_LOOP_MD = `# /zai-loop

Run a bounded \`$0.00\` script conversion-score hill-climb (\`zai-loop\` skill) against \`sophia_score_video_conversion\` with a strict keep/discard log until score \`>= 85\`.
`;

const SKILL_HUNT_MD = `---
name: zai-hunt
description: $0.00 Direct-Brand SaaS Deal Hunter — discovers and ranks verified recurring SaaS affiliate programs (firstpromoter, rewardful, tolt, promotekit, direct) with zero intermediary marketplaces.
---

# ZAi Hunt (\`/zai-hunt\`) — \`$0.00\` Direct-Brand SaaS Deal Discovery

Call MCP \`sophia_zai_hunt_deals\` or run \`zai deals list --json\` to discover high-EV recurring Direct-Brand SaaS programs (\`firstpromoter\`, \`rewardful\`, \`tolt\`, \`promotekit\`, \`direct\`). Hard-reject intermediary marketplaces and preserve zero-payout-custody policy.
`;

const CMD_HUNT_MD = `# /zai-hunt

Hunt and rank verified Direct-Brand SaaS affiliate deals (\`zai-hunt\` skill) via \`sophia_zai_hunt_deals\` or \`zai deals list --json\` with zero intermediary marketplaces.
`;

const CMD_DEALS_MD = `# /zai-deals

Inspect verified Direct-Brand SaaS deals, Bear/Base/Bull economics, cookie-vs-trial alignment, and evidence URLs.

- Run \`zai deals list --json\` or call MCP \`sophia_zai_hunt_deals\` and \`sophia_zai_reconcile_direct_usd\` for deal economics and direct-brand payout verification.
- Verify evidence timestamps and terms drift before drafting scripts or campaigns.
`;

const CMD_MKT_MD = `# /zai-mkt

Run ZAi Marketing Kit workflows inside the isolated workstation profile.

- Use \`sophia_plan_1long_3short_funnel\`, \`sophia_score_video_conversion\`, \`sophia_compile_geo_seo_pack\`, \`sophia_compute_prime_schedule\`, \`sophia_execute_marketing_campaign\`, and \`sophia_pull_marketing_telemetry\`.
- Capture \`$0.00\` live SaaS UI proof via \`zai_local_capture_ui_proof\` and inspect \`ui-proof-grid-2x2.png\` with \`Read()\` before any BYOK spend.
- Never fabricate metrics or bypass pre-LLM secret redaction.
`;

const CMD_SUNTZU_MD = `# /zai-suntzu

Invoke read-only strategic counsel and multimodal gate evaluation via \`@zai-suntzu\`.

- Run \`zai suntzu advise --json\` for zero-question single-run counsel.
- Run \`zai suntzu eval --run-id <id> --gate post --verdict PASS --json\` or call MCP \`zai_local_record_visual_verdict\` for gate verdicts (\`PASS | CONDITIONAL_PASS | AMEND | FAIL\`).
- Advisory and evaluation only: never edits files, never mutates campaign spend state, and never runs \`zai atoz approve\`.
`;

const CMD_DOCTOR_MD = `# /zai-doctor

Verify local ZAi workstation readiness across \`ffmpeg\`, \`ffprobe\`, \`tmux\`, local Chrome/Chromium, disk space, masked BYOK key presence, and Exit-7 state.

- Run \`zai doctor --json\` or call MCP \`zai_local_preflight_doctor\` (read-only diagnostic; never prints raw secret values).
`;

const CMD_BYOK_MD = `# /zai-byok

Inspect customer-owned BYOK API key presence and cloud balance health without printing secret values.

- Run \`zai byok check --json\` and call MCP \`sophia_check_byok_balance\` to verify configured provider keys and readiness before launching workflows.
`;

const SKILL_OPC_MD = `---
name: zai-opc
description: $0.00 KOL-Commander One-Person Company Operating System — runs 9-block BMC budget/goal governor, GBrain Bets-vs-Facts Brier calibration, GStack executive gears (ceo-review, brief, retro), and 6-window post-publish canary patrol via zai opc, zai_local_marketing_playbook, and sophia_pull_marketing_telemetry.
---

# ZAi OPC OS (\`/zai-opc\`) — \`$0.00\` KOL-Commander Operating System

Operate your AI Affiliate Video business like a disciplined One-Person Company:
1. **Morning Brief:** Run \`zai opc brief --json\` or call \`zai_local_marketing_playbook\` (\`action: "opc_brief"\`) alongside \`zai_local_session_watzup\` and \`sophia_check_byok_balance\` to inspect daily/monthly BYOK headroom, GBrain Brier score, and top priority action.
2. **CEO Review:** Run \`zai opc ceo-review --domain <saas.com> --json\` before \`zai play\` or \`zai atoz\` to validate 4-Rung Value Ladder alignment, hard budget cap, and historical contradictions.
3. **6-Window Post-Publish Canary Patrol:** Run \`zai opc patrol --domain <saas.com> --json\` or call \`sophia_pull_marketing_telemetry\` (with \`postPublishSnapshots\`) and \`sophia_check_social_channel_readiness\` to detect packaging leaks, ghosted pinned links, and comment-driven Short spinoffs while updating GBrain calibration (\`zai_local_marketing_playbook\` \`action: "opc_patrol"\` / \`"opc_brain"\`).
4. **Weekly Retro:** Run \`zai opc retro --json\` and \`zai doctor --json\` to audit BYOK spend vs observed revenue and keep workstation hygiene clean. Never bypass Exit-7 human approval.
`;

const CMD_OPC_MD = `# /zai-opc

Run the \`$0.00\` KOL-Commander OPC OS (\`zai-opc\` skill): run \`zai opc init --json\`, \`zai opc brief --json\`, \`zai opc ceo-review --json\`, \`zai opc patrol --json\`, \`zai opc brain --json\`, or \`zai opc retro --json\`, and call \`zai_local_marketing_playbook\` (\`action: "opc_brief" | "opc_patrol" | "opc_brain"\`) or \`sophia_pull_marketing_telemetry\`.
`;

export const ZAI_CONTINUITY_AND_OPS_TEMPLATES: readonly RawZaiManifestTemplate[] = [
  { relativePath: '.claude/skills/zai-watzup/SKILL.md', content: SKILL_WATZUP_MD },
  { relativePath: '.claude/commands/zai-watzup.md', content: CMD_WATZUP_MD },
  { relativePath: '.claude/skills/zai-handoff/SKILL.md', content: SKILL_HANDOFF_MD },
  { relativePath: '.claude/commands/zai-handoff.md', content: CMD_HANDOFF_MD },
  { relativePath: '.claude/skills/zai-sowat/SKILL.md', content: SKILL_SOWAT_MD },
  { relativePath: '.claude/commands/zai-sowat.md', content: CMD_SOWAT_MD },
  { relativePath: '.claude/skills/zai-predict/SKILL.md', content: SKILL_PREDICT_MD },
  { relativePath: '.claude/commands/zai-predict.md', content: CMD_PREDICT_MD },
  { relativePath: '.claude/skills/zai-loop/SKILL.md', content: SKILL_LOOP_MD },
  { relativePath: '.claude/commands/zai-loop.md', content: CMD_LOOP_MD },
  { relativePath: '.claude/skills/zai-hunt/SKILL.md', content: SKILL_HUNT_MD },
  { relativePath: '.claude/commands/zai-hunt.md', content: CMD_HUNT_MD },
  { relativePath: '.claude/commands/zai-deals.md', content: CMD_DEALS_MD },
  { relativePath: '.claude/commands/zai-mkt.md', content: CMD_MKT_MD },
  { relativePath: '.claude/commands/zai-suntzu.md', content: CMD_SUNTZU_MD },
  { relativePath: '.claude/commands/zai-doctor.md', content: CMD_DOCTOR_MD },
  { relativePath: '.claude/commands/zai-byok.md', content: CMD_BYOK_MD },
  { relativePath: '.claude/skills/zai-opc/SKILL.md', content: SKILL_OPC_MD },
  { relativePath: '.claude/commands/zai-opc.md', content: CMD_OPC_MD },
];
