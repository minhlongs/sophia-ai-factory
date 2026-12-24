/**
 * BYOK OpenRouter / Anthropic Spoken-UGC Script Writer
 *
 * Uses customer BYOK OpenRouter (with runtime fallback to Anthropic) keys to
 * generate anti-AI-slop spoken UGC scripts grounded in ProofCard facts.
 * Falls back cleanly to multi-variant offline `synthesizeNicheScript`.
 *
 * Layer: tree (imports seed + tree only)
 * @module tree/video/ugc-authenticity/llm-ugc-script-writer
 */

import {
  normalizeGlobalVideoLocale,
  type GlobalVideoLocale,
} from '@/seed/i18n/global-video-languages';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { FailureKind } from '@/seed/types/failure-kind';
import { logger } from '@/seed/utils/logger-utility';
import { lookupUserApiKey } from '@/tree/byok/user-api-key-store';
import type { NicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';
import { normalizeVanityCouponCode } from '@/tree/video/commercial-spine/commercial-script-cta-sanitizer';
import {
  synthesizeNicheScript,
  type SynthesizedCampaignScript,
  type SynthesizeScriptOptions,
} from '@/tree/video/render/niche-script-synthesizer';
import {
  buildAntiSlopDirectorSystemPrompt,
  buildUgcUserPrompt,
  mapLlmScenesToCampaignScript,
  parseLlmUgcScenesJson,
} from './llm-ugc-prompt-builder';
import {
  classifyProviderHttpStatus,
  classifyProviderThrowError,
  fetchStrictNoRedirect,
  shortByokKeyHash,
} from './ugc-http-helpers';

const OPENROUTER_CHAT_URL = 'https://openrouter.ai/api/v1/chat/completions';
const FAL_OPENROUTER_CHAT_URL = 'https://fal.run/openrouter/router/openai/v1/chat/completions';
const ANTHROPIC_MESSAGES_URL = 'https://api.anthropic.com/v1/messages';
const LLM_TIMEOUT_MS = 12_000;
const FAL_LLM_TIMEOUT_MS = 5_500;
const LLM_TEMPERATURE = 0.72;
const LLM_MAX_TOKENS = 450;
const UGC_SCRIPT_CACHE_MAX_ENTRIES = 128;
const UGC_SCRIPT_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

interface CachedScriptEntry {
  readonly script: SynthesizedCampaignScript;
  readonly expiresAt: number;
}

const ugcScriptSynthesisCache = new Map<string, CachedScriptEntry>();

/** Clears the in-memory 24h UGC script synthesis cache (for unit tests). */
export function clearUgcScriptSynthesisCache(): void {
  ugcScriptSynthesisCache.clear();
}

function buildScriptCacheKey(params: {
  tenantId?: string;
  userId?: string | null;
  productName: string;
  productUrl: string;
  blueprintId: string;
  locale: GlobalVideoLocale;
  options?: SynthesizeScriptOptions;
}): string | null {
  const cleanTenant = params.tenantId?.trim();
  const cleanUser = params.userId?.trim();
  const scope = cleanTenant ? `t:${cleanTenant}` : cleanUser ? `u:${cleanUser}` : '';
  if (!scope) return null;

  const opts = params.options;
  const proofBullets = opts?.proofCardSteps?.length
    ? opts.proofCardSteps
    : (opts?.proofCard?.proofBullets ?? []);
  const proofFingerprint = [
    opts?.proofCard?.title?.trim() ?? '',
    opts?.proofCard?.pricingTier?.trim() ?? '',
    proofBullets.slice(0, 5).map((b) => b.trim()).join('|'),
  ].join('#');

  return [
    scope,
    params.productName.trim(),
    params.productUrl.trim(),
    params.blueprintId.trim(),
    params.locale,
    opts?.winningHook?.trim() ?? '',
    opts?.vanityCoupon?.trim() ?? '',
    opts?.hybridFormat ? '1' : '0',
    proofFingerprint,
  ].join('\u0000');
}

function readCachedUgcScript(
  cacheKey: string | null,
  planId: string,
): SynthesizedCampaignScript | null {
  if (!cacheKey) return null;
  const entry = ugcScriptSynthesisCache.get(cacheKey);
  if (!entry) return null;
  if (Date.now() >= entry.expiresAt) {
    ugcScriptSynthesisCache.delete(cacheKey);
    return null;
  }
  return {
    ...entry.script,
    planId,
    scenes: entry.script.scenes.map((scene) => ({ ...scene })),
  };
}

function writeCachedUgcScript(
  cacheKey: string | null,
  script: SynthesizedCampaignScript,
): void {
  if (!cacheKey) return;
  if (
    !ugcScriptSynthesisCache.has(cacheKey) &&
    ugcScriptSynthesisCache.size >= UGC_SCRIPT_CACHE_MAX_ENTRIES
  ) {
    const oldestKey = ugcScriptSynthesisCache.keys().next().value;
    if (oldestKey !== undefined) ugcScriptSynthesisCache.delete(oldestKey);
  }
  ugcScriptSynthesisCache.set(cacheKey, {
    script: {
      ...script,
      scenes: script.scenes.map((scene) => ({ ...scene })),
    },
    expiresAt: Date.now() + UGC_SCRIPT_CACHE_TTL_MS,
  });
}

export const OPENROUTER_UGC_MODEL_WATERFALL = ['google/gemini-2.5-flash', 'openai/gpt-4o-mini', 'anthropic/claude-3-5-haiku'] as const;

export const ANTHROPIC_UGC_MODEL = 'claude-3-5-haiku-20241022';

export interface SynthesizeHumanUgcScriptParams {
  plan: NicheVideoCampaignPlan;
  productUrl?: string;
  userId?: string | null;
  tenantId?: string;
  locale?: GlobalVideoLocale;
  options?: SynthesizeScriptOptions;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
  lookupKeyFn?: typeof lookupUserApiKey;
}

type ProviderKey = { provider: 'openrouter' | 'anthropic' | 'fal-ai'; key: string; keyRef: string };
type LlmAttemptResult = { content: string | null; abortProvider?: boolean };

async function resolveCandidateLlmKeys(
  userId: string | null | undefined,
  tenantId: string | undefined,
  lookupKeyFn: typeof lookupUserApiKey,
): Promise<ProviderKey[]> {
  const owners = [userId?.trim(), tenantId?.trim()].filter(
    (v, i, arr): v is string => Boolean(v) && arr.indexOf(v) === i,
  );
  if (owners.length === 0) return [];

  const found: ProviderKey[] = [];
  for (const provider of ['openrouter', 'anthropic', 'fal-ai'] as const) {
    for (const owner of owners) {
      try {
        const res = await lookupKeyFn(owner, provider);
        if (res.status === 'FOUND' && res.key.trim()) {
          const key = res.key.trim();
          found.push({ provider, key, keyRef: shortByokKeyHash(key) });
          break;
        }
      } catch {
        // Degrade cleanly to next owner/provider
      }
    }
  }
  return found;
}

function buildLlmProviderRequest(params: {
  cred: ProviderKey;
  model: string;
  systemPrompt: string;
  userPrompt: string;
}): {
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
  isOpenAiCompatible: boolean;
  timeoutMs: number;
} {
  const { cred, model, systemPrompt, userPrompt } = params;
  if (cred.provider === 'openrouter' || cred.provider === 'fal-ai') {
    const isFal = cred.provider === 'fal-ai';
    return {
      url: isFal ? FAL_OPENROUTER_CHAT_URL : OPENROUTER_CHAT_URL,
      headers: isFal
        ? { Authorization: `Key ${cred.key}`, 'Content-Type': 'application/json' }
        : {
            Authorization: `Bearer ${cred.key}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'https://aff.mekongmind.com',
            'X-Title': 'Sophia AI Factory UGC Script Writer',
          },
      body: {
        model,
        temperature: LLM_TEMPERATURE,
        max_tokens: LLM_MAX_TOKENS,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      },
      isOpenAiCompatible: true,
      timeoutMs: isFal ? FAL_LLM_TIMEOUT_MS : LLM_TIMEOUT_MS,
    };
  }

  return {
    url: ANTHROPIC_MESSAGES_URL,
    headers: { 'x-api-key': cred.key, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' },
    body: {
      model,
      temperature: LLM_TEMPERATURE,
      max_tokens: LLM_MAX_TOKENS,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    },
    isOpenAiCompatible: false,
    timeoutMs: LLM_TIMEOUT_MS,
  };
}

async function requestLlmContent(params: {
  cred: ProviderKey;
  model: string;
  systemPrompt: string;
  userPrompt: string;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}): Promise<LlmAttemptResult> {
  const { cred, model, systemPrompt, userPrompt, signal, fetchImpl } = params;
  if (signal?.aborted) return { content: null, abortProvider: true };
  const service = `ugc-script-${cred.provider}`;
  if (!shouldAllowRequest(service, cred.keyRef)) return { content: null, abortProvider: true };

  const req = buildLlmProviderRequest({ cred, model, systemPrompt, userPrompt });
  const combinedSignal = AbortSignal.any([
    AbortSignal.timeout(req.timeoutMs),
    ...(signal ? [signal] : []),
  ]);

  try {
    const res = await fetchStrictNoRedirect(
      req.url,
      { method: 'POST', headers: req.headers, body: JSON.stringify(req.body), signal: combinedSignal },
      fetchImpl,
    );
    if (!res.ok) {
      const kind = classifyProviderHttpStatus(res.status);
      recordFailure(service, kind, cred.keyRef);
      return { content: null, abortProvider: kind === FailureKind.AUTH_FAILURE || res.status === 402 };
    }
    recordSuccess(service, cred.keyRef);
    if (req.isOpenAiCompatible) {
      const data = (await res.json()) as { choices?: Array<{ message?: { content?: string | null } }> };
      return { content: data.choices?.[0]?.message?.content ?? null };
    }
    const data = (await res.json()) as { content?: Array<{ type?: string; text?: string }> };
    return { content: data.content?.find((b) => b.type === 'text' && typeof b.text === 'string')?.text ?? null };
  } catch (err: unknown) {
    if (signal?.aborted) {
      return { content: null, abortProvider: true };
    }
    const msg = err instanceof Error ? err.message : String(err);
    recordFailure(service, classifyProviderThrowError(msg), cred.keyRef);
    logger.warn('synthesizeHumanUgcScriptWithByokLlm: model attempt failed', { provider: cred.provider, model, error: msg });
    return { content: null };
  }
}

async function tryProviderModels(params: {
  cred: ProviderKey;
  plan: NicheVideoCampaignPlan;
  locale: GlobalVideoLocale;
  systemPrompt: string;
  userPrompt: string;
  options?: SynthesizeScriptOptions;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}): Promise<SynthesizedCampaignScript | null> {
  const { cred, plan, locale, systemPrompt, userPrompt, options, signal, fetchImpl } = params;
  const models: readonly string[] =
    cred.provider === 'openrouter' || cred.provider === 'fal-ai'
      ? OPENROUTER_UGC_MODEL_WATERFALL
      : [ANTHROPIC_UGC_MODEL];

  const allowedTokens = [plan.productName, normalizeVanityCouponCode(options?.vanityCoupon)].filter(
    Boolean,
  );

  for (const model of models) {
    if (signal?.aborted) break;
    const attempt = await requestLlmContent({ cred, model, systemPrompt, userPrompt, signal, fetchImpl });
    const parsed = attempt.content
      ? parseLlmUgcScenesJson(attempt.content, locale, allowedTokens)
      : null;
    const mapped = parsed
      ? mapLlmScenesToCampaignScript({ plan, llmScenes: parsed, locale, options })
      : null;
    if (mapped) return mapped;
    if (attempt.abortProvider || signal?.aborted) break;
  }
  return null;
}

export async function synthesizeHumanUgcScriptWithByokLlm(
  params: SynthesizeHumanUgcScriptParams,
): Promise<SynthesizedCampaignScript> {
  const {
    plan,
    productUrl,
    userId,
    tenantId,
    options,
    signal,
    fetchImpl,
    lookupKeyFn = lookupUserApiKey,
  } = params;
  const inferredDefaultLocale: GlobalVideoLocale =
    plan.locale ?? (plan.prompts.systemPrompt.includes('Vietnamese') ? 'vi' : 'en');
  const locale: GlobalVideoLocale = normalizeGlobalVideoLocale(
    params.locale ?? inferredDefaultLocale,
    inferredDefaultLocale,
  );
  const offlineFallbackLocale: 'en' | 'vi' = locale === 'vi' ? 'vi' : 'en';
  const fallback = () =>
    synthesizeNicheScript(plan, offlineFallbackLocale, {
      ...options,
      deAiNaturalCadence: true,
      cleanSpokenCta: true,
    });

  const cacheKey = buildScriptCacheKey({
    tenantId,
    userId,
    productName: plan.productName,
    productUrl: productUrl ?? plan.trackedUrl ?? plan.productName,
    blueprintId: plan.blueprint.id,
    locale,
    options,
  });
  const cached = readCachedUgcScript(cacheKey, plan.planId);
  if (cached) return cached;

  if (signal?.aborted) return fallback();

  const candidates = await resolveCandidateLlmKeys(userId, tenantId, lookupKeyFn);
  if (candidates.length === 0 || signal?.aborted) return fallback();

  const systemPrompt = buildAntiSlopDirectorSystemPrompt(locale);
  const userPrompt = buildUgcUserPrompt({ plan, locale, options });

  for (const cred of candidates) {
    if (signal?.aborted) break;
    const script = await tryProviderModels({
      cred,
      plan,
      locale,
      systemPrompt,
      userPrompt,
      options,
      signal,
      fetchImpl,
    });
    if (script) {
      writeCachedUgcScript(cacheKey, script);
      return script;
    }
  }

  return fallback();
}
