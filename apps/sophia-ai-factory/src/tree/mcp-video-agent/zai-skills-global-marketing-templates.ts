/**
 * ZAiKit Layer 4 & 5 Global Marketing & Playbook OS Templates
 * (`zai-research`, `zai-competitor`, `zai-play`, `zai-cro` — 4 skills + 4 commands = 8 entries)
 *
 * Pure `tree`-layer module (zero imports from forest/land, zero secrets, zero phantom tools).
 *
 * @module tree/mcp-video-agent/zai-skills-global-marketing-templates
 */

import type { RawZaiManifestTemplate } from './zai-skills-rules-and-agents-templates';

const SKILL_RESEARCH_MD = `---
name: zai-research
description: $0.00 Decision-First ICP, Anti-Persona, Schwartz Awareness & 4-Bucket Provenance VoC Dossier — locks bounded B2B buyer persona, payback horizon (<=90d), anti-personas, and verified deal evidence (sourced_fact | operator_supplied_fact | labeled_inference | unresolved_gap) before any video script is drafted.
---

# ZAi Research (\`/zai-research\`) — \`$0.00\` Decision-First ICP & VoC Dossier

Lock a decision-scoped \`icp-voc-dossier.json\` and \`MarketingStrategyBriefV1\` (\`NO_ICP_NO_VIDEO_GATE\`) at \`$0.00\` before writing scripts or spending BYOK credits.

## Protocol

1. **Decision Question First:** State the concrete go/no-go question (e.g., *"Does verified EV, cookie survival, and switching pain justify rendering a 4K pack for <brand> targeting <ICP>?"*).
2. **4-Bucket Provenance Discipline:** Tag every signal strictly as \`sourced_fact\`, \`operator_supplied_fact\`, \`labeled_inference\`, or \`unresolved_gap\`. Gather verified deal economics via \`sophia_zai_hunt_deals\` and public product views via \`zai_local_capture_ui_proof\`.
3. **Bounded ICP + Anti-Personas:** Define \`primaryIcp\` (\`roleTitle\`, \`companyOrSpendProfile\`, \`paybackHorizonDays <= 90\`, \`buyingTrigger\`, \`concreteJobToBeDone\`). Reject catch-all audiences (\`"everyone"\`, \`"all users"\`, \`"general audience"\`). List \`>= 2\` \`antiPersonaExclusions\` to prevent 30–60d refund clawbacks.
4. **Persist & Handoff:** Record \`research/icp-voc-dossier.json\` via \`zai_local_marketing_playbook\` (\`action: "record_artifact"\`, \`stepId: "deal_and_icp_research"\`) so \`/zai-competitor\` and \`/zai-advise\` consume it incrementally without re-inventing personas.
`;

const CMD_RESEARCH_MD = `# /zai-research

Run \`$0.00\` decision-first ICP, Anti-Persona, Schwartz awareness, and 4-bucket VoC research (\`zai-research\` skill) using \`sophia_zai_hunt_deals\`, \`zai_local_capture_ui_proof\`, and \`zai_local_marketing_playbook\` (\`action: "record_artifact"\`).
`;

const SKILL_COMPETITOR_MD = `---
name: zai-competitor
description: $0.00 Incremental 4-Tier Competitor Intelligence & Fair Two-Sided Switching Wedge — consumes icp-voc-dossier.json without re-inventing personas and locks honest bestFor + notIdealFor caveats before script compilation.
---

# ZAi Competitor (\`/zai-competitor\`) — \`$0.00\` Two-Sided Switching Wedge

Build a fair, evidence-grounded competitor switching wedge (\`bestFor\` AND \`notIdealFor\`) without disparaging incumbents or fabricating pricing.

## Protocol

1. **Consume Existing ICP Dossier:** Load \`research/icp-voc-dossier.json\` from the active playbook (\`zai_local_marketing_playbook\` \`action: "status"\`) rather than re-inventing buyer personas.
2. **4-Tier Incumbent Map:** Identify 1–3 concrete incumbents (direct SaaS rival, category giant, manual spreadsheet/status-quo) and verify public terms via \`sophia_zai_hunt_deals\`.
3. **Fair Two-Sided Wedge:** Lock \`switchingTrigger\`, \`primaryAdvantage\`, \`bestFor\` (\`>= 12\` chars), and honest \`notIdealFor\` caveat (\`>= 12\` chars) so \`short_03\` (Product-Aware) and \`long_01\` (Most-Aware) convert skeptical B2B buyers with zero hype.
4. **Persist & Handoff:** Save \`research/competitor-wedge.json\` via \`zai_local_marketing_playbook\` (\`action: "record_artifact"\`, \`stepId: "competitor_wedge"\`).
`;

const CMD_COMPETITOR_MD = `# /zai-competitor

Run \`$0.00\` incremental competitor battlecard & two-sided switching wedge (\`zai-competitor\` skill) consuming \`icp-voc-dossier.json\` and recording \`research/competitor-wedge.json\` via \`zai_local_marketing_playbook\`.
`;

const SKILL_PLAY_MD = `---
name: zai-play
description: $0.00 Stateful 5-Template Affiliate SaaS Playbook Conductor — orchestrates offer-viability-discovery, high-ticket-b2b-saas, plg-self-serve-trial, versus-switching-sprint, and portfolio-winner-scale with 3-boundary authority (direction_lock != exit7_spend_approval != publish_distribution_approval), --fast collapse, automatic staleness propagation, and 8-field handoff packets.
---

# ZAi Play (\`/zai-play\`) — Stateful Marketing Playbook Conductor

Orchestrate multi-stage affiliate SaaS launches with durable state, 3-boundary human authority, and automatic upstream staleness protection.

## 5 Bundled Playbook Templates (\`zai_local_marketing_playbook\`)

- \`offer-viability-discovery\` (\`$0.00\` demand & deal probe -> \`GO_4K_PACK | PIVOT_ANGLE | KILL_DEAL\`)
- \`high-ticket-b2b-saas\` (Full 8-step recurring B2B SaaS launch)
- \`plg-self-serve-trial\` (Self-serve trial SaaS collapsing redundant competitor steps)
- \`versus-switching-sprint\` (\`Brand A vs Incumbent B\` switching wedge + GEO \`/compare\`)
- \`portfolio-winner-scale\` (\`--fast\`-eligible winner expansion across new awareness angles)

## 3-Boundary Human Authority Model

1. **\`direction_lock\` (\`$0.00\`):** Confirm strategic scope (\`GO_4K_PACK | PIVOT_ANGLE | KILL_DEAL\`) after \`positioning_offer_math\`.
2. **\`exit7_spend_approval\` (Paid BYOK):** NEVER approvable via MCP. Returns \`EXIT7_HUMAN_TTY_REQUIRED\` until human presses \`[A]\` in Radar or runs \`zai atoz approve\` in a real TTY.
3. **\`publish_distribution_approval\` (Public Feeds):** Separates staged Sophia Cloud sync (\`/zai-ship\`) from public social posting.

## Commands & Proportionality (\`--fast\`)

- Inspect templates: \`zai play templates\` or \`zai_local_marketing_playbook\` (\`action: "templates"\`).
- Advance next step: \`zai play next --slug <slug>\` (pass \`--fast\` when non-stale \`research/*.json\` already exist to collapse Steps 1–3 while preserving Spend Shield, Exit-7, \`/zai-review\`, and \`/zai-ship\`).
- Every \`record_artifact\` emits an 8-field Stage Handoff Packet in \`handoffs/<stepId>.json\` and propagates \`UPSTREAM_RESEARCH_STALE\` if upstream research changes.
`;

const CMD_PLAY_MD = `# /zai-play

Run the stateful 5-template Marketing Playbook conductor (\`zai-play\` skill) via \`zai_local_marketing_playbook\` or \`zai play <templates|create|status|next|blocked|gate|list>\` enforcing 3-boundary authority, 8-field handoff packets, and upstream staleness checks.
`;

const SKILL_CRO_MD = `---
name: zai-cro
description: $0.00 Ethical CRO, TRACKING_RELIABILITY_STOP_GATE & Post-Launch Bifurcated Triage — hard-stops with TRACKING_BASELINE_REQUIRED when SubID telemetry is below floor, designs pre-registered A/B hypotheses, and routes defects cleanly (/zai-fix vs /zai-cro vs direction_lock).
---

# ZAi CRO (\`/zai-cro\`) — \`$0.00\` Ethical Conversion Optimization & Triage

Optimize funnel conversion using real SubID telemetry and ethical behavioral counters — never dark patterns or invented lift estimates.

## Protocol

1. **\`TRACKING_RELIABILITY_STOP_GATE\`:** First pull real telemetry via \`sophia_pull_marketing_telemetry\` and verify baseline clicks via \`zai_local_marketing_playbook\` (\`action: "check_cro_readiness"\`). If observed clicks are below floor, HARD-STOP with \`TRACKING_BASELINE_REQUIRED\` and fix attribution before proposing copy experiments.
2. **Pre-Registered A/B Hypothesis:** Structure every experiment with \`becauseEvidence\`, \`changeTested\`, \`expectedPrimaryMetric\` (\`qualified_subid_outbound_ctr | calculator_completion_rate | trial_to_paid_conversion\`), \`targetSegment\`, and \`guardrailMetrics\`.
3. **Ethical Behavioral Counters Only:** Address \`migration_inertia\`, \`trial_skepticism\`, \`price_anchoring\`, \`attribution_risk\`, or \`setup_friction\` with transparent proof. Zero fake countdowns or fabricated earnings claims.
4. **Post-Launch Bifurcated Triage:**
   - Technical/media/audio/caption/sync defect -> route to \`/zai-fix\`.
   - Funnel/hook/CTA drop-off with verified tracking -> iterate in \`/zai-cro\`.
   - ICP or offer mismatch -> return to \`direction_lock\` in \`/zai-play\`.
`;

const CMD_CRO_MD = `# /zai-cro

Run \`$0.00\` ethical CRO & post-launch triage (\`zai-cro\` skill): verify baseline telemetry (\`sophia_pull_marketing_telemetry\` + \`zai_local_marketing_playbook\` \`action: "check_cro_readiness"\`), hard-stop on \`TRACKING_BASELINE_REQUIRED\`, and route defects cleanly (\`/zai-fix\` vs \`/zai-cro\` vs \`direction_lock\`).
`;

export const ZAI_GLOBAL_MARKETING_TEMPLATES: readonly RawZaiManifestTemplate[] = [
  { relativePath: '.claude/skills/zai-research/SKILL.md', content: SKILL_RESEARCH_MD },
  { relativePath: '.claude/commands/zai-research.md', content: CMD_RESEARCH_MD },
  { relativePath: '.claude/skills/zai-competitor/SKILL.md', content: SKILL_COMPETITOR_MD },
  { relativePath: '.claude/commands/zai-competitor.md', content: CMD_COMPETITOR_MD },
  { relativePath: '.claude/skills/zai-play/SKILL.md', content: SKILL_PLAY_MD },
  { relativePath: '.claude/commands/zai-play.md', content: CMD_PLAY_MD },
  { relativePath: '.claude/skills/zai-cro/SKILL.md', content: SKILL_CRO_MD },
  { relativePath: '.claude/commands/zai-cro.md', content: CMD_CRO_MD },
];
