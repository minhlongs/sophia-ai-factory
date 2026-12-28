/**
 * Deterministic SHA-256 MASTER ZAi Skills Manifest Builder (5-Layer Factory OS)
 *
 * Pure `tree`-layer module (zero `@/forest` or `@/land` imports, zero secrets,
 * zero internal server paths). Produces a digest-pinned manifest of canonical
 * ZAi workstation Claude rules (Layer 1), hermetic hooks (Layer 2), 4-tier agents
 * (Layer 3), and composable skills + slash commands (Layers 4 & 5) for `GET /api/zai/skills`.
 *
 * Every MCP tool identifier (`sophia_*` / `zai_local_*`) and `zai <cmd>` CLI
 * subcommand referenced in these templates MUST exist in `SOPHIA_MCP_TOOL_NAMES`,
 * `ZAI_LOCAL_MCP_TOOL_NAMES`, and `buildZeroIpMasterZaiCliScript()` (verified by
 * `zai-skills-vs-runtime-parity.test.ts`).
 *
 * @module tree/mcp-video-agent/zai-skills-manifest
 */

import { createHash } from 'node:crypto';
import {
  ZAI_HERMETIC_HOOK_FILENAMES,
  ZAI_HERMETIC_HOOK_SCRIPTS,
} from './zai-zero-ip-hermetic-hooks-template';
import { ZAI_CONTINUITY_AND_OPS_TEMPLATES } from './zai-skills-continuity-and-ops-templates';
import { ZAI_CORE_LIFECYCLE_TEMPLATES } from './zai-skills-core-lifecycle-templates';
import { ZAI_GLOBAL_MARKETING_TEMPLATES } from './zai-skills-global-marketing-templates';
import {
  ZAI_RULES_AND_AGENTS_TEMPLATES,
  type RawZaiManifestTemplate,
} from './zai-skills-rules-and-agents-templates';
import { ZAI_WORKFLOW_TEMPLATES } from './zai-workflow-deep-research-template';

export const ZAI_HARNESS_PROTOCOL_VERSION = '2026.12.98' as const;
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

const HOOK_MANIFEST_TEMPLATES: readonly RawZaiManifestTemplate[] = ZAI_HERMETIC_HOOK_FILENAMES.map(
  (fileName) => ({
    relativePath: `.claude/hooks/${fileName}`,
    content: ZAI_HERMETIC_HOOK_SCRIPTS[fileName],
  }),
);

const CANONICAL_SKILL_TEMPLATES: readonly RawZaiManifestTemplate[] = [
  ...ZAI_RULES_AND_AGENTS_TEMPLATES,
  ...ZAI_CORE_LIFECYCLE_TEMPLATES,
  ...ZAI_CONTINUITY_AND_OPS_TEMPLATES,
  ...ZAI_GLOBAL_MARKETING_TEMPLATES,
  ...HOOK_MANIFEST_TEMPLATES,
  ...ZAI_WORKFLOW_TEMPLATES,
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
