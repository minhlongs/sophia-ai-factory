/**
 * Highlight Scorer — 1-Key FAL_KEY (`fal-ai/any-llm`) primary scorer with
 * OpenRouter BYOK fallback and deterministic heuristic windowing safety net.
 */

import { resolveUserApiKey } from '@/tree/byok/resolve-user-api-key';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';
import { resilientChatCompletion } from '@/seed/inference/openrouter-client';
import { assertSafePublicHttpsUrl } from '@/seed/security/public-url-ssrf-guard';
import { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import {
  shouldAllowRequest,
  recordSuccess,
  recordFailure,
} from '@/seed/security/circuit-breaker';
import { classifyError, classifyHttpStatus } from '@/seed/types/failure-kind';
import {
  SCORE_MODEL,
  FAL_SCORE_MODEL,
  buildTranscriptText,
  buildScorePrompt,
  normalizeScoredClips,
  buildHeuristicHighlightClips,
  computeViralityScore99,
  computePromptMatchScore,
  type TranscriptSegment,
  type HighlightClip,
  type LlmClipResponse,
  type ScoreHighlightsOptions,
} from './highlight-scorer-prompt';

export type { TranscriptSegment, HighlightClip, ScoreHighlightsOptions };
export { buildHeuristicHighlightClips, computeViralityScore99, computePromptMatchScore };

const FAL_ANY_LLM_ENDPOINT = 'https://fal.run/fal-ai/any-llm';
const FAL_CIRCUIT_KEY = 'fal-highlight-scorer';
const FAL_TIMEOUT_MS = 25_000;

function parseClipsOrFallback(
  rawContent: string,
  transcript: TranscriptSegment[],
  applySweetSpotBonus: boolean,
  userId: string,
  options?: ScoreHighlightsOptions,
): HighlightClip[] {
  try {
    const jsonText = rawContent
      .replace(/^```[a-z]*\n?/m, '')
      .replace(/\n?```$/m, '')
      .trim();
    const parsed = JSON.parse(jsonText) as LlmClipResponse;
    if (!parsed || !Array.isArray(parsed.clips)) {
      logger.warn('[highlight-scorer] LLM JSON missing clips array, using heuristic fallback', {
        userId,
      });
      return buildHeuristicHighlightClips(transcript, options);
    }

    const clips = normalizeScoredClips(parsed, {
      ...options,
      applySweetSpotBonus,
      transcript,
    });
    if (clips.length === 0) {
      logger.warn('[highlight-scorer] LLM returned 0 in-range clips, using heuristic fallback', {
        userId,
      });
      return buildHeuristicHighlightClips(transcript, options);
    }

    return clips;
  } catch (err) {
    logger.warn('[highlight-scorer] Malformed LLM JSON, using heuristic fallback', {
      userId,
      error: toError(err).message,
    });
    return buildHeuristicHighlightClips(transcript, options);
  }
}

async function callFalAnyLlm(
  falKey: string,
  prompt: string,
  userId: string,
): Promise<string | null> {
  if (!shouldAllowRequest(FAL_CIRCUIT_KEY, userId)) {
    logger.warn('[highlight-scorer] Circuit breaker open for fal-highlight-scorer', { userId });
    return null;
  }

  try {
    assertSafePublicHttpsUrl(FAL_ANY_LLM_ENDPOINT);
    const response = await fetchRejectRedirects(FAL_ANY_LLM_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Key ${falKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: FAL_SCORE_MODEL,
        prompt,
      }),
      signal: AbortSignal.timeout(FAL_TIMEOUT_MS),
    });

    if (!response.ok) {
      recordFailure(FAL_CIRCUIT_KEY, classifyHttpStatus(response.status), userId);
      logger.warn('[highlight-scorer] fal-ai/any-llm HTTP error', {
        userId,
        status: response.status,
      });
      return null;
    }

    const data = (await response.json()) as { output?: unknown };
    if (typeof data.output !== 'string' || !data.output.trim()) {
      return null;
    }

    recordSuccess(FAL_CIRCUIT_KEY, userId);
    return data.output;
  } catch (err) {
    recordFailure(FAL_CIRCUIT_KEY, classifyError(err), userId);
    logger.warn('[highlight-scorer] fal-ai/any-llm request failed', {
      userId,
      error: toError(err).message,
    });
    return null;
  }
}

export async function scoreHighlights(
  userId: string,
  transcript: TranscriptSegment[],
  options?: ScoreHighlightsOptions,
): Promise<HighlightClip[]> {
  if (transcript.length === 0) {
    logger.warn('[highlight-scorer] Empty transcript, returning no clips');
    return [];
  }

  // Fail closed to customer BYOK — 1-Key FAL_KEY first, OpenRouter second.
  const falKey = await resolveUserApiKey(userId, 'fal-ai');
  const transcriptText = buildTranscriptText(transcript);
  const prompt = buildScorePrompt(transcriptText, options);

  if (falKey) {
    const falOutput = await callFalAnyLlm(falKey, prompt, userId);
    if (falOutput !== null) {
      const clips = parseClipsOrFallback(falOutput, transcript, true, userId, options);
      logger.info('[highlight-scorer] Scored highlights via fal-ai/any-llm', {
        userId,
        clipsFound: clips.length,
      });
      return clips;
    }

    const openRouterFallbackKey = await resolveUserApiKey(userId, 'openrouter');
    if (openRouterFallbackKey) {
      try {
        const content = await resilientChatCompletion(prompt, {
          openRouterKey: openRouterFallbackKey,
          anthropicKey: undefined,
          enableFallback: false,
          model: SCORE_MODEL,
        });
        const clips = parseClipsOrFallback(content, transcript, false, userId, options);
        logger.info('[highlight-scorer] Scored highlights via OpenRouter fallback', {
          userId,
          clipsFound: clips.length,
        });
        return clips;
      } catch (err) {
        logger.warn('[highlight-scorer] OpenRouter fallback failed, using heuristic clips', {
          userId,
          error: toError(err).message,
        });
      }
    }

    const heuristicClips = buildHeuristicHighlightClips(transcript, options);
    logger.info('[highlight-scorer] Scored highlights via heuristic fallback', {
      userId,
      clipsFound: heuristicClips.length,
    });
    return heuristicClips;
  }

  const openRouterKey = await resolveUserApiKey(userId, 'openrouter');
  if (!openRouterKey) {
    throw new Error(
      'No OpenRouter API key available (and no FAL_KEY configured). Configure 1-Key FAL_KEY in Setup Wizard.',
    );
  }

  try {
    const content = await resilientChatCompletion(prompt, {
      openRouterKey,
      anthropicKey: undefined,
      enableFallback: false,
      model: SCORE_MODEL,
    });

    const clips = parseClipsOrFallback(content, transcript, false, userId, options);
    logger.info('[highlight-scorer] Scored highlights', { userId, clipsFound: clips.length });
    return clips;
  } catch (err) {
    logger.error('[highlight-scorer] failed', toError(err), { userId });
    throw err;
  }
}
