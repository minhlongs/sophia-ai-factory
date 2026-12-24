/**
 * De-AI UGC Script Resolution, Word-Timing Merging & Real UI Screenshot Helpers
 * for the Niche Video Campaign Dispatcher.
 *
 * Keeps Phase 1 (BYOK LLM spoken UGC script synthesis) and Phase 2 (locked script
 * hash verification) 100% deterministic across CEO approval handoff while collecting
 * real ElevenLabs millisecond word timings and real SaaS UI screenshots.
 *
 * Layer: forest (reusable infrastructure orchestrator helper)
 * @module forest/inngest/functions/niche-video-dispatcher-deai-helpers
 */

import type { WordTiming } from '@/seed/ai/elevenlabs-ugc-helpers';
import type { GlobalVideoLocale } from '@/seed/i18n/global-video-languages';
import type { ScriptProofCard } from '@/seed/inngest/events/pipeline-autonomous-events';
import { isSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import type { NicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';
import {
  synthesizeNicheScript,
  type SynthesizedCampaignScript,
  type SynthesizeScriptOptions,
} from '@/tree/video/render/niche-script-synthesizer';
import { synthesizeHumanUgcScriptWithByokLlm } from '@/tree/video/ugc-authenticity';

const MAX_STORED_WORD_TIMINGS = 240;
const MAX_REAL_UI_SCREENSHOTS = 6;

export interface CompactWordTiming {
  readonly word: string;
  readonly startSec: number;
  readonly endSec: number;
}

/**
 * Resolves the campaign script with 100% Phase-1/Phase-2 approval hash parity:
 *  - When `lockedScriptBody` is present (Phase 2 or pre-staged Phase 1), reuses
 *    that exact narration string deterministically without re-calling the LLM.
 *  - When staging a fresh Phase 1 draft (`!approvalId`), invokes the BYOK LLM
 *    spoken UGC script writer (falling back cleanly to natural creator variants).
 *  - When resuming a legacy Phase 2 approval row without `lockedScriptBody`,
 *    uses deterministic `synthesizeNicheScript` so legacy hashes still match.
 */
export async function resolveScriptForDispatch(params: {
  plan: NicheVideoCampaignPlan;
  userId: string;
  tenantId: string;
  locale?: 'en' | 'vi';
  videoLanguage?: GlobalVideoLocale;
  approvalId?: string;
  lockedScriptBody?: string;
  scriptOptions?: SynthesizeScriptOptions;
}): Promise<SynthesizedCampaignScript> {
  const {
    plan,
    userId,
    tenantId,
    locale,
    videoLanguage,
    approvalId,
    lockedScriptBody,
    scriptOptions,
  } = params;
  const trimmedLocked = lockedScriptBody?.trim();
  if (trimmedLocked) {
    const base = synthesizeNicheScript(plan, locale, scriptOptions);
    const sentences = trimmedLocked.split(/(?<=[.!?])\s+/).filter(Boolean);
    const scenes = base.scenes.map((scene, idx) => ({
      ...scene,
      narrationText: sentences[idx] ?? (idx === 0 ? trimmedLocked : scene.narrationText),
    }));
    return {
      ...base,
      scenes,
      fullNarration: trimmedLocked,
    };
  }

  if (!approvalId) {
    const generated = await synthesizeHumanUgcScriptWithByokLlm({
      plan,
      userId,
      tenantId,
      locale: videoLanguage ?? locale,
      options: scriptOptions,
    });
    return { ...generated, fullNarration: generated.fullNarration.trim() };
  }

  const deterministic = synthesizeNicheScript(plan, locale, scriptOptions);
  return { ...deterministic, fullNarration: deterministic.fullNarration.trim() };
}

/**
 * Extracts deduplicated, SSRF-safe HTTPS real SaaS UI screenshot URLs from a
 * `ScriptProofCard` in priority order (`liveScreenshotUrl` -> `featureImageUrls` -> `ogImageUrl`).
 */
export function collectProofCardUiScreenshots(
  proofCard?: ScriptProofCard | null,
): string[] {
  if (!proofCard) return [];
  const candidates: Array<string | undefined> = [
    proofCard.liveScreenshotUrl,
    ...(proofCard.featureImageUrls ?? []),
    proofCard.ogImageUrl,
  ];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of candidates) {
    const trimmed = raw?.trim();
    if (!trimmed || seen.has(trimmed) || !isSafePublicHttpsUrl(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
    if (result.length >= MAX_REAL_UI_SCREENSHOTS) break;
  }
  return result;
}

function roundMsPrecisionSec(sec: number): number {
  return Math.round(sec * 1000) / 1000;
}

function sanitizeWordTimingEntry(entry: WordTiming, offsetSec: number): CompactWordTiming | null {
  const word = typeof entry.word === 'string' ? entry.word.trim() : '';
  if (!word) return null;
  const startSec = Number.isFinite(entry.startSec)
    ? Math.max(0, roundMsPrecisionSec(entry.startSec + offsetSec))
    : -1;
  const endSec = Number.isFinite(entry.endSec)
    ? Math.max(startSec, roundMsPrecisionSec(entry.endSec + offsetSec))
    : -1;
  if (startSec < 0 || endSec < startSec) return null;
  return { word, startSec, endSec };
}

function appendShiftedTimings(
  target: CompactWordTiming[],
  entries: readonly WordTiming[] | undefined,
  offsetSec: number,
): number {
  let maxEndSec = offsetSec;
  if (!entries?.length) return maxEndSec;
  for (const entry of entries) {
    if (target.length >= MAX_STORED_WORD_TIMINGS) break;
    const clean = sanitizeWordTimingEntry(entry, offsetSec);
    if (!clean) continue;
    target.push(clean);
    if (clean.endSec > maxEndSec) maxEndSec = clean.endSec;
  }
  return maxEndSec;
}

/**
 * Combines A-Roll (0s-based) and B-Roll (shifted by A-Roll duration) ElevenLabs
 * millisecond-precision word timings into a single capped array for `dispatch_json` persistence.
 */
export function mergeCombinedWordTimings(params: {
  aRollTimings?: readonly WordTiming[];
  aRollDurationSec?: number;
  primaryTimings?: readonly WordTiming[];
}): CompactWordTiming[] {
  const combined: CompactWordTiming[] = [];
  let bRollOffsetSec = appendShiftedTimings(combined, params.aRollTimings, 0);
  if (
    typeof params.aRollDurationSec === 'number' &&
    Number.isFinite(params.aRollDurationSec) &&
    params.aRollDurationSec > 0
  ) {
    bRollOffsetSec = Math.max(bRollOffsetSec, roundMsPrecisionSec(params.aRollDurationSec));
  }
  appendShiftedTimings(combined, params.primaryTimings, bRollOffsetSec);
  return combined;
}
