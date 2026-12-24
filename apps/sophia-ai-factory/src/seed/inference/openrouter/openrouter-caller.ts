import { logger } from '@/seed/utils/logger-utility'
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker'
import { classifyError, classifyHttpStatus } from '@/seed/types/failure-kind'
import { sleep } from './circuit-guard'
import { callAnthropicFallback } from './anthropic-fallback'
import type { ResilientOpenRouterOptions } from './types'
import { getDefaultPublicOrigin } from '@/seed/domain';

export const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions'
export const DEFAULT_MODEL = 'openai/gpt-4o-mini'

export interface CallOpenRouterOptions {
  readonly maxTokens?: number
  readonly timeoutMs?: number
  readonly referer?: string
  readonly circuitKeyRef?: string
}

type OpenRouterRetryableError = Error & { retryable?: boolean }

function recordOpenRouterSuccess(keyRef: string | undefined): void {
  if (keyRef) recordSuccess('openrouter', keyRef)
  else recordSuccess('openrouter')
}

function recordOpenRouterFailure(
  kind: ReturnType<typeof classifyError>,
  keyRef: string | undefined,
): void {
  if (keyRef) recordFailure('openrouter', kind, keyRef)
  else recordFailure('openrouter', kind)
}

async function handleOpenRouterHttpError(
  res: Response,
  keyRef: string | undefined,
  isFinalAttempt: boolean,
): Promise<{ retry: true; error: OpenRouterRetryableError } | { retry: false; error: OpenRouterRetryableError }> {
  const errorBody = await res.text().catch((err) => {
    logger.warn('Failed to read OpenRouter error response', {
      error: String(err),
      context: 'callOpenRouter',
    })
    return ''
  })

  const error: OpenRouterRetryableError = new Error(`OpenRouter HTTP ${res.status}: ${errorBody.slice(0, 200)}`)

  if (res.status === 401 || res.status === 402 || res.status === 403) {
    // Customer BYOK key/credit rejections must not open the service circuit breaker.
    if (!keyRef) recordFailure('openrouter', classifyHttpStatus(res.status))
    error.retryable = false
    return { retry: false, error }
  }

  if (res.status === 429) {
    recordOpenRouterFailure(classifyHttpStatus(res.status), keyRef)
    return { retry: !isFinalAttempt, error }
  }

  if (res.status >= 500) {
    return { retry: !isFinalAttempt, error }
  }

  error.retryable = false
  return { retry: false, error }
}

async function executeOpenRouterAttempt(params: {
  apiKey: string
  prompt: string
  model: string
  maxTokens: number
  timeoutMs: number
  referer: string
  keyRef: string | undefined
  isFinalAttempt: boolean
}): Promise<{ ok: true; content: string } | { ok: false; error: OpenRouterRetryableError }> {
  const controller = new AbortController()
  // Match the multi-provider inference deadline, including response body consumption.
  const timeout = setTimeout(() => controller.abort(new Error('OpenRouter request timed out')), params.timeoutMs)
  try {
    const res = await fetch(OPENROUTER_URL, {
      signal: controller.signal,
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': params.referer,
      },
      body: JSON.stringify({
        model: params.model,
        messages: [{ role: 'user', content: params.prompt }],
        max_tokens: params.maxTokens,
        temperature: 0.3,
      }),
    })

    if (res.ok) {
      const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> }
      recordOpenRouterSuccess(params.keyRef)
      return { ok: true, content: data.choices?.[0]?.message?.content ?? '' }
    }

    const handled = await handleOpenRouterHttpError(res, params.keyRef, params.isFinalAttempt)
    if (!handled.retry) throw handled.error
    return { ok: false, error: handled.error }
  } catch (err) {
    if (err instanceof Error && err.message.includes('Circuit breaker')) throw err
    const typedErr = err as OpenRouterRetryableError
    if (typedErr.retryable === false) throw err
    if (params.isFinalAttempt) {
      recordOpenRouterFailure(classifyError(typedErr), params.keyRef)
      throw typedErr
    }
    return { ok: false, error: typedErr }
  } finally {
    clearTimeout(timeout)
  }
}

export async function callOpenRouter(
  apiKey: string,
  prompt: string,
  model: string = DEFAULT_MODEL,
  maxRetries: number = 3,
  options?: CallOpenRouterOptions,
): Promise<string> {
  const keyRef = options?.circuitKeyRef
  const allowed = keyRef ? shouldAllowRequest('openrouter', keyRef) : shouldAllowRequest('openrouter')
  if (!allowed) {
    throw new Error('[OpenRouter] Circuit breaker open for openrouter')
  }

  const maxTokens = options?.maxTokens ?? 4096
  const timeoutMs = options?.timeoutMs ?? 120_000
  const referer = options?.referer ?? getDefaultPublicOrigin()
  let lastError: Error | null = null

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (attempt > 0) {
      const backoff = Math.min(1000 * 2 ** attempt, 30000)
      await sleep(backoff + Math.random() * 500)
    }

    const result = await executeOpenRouterAttempt({
      apiKey,
      prompt,
      model,
      maxTokens,
      timeoutMs,
      referer,
      keyRef,
      isFinalAttempt: attempt === maxRetries,
    })
    if (result.ok) return result.content
    lastError = result.error
  }

  throw lastError ?? new Error('Unknown error')
}

export async function resilientChatCompletion(
  prompt: string,
  {
    openRouterKey,
    anthropicKey,
    enableFallback = true,
    model,
    maxTokens,
    maxRetries,
    timeoutMs,
    referer,
    circuitKeyRef,
  }: ResilientOpenRouterOptions,
): Promise<string> {
  if (!openRouterKey) {
    if (anthropicKey && enableFallback) {
      logger.info('[openrouter-client] Using Anthropic fallback (no OpenRouter key)')
      return callAnthropicFallback(anthropicKey, prompt)
    }
    throw new Error('No OpenRouter API key configured')
  }

  try {
    return await callOpenRouter(openRouterKey, prompt, model, maxRetries, {
      maxTokens,
      timeoutMs,
      referer,
      circuitKeyRef,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    logger.warn('[openrouter-client] OpenRouter failed, trying fallback', { error: message })

    if (anthropicKey && enableFallback && !message.includes('Auth failed')) {
      try {
        return await callAnthropicFallback(anthropicKey, prompt)
      } catch (fallbackErr) {
        logger.error('[openrouter-client] Fallback also failed', { error: String(fallbackErr) })
        throw err
      }
    }

    throw err
  }
}
