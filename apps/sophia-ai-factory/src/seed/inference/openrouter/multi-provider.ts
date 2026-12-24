import { logger } from '@/seed/utils/logger-utility'
import type { ChatMessage } from '@/seed/ai/provider-interface'
import { sleep } from './circuit-guard'
import { DEFAULT_MODEL } from './openrouter-caller'
import type { MultiProviderResilientOptions } from './types'

function resolveProviderModel(
  providerId: string,
  explicitModel: string | undefined,
): string {
  return explicitModel ?? (providerId === 'openrouter' ? DEFAULT_MODEL : 'claude-sonnet-4-6')
}

async function runPrimaryWithRetries(
  chatMessages: ChatMessage[],
  options: MultiProviderResilientOptions,
  maxRetries: number,
  timeoutMs: number,
): Promise<{ content: string; error: null } | { content: null; error: Error | null }> {
  const primaryProvider = options.primary.provider
  const model = resolveProviderModel(primaryProvider.id, options.primary.model)
  let lastError: Error | null = null

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (attempt > 0) {
      const backoff = Math.min(1000 * 2 ** attempt, 30000)
      await sleep(backoff + Math.random() * 500)
    }

    try {
      const response = await primaryProvider.chat(chatMessages, { model, apiKey: '', timeoutMs })
      return { content: response.content, error: null }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err))
      const retryable = (lastError as Error & { retryable?: boolean }).retryable ?? true
      if (!retryable) break

      if (attempt === maxRetries) {
        logger.warn('[multiProviderResilientChat] Primary provider exhausted', {
          provider: primaryProvider.id,
          error: lastError.message,
        })
        break
      }

      logger.debug('[multiProviderResilientChat] Primary provider retry', {
        provider: primaryProvider.id,
        attempt: attempt + 1,
        maxRetries,
      })
    }
  }

  return { content: null, error: lastError }
}

export async function multiProviderResilientChat(
  prompt: string,
  messages: ChatMessage[],
  options: MultiProviderResilientOptions,
): Promise<string> {
  const maxRetries = options.maxRetriesPerProvider ?? 3
  const timeoutMs = options.timeoutMs ?? 120_000
  const chatMessages: ChatMessage[] =
    messages.length > 0 ? messages : [{ role: 'user', content: prompt }]

  const primary = await runPrimaryWithRetries(chatMessages, options, maxRetries, timeoutMs)
  if (primary.content !== null) return primary.content

  if (options.fallback) {
    const fallbackProvider = options.fallback.provider
    logger.info('[multiProviderResilientChat] Trying fallback provider', {
      provider: fallbackProvider.id,
    })

    try {
      const response = await fallbackProvider.chat(chatMessages, {
        model: resolveProviderModel(fallbackProvider.id, options.fallback.model),
        apiKey: '',
        timeoutMs,
      })
      return response.content
    } catch (fallbackErr) {
      const fallbackError =
        fallbackErr instanceof Error ? fallbackErr : new Error(String(fallbackErr))
      logger.error('[multiProviderResilientChat] Fallback provider also failed', {
        provider: fallbackProvider.id,
        error: fallbackError.message,
      })
      throw primary.error ?? fallbackError
    }
  }

  throw primary.error ?? new Error('All providers failed')
}
