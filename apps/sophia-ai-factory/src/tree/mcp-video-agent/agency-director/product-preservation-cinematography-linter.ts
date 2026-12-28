/**
 * Wave 111 — Product Preservation Block & 10-Tag Physical Cinematography Prompt Linter
 *
 * Clean-room MIT adaptation from `SamurAIGPT/open-ai-video-agent`
 * (commit `890b0feac425e02ef8b8c8101d5580f4a1bfaca7`, MIT License):
 * - Product Preservation Block (`[PRESERVE]` brand/claim/anti-fake-dashboard locks)
 * - 10-Tag Physical Cinematography Translator (`[SCENE]..[PRESERVE]`)
 * - Strips empty quality-slop buzzwords (`8K`, `epic`, `unreal engine`, `octane render`)
 * - Flags & resolves contradictory camera motion vectors in the same shot.
 * - Zero `muapi.ai` code, zero AGPL-3.0 code, zero external runtime dependencies.
 *
 * Layer: tree (pure TypeScript, zero forest/land imports)
 * @module tree/mcp-video-agent/agency-director/product-preservation-cinematography-linter
 */

import {
  auditPhysicalCameraEv100AndShutter,
  type PhysicalCameraEv100AuditResult,
} from './filament-color-and-exposure';

export interface ProductPreservationBlock {
  readonly productDomain: string;
  readonly mustPreserveBrandTokens: readonly string[];
  readonly approvedClaims: readonly string[];
  readonly prohibitedClaims: readonly string[];
  readonly forbidInventedDashboard: true;
}

export interface TenTagCinematographySpec {
  readonly scene: string;
  readonly subject: string;
  readonly composition: string;
  readonly camera: string;
  readonly lens: string;
  readonly light: string;
  readonly style: string;
  readonly sound: string;
  readonly timing: string;
  readonly preserve: string;
}

export interface CinematographyPromptLintResult {
  readonly compiledPrompt: string;
  readonly strippedBuzzwords: readonly string[];
  readonly contradictoryCameraVectors: readonly string[];
  readonly preserveGuardrailsAppended: boolean;
  readonly hasContradictions: boolean;
  readonly physicalExposureAudit: PhysicalCameraEv100AuditResult;
}

const QUALITY_SLOP_BUZZWORD_RULES: ReadonlyArray<{
  readonly label: string;
  readonly pattern: RegExp;
}> = [
  { label: '16k', pattern: /\b16k\b/gi },
  { label: '8k', pattern: /\b8k\b/gi },
  { label: 'photorealistic masterpiece', pattern: /\bphotorealistic\s+masterpiece\b/gi },
  { label: 'hyper-realistic', pattern: /\bhyper[\s-]?realistic\b/gi },
  { label: 'epic cinematic', pattern: /\bepic\s+cinematic\b/gi },
  { label: 'epic', pattern: /\bepic\b/gi },
  { label: 'unreal engine 5', pattern: /\bunreal\s+engine\s+5\b/gi },
  { label: 'unreal engine', pattern: /\bunreal\s+engine\b/gi },
  { label: 'octane render', pattern: /\boctane\s+render\b/gi },
];

interface CameraContradictionRule {
  readonly label: string;
  readonly first: RegExp;
  readonly second: RegExp;
}

const CAMERA_CONTRADICTION_RULES: readonly CameraContradictionRule[] = [
  {
    label: 'dolly in vs dolly out',
    first: /\b(?:dolly\s+in|push[\s-]+in)\b/i,
    second: /\b(?:dolly\s+out|pull[\s-]+out)\b/gi,
  },
  {
    label: 'pan left vs pan right',
    first: /\bpan\s+left\b/i,
    second: /\bpan\s+right\b/gi,
  },
  {
    label: 'tilt up vs tilt down',
    first: /\btilt\s+up\b/i,
    second: /\btilt\s+down\b/gi,
  },
  {
    label: 'locked-off static vs orbit/whip pan',
    first: /\b(?:locked[\s-]?off\s+static|locked\s+tripod|static\s+camera)\b/i,
    second: /\b(?:360\s+orbit|orbit(?:ing)?|whip\s+pan)\b/gi,
  },
];

const ANTI_FAKE_DASHBOARD_PRESERVE_TAIL =
  '[PRESERVE] strictly NO fake dashboard UI text, NO gibberish screens, NO watermarks';

const ANTI_FAKE_DASHBOARD_DETECT =
  /no\s+fake\s+dashboard\s+ui\s+text.*no\s+gibberish\s+screens/i;

function normalizePromptWhitespace(text: string): string {
  return text
    .replace(/[\r\n\t\u0000-\u001F]+/g, ' ')
    .replace(/\s*,\s*(?:,\s*)+/g, ', ')
    .replace(/\s*,\s*\./g, '.')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,;]+|[\s,;]+$/g, '');
}

function appendPreserveGuardrails(
  working: string,
  preservation?: ProductPreservationBlock,
): { readonly text: string; readonly appended: boolean } {
  if (ANTI_FAKE_DASHBOARD_DETECT.test(working)) {
    return { text: working, appended: false };
  }
  const brandLock =
    preservation && preservation.mustPreserveBrandTokens.length > 0
      ? ` Preserve exact brand context for ${preservation.productDomain} (${preservation.mustPreserveBrandTokens.slice(0, 4).join(', ')}).`
      : '';
  const separator = working ? (/[.!?]$/.test(working) ? ' ' : '. ') : '';
  return {
    text: `${working}${separator}${ANTI_FAKE_DASHBOARD_PRESERVE_TAIL}.${brandLock}`.trim(),
    appended: true,
  };
}

/**
 * Strips empty quality-slop buzzwords, flags & resolves contradictory camera vectors,
 * and appends `[PRESERVE]` anti-fake-dashboard guardrails for generative B-roll.
 */
export function lintAndCompileAgencyCinematographyPrompt(
  rawPrompt: string,
  preservation?: ProductPreservationBlock,
): CinematographyPromptLintResult {
  const strippedBuzzwords: string[] = [];
  const contradictoryCameraVectors: string[] = [];
  let working = rawPrompt;

  for (const rule of QUALITY_SLOP_BUZZWORD_RULES) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(working)) {
      strippedBuzzwords.push(rule.label);
      rule.pattern.lastIndex = 0;
      working = working.replace(rule.pattern, ' ');
    }
    rule.pattern.lastIndex = 0;
  }

  for (const rule of CAMERA_CONTRADICTION_RULES) {
    rule.second.lastIndex = 0;
    if (rule.first.test(working) && rule.second.test(working)) {
      contradictoryCameraVectors.push(rule.label);
      rule.second.lastIndex = 0;
      working = working.replace(rule.second, ' ');
    }
    rule.second.lastIndex = 0;
  }

  const guarded = appendPreserveGuardrails(normalizePromptWhitespace(working), preservation);
  const physicalExposureAudit = auditPhysicalCameraEv100AndShutter({ promptText: guarded.text });

  return {
    compiledPrompt: guarded.text,
    strippedBuzzwords,
    contradictoryCameraVectors,
    preserveGuardrailsAppended: guarded.appended,
    hasContradictions: contradictoryCameraVectors.length > 0,
    physicalExposureAudit,
  };
}

/**
 * Compiles a structured 10-Tag Physical Cinematography specification (`[SCENE]..[PRESERVE]`)
 * and runs it through the buzzword/contradiction/preservation linter.
 */
export function compileTenTagCinematographyPrompt(
  spec: TenTagCinematographySpec,
  preservation?: ProductPreservationBlock,
): CinematographyPromptLintResult {
  const tagged = [
    `[SCENE] ${spec.scene.trim()}`,
    `[SUBJECT] ${spec.subject.trim()}`,
    `[COMPOSITION] ${spec.composition.trim()}`,
    `[CAMERA] ${spec.camera.trim()}`,
    `[LENS] ${spec.lens.trim()}`,
    `[LIGHT] ${spec.light.trim()}`,
    `[STYLE] ${spec.style.trim()}`,
    `[SOUND] ${spec.sound.trim()}`,
    `[TIMING] ${spec.timing.trim()}`,
    `[PRESERVE] ${spec.preserve.trim()}`,
  ].join(' ');

  return lintAndCompileAgencyCinematographyPrompt(tagged, preservation);
}
