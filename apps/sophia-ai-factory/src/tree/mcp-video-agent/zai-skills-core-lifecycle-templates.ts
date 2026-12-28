/**
 * ZAiKit Layer 4 & 5 Core Composable Lifecycle Spine Templates
 * (`zai-advise`, `zai-plan`, `zai-cook`, `zai-fix`, `zai-review`, `zai-ship`, `zai-atoz`)
 *
 * Pure `tree`-layer module (zero imports from forest/land, zero secrets, zero phantom tools).
 *
 * @module tree/mcp-video-agent/zai-skills-core-lifecycle-templates
 */

import type { RawZaiManifestTemplate } from './zai-skills-rules-and-agents-templates';

const SKILL_ADVISE_MD = `---
name: zai-advise
description: Affiliate-specialized $0.00 Strategic Advisor — scouts offer/UI proof via @zai-scout, runs a 1-question-at-a-time pushback interview, previews visual outcome & ~$2.17 cost, and emits a GO/PIVOT/SKIP verdict + ZAi Campaign Handoff Brief. Strictly $0.00 read-only.
---

# ZAi Advise (\`/zai-advise\`) — \`$0.00\` Affiliate Strategy & Scope Lock

Strictly \`$0.00\` read-only advisor. Never spend BYOK credits and never run \`zai atoz approve\`.

## 5-Step Protocol

1. **Reuse Confirmed Brief & Research:** If the session already holds a confirmed \`ZAi Campaign Handoff Brief\` or non-stale \`research/icp-voc-dossier.json\`, consume them incrementally without re-asking locked fields or re-inventing personas.
2. **Pre-Interview \`$0.00\` Scout (\`@zai-scout\`) & On-Demand \`/zai-deep-research\`:** Run \`sophia_zai_hunt_deals\`, \`sophia_check_byok_balance\`, \`zai_local_preflight_doctor\`, plus \`zai_local_capture_ui_proof\` (if target URL given) or \`zai_local_inspect_video\` (if broken video given). When \`research/deep-research-dossier.json\` is missing/stale (\`>7d\`), the deal is unverified/outside catalog, or 10-country/\`versus\` intelligence is needed, launch \`Workflow({ scriptPath: ".claude/workflows/zai-deep-research.js", args })\` (or fallback \`/zai-deep-research\` via \`zai_local_marketing_playbook\` \`action: "deep_research"\` if \`disableWorkflows: true\`) to scan \`COOKIE_SHORTER_THAN_TRIAL_TRAP\` and rank markets before locking scope.
3. **\`HARD-GATE-ONE-QUESTION\` Interview:** Ask ONE concise question at a time until offer, audience, locale (\`vi\`/\`en\`), 3 Short hook angles, and budget cap are crystal clear. Challenge weak assumptions (cookie-vs-trial friction, DOM login walls, generic hooks).
4. **Visual Outcome & Cost Preview:** Show the exact 1-Long (16:9 Corner-PiP 4K) + 3-Short (9:16 4K) deliverable structure, non-linear Agency EDL (Dual-Clock coherence + Single-Variable SubID Variant Matrix), UI proof status, and estimated \`~$2.17\` BYOK cost.
5. **Honest Verdict & Handoff Brief:** Issue \`GO | PIVOT | SKIP\` (consult \`@zai-kongming\` when \`--deep\` or high-stakes trade-offs apply) and output a structured \`ZAi Campaign Handoff Brief\` ready for \`/zai-plan\` or \`/zai-atoz\`.
`;

const CMD_ADVISE_MD = `# /zai-advise

Run the \`$0.00\` affiliate strategy advisor (\`zai-advise\` skill): scout offer & UI proof via \`@zai-scout\`, interview 1 question at a time (\`HARD-GATE-ONE-QUESTION\`), preview the 4K pack outcome & \`~$2.17\` cost, and deliver \`GO | PIVOT | SKIP\` + \`ZAi Campaign Handoff Brief\`. Strictly read-only (\`$0.00\`).
`;

const SKILL_PLAN_MD = `---
name: zai-plan
description: $0.00 Campaign Blueprint & 4-Slot Storyboard Builder — plans 1-Long + 3-Short scripts (conversion score >= 85), verifies $0.00 UI proof grid, and outputs a Ready | Blocked | Decision required preflight matrix without spending BYOK.
---

# ZAi Plan (\`/zai-plan\`) — \`$0.00\` Campaign Blueprint & Storyboard

Build a verified, spend-free campaign blueprint before Exit-7.

## Steps & Sub-Modes (\`validate\` | \`red-team\` | \`--advice\`)

1. **Verify \`$0.00\` UI Proof & Strategy Gate:** Reuse cached \`ui-proof-grid-2x2.png\` if present, or delegate \`zai_local_capture_ui_proof\` to \`@zai-scout\`. Main Brain (\`opus\`) MUST call \`Read()\` on \`ui-proof-grid-2x2.png\` to verify 4 clean product views (or retry alternate \`candidateUrls\` / explicit \`allowDataDrivenUi: true\`).
2. **Draft Awareness-Locked 4-Slot Funnel (\`@zai-director\`):** Call \`sophia_plan_1long_3short_funnel\` enforcing \`NO_ICP_NO_VIDEO_GATE\` + \`CLAIM_VS_EVIDENCE_RECONCILIATION_GATE\` (\`short_01\` problem-aware, \`short_02\` solution-aware, \`short_03\` product-aware, \`long_01\` most-aware) and verify conversion score \`>= 85\` via \`sophia_score_video_conversion\`. Enforce the 4 Hook Archetypes (\`resultFirst\`, \`switchFromExpensive\`, \`rapidStepByStep\`, \`contrarian\`), Fake-Experience Ban (\`forbidFirstPersonFakeExperience\`), \`presentationMode\` (\`kol_and_screen\` vs \`screen_only\`), Niche KOL Roster reuse (\`zai_local_marketing_playbook\` \`action: "kol_roster_match"\`), and 3-AI Native Trio Script Audit (\`action: "native_trio_audit"\`, explicit \`humanNativeReviewed: false\`). Call \`/zai-deep-research\` on-demand if \`research/deep-research-dossier.json\` is missing or stale.
3. **Validate / Red-Team / \`--advice\`:**
   - \`/zai-plan validate\`: run deterministic \`NO_ICP_NO_VIDEO_GATE\` + \`CLAIM_VS_EVIDENCE_RECONCILIATION_GATE\` + \`zai_local_spend_shield\` + \`sophia_check_byok_balance\` + \`zai_local_preflight_doctor\`.
   - \`/zai-plan red-team\`: run 5-persona adversarial pre-mortem (\`/zai-predict\`) before Exit-7 spend.
   - \`--advice\`: insert a zero-question \`@zai-kongming\` advisory checkpoint without weakening review or Exit-7 gates.
4. **Pre-Spend Verdict:** Invoke \`@zai-suntzu\` and record \`zai_local_record_visual_verdict\` (\`gate: "pre"\`). Emit readiness matrix: \`Ready | Blocked | Decision required\`. Never auto-spend BYOK.
`;

const CMD_PLAN_MD = `# /zai-plan

Build a \`$0.00\` 1-Long + 3-Short campaign blueprint (\`zai-plan\` skill): verify \`ui-proof-grid-2x2.png\` via \`Read()\`, draft grounded scripts (\`sophia_plan_1long_3short_funnel\` + \`sophia_score_video_conversion >= 85\`), check \`zai_local_spend_shield\`, and emit a \`Ready | Blocked | Decision required\` matrix.
`;

const SKILL_COOK_MD = `---
name: zai-cook
description: Authorized 4K Pack Builder — executes an Exit-7-approved storyboard reusing 7-day cached stems, muxes 4K Corner-PiP + 118 BPM ducked BGM + Dual-Mode Captions locally, holds MP4s for isolated /zai-review, and writes a redacted campaign journal.
---

# ZAi Cook (\`/zai-cook\`) — Authorized 4K Pack Builder

Execute an Exit-7-approved campaign blueprint with zero premature cloud sync.

## Steps (\`--fast\` & \`--advice\` Supported)

1. **Verify Human Exit-7 Approval & Proportionality (\`--fast\` / \`--advice\`):** Confirm \`zai_local_wait_exit7_approval\` returns \`status: "APPROVED"\` and verify integer \`USD_cents\` budget via \`zai_local_spend_shield\`. With \`--fast\`, skip duplicate research when valid non-stale \`research/*.json\` already exist while preserving Spend Shield, Exit-7 \`[A]\`, \`/zai-review\`, and \`/zai-ship\`. Pass \`--advice\` for a \`@zai-kongming\` trade-off checkpoint.
2. **BYOK Stem Synthesis (Reuse 7-Day Cache):** Dispatch \`sophia_execute_marketing_campaign\` reusing any cached stems reported by \`zai_local_spend_shield\`.
3. **Local 4K Moving-Screencast + Corner-PiP Mux:** Run \`zai_local_mux_or_remux_pack\` (\`pip_bottom_right\` / \`pip_bottom_left\`) to compose \`long_01.mp4\` (16:9 live scrolling website screencast + Corner-PiP KOL) and \`short_01..03.mp4\` (9:16 multi-cut live screencast), emitting all 4 \`*-all-scenes-grid.png\` contact sheets. **Anti-Slide Law:** NEVER hand-craft dark HTML text/comparison slide decks (\`#0F1016\` slides) or ad-hoc FFmpeg slide scripts in place of live target SaaS browser screencasts — even on \`versus\` competitor comparison campaigns, always screencast the real scrolling target SaaS website via \`zai_local_capture_ui_proof\` and overlay compact comparison badges.
4. **Hold Local for Review & Journal:** Keep unreviewed MP4s local until isolated \`/zai-review\` passes. Record the build milestone via \`zai_local_session_watzup\` (\`mode: "journal"\`).
`;

const CMD_COOK_MD = `# /zai-cook

Execute an Exit-7-approved 4K campaign (\`zai-cook\` skill): verify approval via \`zai_local_wait_exit7_approval\`, synthesize stems (\`sophia_execute_marketing_campaign\`), mux locally (\`zai_local_mux_or_remux_pack\`), hold MP4s for \`/zai-review\`, and log via \`zai_local_session_watzup\`.
`;

const SKILL_FIX_MD = `---
name: zai-fix
description: $0.00 Cause-First Media, UI & Sync Repair — diagnoses concrete defects via zai_local_inspect_video and zai_local_preflight_doctor, delegates $0.00 local repair to @zai-fixer, verifies before/after, and escalates to @zai-kongming after 2 failed attempts.
---

# ZAi Fix (\`/zai-fix\`) — \`$0.00\` Cause-First Forensic Repair

Fix broken framing, audio pops, caption collisions, UI captures, or failed Web UI sync at \`$0.00\` BYOK spend.

## Steps

1. **Prove Root Cause:** Run \`zai_local_inspect_video\` (\`pops\`, \`audio\`, \`crop\`, \`strip\`) and \`zai_local_preflight_doctor\`. Never guess.
2. **Delegate Bounded Repair (\`@zai-fixer\`):** Pass exact defect evidence and file paths to \`@zai-fixer\` (\`sonnet\`) to execute \`$0.00\` \`zai_local_mux_or_remux_pack\` or \`zai_local_capture_ui_proof\`. On \`SLIDE_SLOP_REJECTED\` (>35% frozen screen), re-record real scrolling website screencasts via \`zai_local_capture_ui_proof\` and remux via \`zai_local_mux_or_remux_pack\` — NEVER improvise dark HTML text/comparison slide decks (\`#0F1016\` slides) or ad-hoc FFmpeg slide scripts.
3. **Verify Before/After:** Re-run \`zai_local_inspect_video\` and confirm the defect is gone without introducing new regressions.
4. **Escalation, \`--advice\` & Spend Law (\`MAX_SAME_STEP_RETRIES = 3\` / \`TIMES = 3\`):** Pass \`--advice\` at any tricky trade-off for zero-question \`@zai-kongming\` counsel; enforce the \`TIMES = 3\` (\`MAX_SAME_STEP_RETRIES = 3\`) retry circuit breaker — after 2 failed attempts (or attempt \`> 3\` on the same step), halt blind retries and escalate to \`@zai-kongming\` or the human operator. Never re-spend \`fal.ai\` credits without explicit human TTY Exit-7 re-authorization.
`;

const CMD_FIX_MD = `# /zai-fix

Run \`$0.00\` cause-first repair (\`zai-fix\` skill): diagnose with \`zai_local_inspect_video\` + \`zai_local_preflight_doctor\`, delegate bounded local repair to \`@zai-fixer\` (\`zai_local_mux_or_remux_pack\` / \`zai_local_capture_ui_proof\`), verify before/after, and escalate to \`@zai-kongming\` after 2 failed tries.
`;

const SKILL_REVIEW_MD = `---
name: zai-review
description: Isolated Multimodal & Microscope Quality Gate — spawns fresh-context @zai-suntzu with only contract + receipt + 4 contact sheets, runs zai_local_inspect_video + Read(), persists suntzu-visual-verdict.json, enforces Round 2+ Scope Freeze, and routes AMEND to $0.00 /zai-fix.
---

# ZAi Review (\`/zai-review\`) — Isolated Multimodal Quality Gate

Every rendered 4K pack MUST pass isolated review before \`/zai-ship\`.

## Steps

1. **Clean-Room Isolation:** Spawn a fresh \`@zai-suntzu\` (\`opus\`) given ONLY \`contract.json\` / handoff brief + \`video-production-receipt.json\` + the 4 \`*-all-scenes-grid.png\` paths (zero orchestrator conversation history).
2. **Microscope + Vision Audit:** \`@zai-suntzu\` runs \`zai_local_inspect_video\` (\`pops\`, \`audio\`, and \`crop\`/\`strip\` \`1:1\` zoom as needed) and calls \`Read()\` on all 4 \`*-all-scenes-grid.png\` grids to grade all 5 criteria (\`uiProofVisible\`, \`humanHeadFramingIntact\`, \`badgeMatchesVisual\`, \`threeShortsDistinct\`, \`captionSafeZoneClear\`).
3. **Persist Verdict & Mechanical Anti-Slide Gate:** Record \`suntzu-visual-verdict.json\` via \`zai_local_record_visual_verdict\` (\`PASS | CONDITIONAL_PASS | AMEND | FAIL\`). Static slide decks (\`#0F1016\` HTML comparison slides or ad-hoc FFmpeg slide scripts with >35% frozen duration) are mechanically blocked with \`SLIDE_SLOP_REJECTED\` — even on \`versus\` comparison campaigns, require real scrolling target SaaS website screencasts with compact comparison badges.
4. **Self-Heal Loop:** On \`AMEND\`, run \`$0.00\` \`/zai-fix\` and re-review under Round 2+ Scope Freeze (\`newScopeAdded: false\`). Escalate Round 3 blockers to \`@zai-kongming\`.
`;

const CMD_REVIEW_MD = `# /zai-review

Run the isolated multimodal quality gate (\`zai-review\` skill): spawn fresh-context \`@zai-suntzu\` to run \`zai_local_inspect_video\` + \`Read()\` on all 4 \`*-all-scenes-grid.png\` sheets, persist \`suntzu-visual-verdict.json\` via \`zai_local_record_visual_verdict\`, and trigger \`$0.00\` \`/zai-fix\` on \`AMEND\`.
`;

const SKILL_SHIP_MD = `---
name: zai-ship
description: Fail-Closed Cloud Sync & GEO Distribution Pipeline — verifies PASS/CONDITIONAL_PASS suntzu-visual-verdict.json, syncs all 4 4K slots + GEO/SEO pack + prime schedule to Sophia Web UI, checks social channel readiness, verifies live receipts, and logs journal.
---

# ZAi Ship (\`/zai-ship\`) — Fail-Closed Cloud Sync & Distribution

Never upload unreviewed MP4s. HTTP 200 alone is not proof — verify live sync receipts.

## Steps

1. **Fail-Closed Visual Gate Check:** Confirm \`suntzu-visual-verdict.json\` exists with \`verdict: "PASS" | "CONDITIONAL_PASS"\` and matching MP4 SHA-256 digests. If missing or \`AMEND\`/\`FAIL\`, stop and run \`/zai-review\`.
2. **Sync 4K Pack & GEO Assets:** Call \`sophia_execute_marketing_campaign\` (\`initiate_media_sync\` -> \`commit_media_sync\`, or \`stage_local_pack_metadata\` when \`fal.storage\` is \`$0.00\` without BYOS R2), plus \`sophia_compile_geo_seo_pack\` and \`sophia_compute_prime_schedule\`.
3. **Channel & Receipt Verification:** Check \`sophia_check_social_channel_readiness\` and verify every slot's remote video URL / handoff receipt is present.
4. **Record Journal:** Persist a redacted completion entry via \`zai_local_session_watzup\` (\`mode: "journal"\`).
`;

const CMD_SHIP_MD = `# /zai-ship

Run fail-closed cloud sync & distribution (\`zai-ship\` skill): verify \`suntzu-visual-verdict.json\` is \`PASS | CONDITIONAL_PASS\`, sync all 4 4K slots (\`sophia_execute_marketing_campaign\`) + \`sophia_compile_geo_seo_pack\` + \`sophia_compute_prime_schedule\`, verify \`sophia_check_social_channel_readiness\`, and journal via \`zai_local_session_watzup\`.
`;

const SKILL_ATOZ_MD = `---
name: zai-atoz
description: DRY 5-Layer ZAi A-to-Z Composition Conductor — composes zai-advise (Gate 1 Lock), zai-plan (Mach 1 $0.00 prep), ONE Exit-7 [A] spend gate with reactive zai_local_wait_exit7_approval wakeup, and unbroken Mach 2 (zai-cook -> isolated zai-review + $0.00 zai-fix -> fail-closed zai-ship).
---

# ZAi A-to-Z (\`/zai-atoz\`) — DRY Composition Conductor

Composes the 5-layer ZAiKit lifecycle spine by reference — never fork sub-skill bodies.

## Gate 1 — Lock (\`$0.00\`, Composes \`zai-advise\`, \`--fast\` & \`--advice\` Supported)

- Run \`zai-advise\` (reusing any confirmed \`ZAi Campaign Handoff Brief\`, non-stale \`research/*.json\` under \`--fast\`, and cached \`ui-proof-grid-2x2.png\` with \`0\` duplicate questions or captures; pass \`--advice\` for an explicit \`@zai-kongming\` checkpoint).
- Close Gate 1 with ONE explicit \`Confirm | Edit | Abort\` confirmation showing Objective, Done means, Out of scope, and Budget cap.

## Mạch 1 — Unbroken \`$0.00\` Pre-Spend Stretch (Composes \`zai-plan\`)

- Execute \`zai-plan\` end to end (launching \`Workflow({ scriptPath: ".claude/workflows/zai-deep-research.js", args })\` on-demand when \`research/deep-research-dossier.json\` is missing/stale \`>7d\`, unverified, or 10-country localization is requested): \`@zai-scout\` preflight + UI proof \`Read()\`, \`@zai-director\` 1-Long + 3-Short grounded scripts (\`>= 85\`, Clean-Pixel MP4 default, 3-AI Native Trio audit), \`zai_local_spend_shield\`, and pre-spend \`@zai-suntzu\` audit.
- Halt at **ONE single consolidated Exit-7 \`[A]\` spend boundary** and instruct the human operator to press \`[A]\` / \`Option+A\` in Radar (or run \`zai atoz approve\` in a real TTY).

## Reactive \`[A]\` Auto-Wakeup & Mạch 2 — Unbroken Post-\`[A]\` Delivery

- Poll \`zai_local_wait_exit7_approval\` (\`waitSec: 30, pollMs: 1000\`). The instant \`status === "APPROVED"\` arrives, resume Mạch 2 automatically without extra check-ins:
  1. **\`zai-cook\`:** Compile Agency EDL (\`compile_agency_edl\`), render \`1-Checkpoint\` preview (\`checkpointOnly: true\` -> \`checkpoint.html\` Blind A/B ballot), then full local 4K Corner-PiP + DOM Focal Card + 48kHz Arithmetic Foley SFX mux (holding MP4s local — deferred Web UI sync).
  2. **\`zai-review\`:** Isolated fresh-context \`@zai-suntzu\` multimodal Vision + Microscope audit (\`qa_bundle\` + \`unplannedJerkCount\` + 5-Dimension Blind Taste Review + Copy-Budget gate; self-healing \`AMEND\` via \`$0.00\` \`zai-fix\`, guarded by \`MAX_SAME_STEP_RETRIES = 3\` / \`TIMES = 3\` retry circuit breaker so repair loops never spin infinitely).
  3. **\`zai-ship\`:** Fail-closed Sophia Web UI sync + GEO/SEO pack + live receipt verification + journal -> \`DONE\`.
`;

const CMD_ATOZ_MD = `# /zai-atoz

Execute the DRY 5-layer ZAi A-to-Z lifecycle conductor (\`zai-atoz\` skill):
- **Gate 1 (Lock):** Compose \`zai-advise\` -> \`Confirm | Edit | Abort\`.
- **Mạch 1 (\`$0.00\`):** Compose \`zai-plan\` -> halt at ONE Exit-7 \`[A]\` boundary.
- **Reactive \`[A]\` Wakeup & Mạch 2:** Poll \`zai_local_wait_exit7_approval\` -> auto-run \`zai-cook\` -> isolated \`zai-review\` (+ \`$0.00\` \`zai-fix\`) -> fail-closed \`zai-ship\` -> \`DONE\`.
`;

export const ZAI_CORE_LIFECYCLE_TEMPLATES: readonly RawZaiManifestTemplate[] = [
  { relativePath: '.claude/skills/zai-advise/SKILL.md', content: SKILL_ADVISE_MD },
  { relativePath: '.claude/commands/zai-advise.md', content: CMD_ADVISE_MD },
  { relativePath: '.claude/skills/zai-plan/SKILL.md', content: SKILL_PLAN_MD },
  { relativePath: '.claude/commands/zai-plan.md', content: CMD_PLAN_MD },
  { relativePath: '.claude/skills/zai-cook/SKILL.md', content: SKILL_COOK_MD },
  { relativePath: '.claude/commands/zai-cook.md', content: CMD_COOK_MD },
  { relativePath: '.claude/skills/zai-fix/SKILL.md', content: SKILL_FIX_MD },
  { relativePath: '.claude/commands/zai-fix.md', content: CMD_FIX_MD },
  { relativePath: '.claude/skills/zai-review/SKILL.md', content: SKILL_REVIEW_MD },
  { relativePath: '.claude/commands/zai-review.md', content: CMD_REVIEW_MD },
  { relativePath: '.claude/skills/zai-ship/SKILL.md', content: SKILL_SHIP_MD },
  { relativePath: '.claude/commands/zai-ship.md', content: CMD_SHIP_MD },
  { relativePath: '.claude/skills/zai-atoz/SKILL.md', content: SKILL_ATOZ_MD },
  { relativePath: '.claude/commands/zai-atoz.md', content: CMD_ATOZ_MD },
];
