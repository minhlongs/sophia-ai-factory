/**
 * Thumbnail Generation Client
 *
 * Supports dual BYOK providers:
 * 1. OpenAI Images API (`gpt-image-1`) when `apiKey` is provided.
 * 2. Zero-OpenAI BYOK fallback via `FAL_KEY` (`fal-ai/flux/dev` or `fal-ai/flux/schnell`)
 *    for candid iPhone 24mm UGC portraits + bold viral hook framing when `OPENAI_API_KEY` is absent.
 *
 * Layer: land/video/templates
 */

import { logger } from '@/seed/utils/logger-utility';
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyError, classifyHttpStatus } from '@/seed/types/failure-kind';
import { pollFalQueueStatus, submitFalQueueJob } from '@/tree/video/realism/fal-queue-ssrf-client';
import {
  ThumbnailClientError,
  throwThumbnailResponseError,
  type FalThumbnailModel,
  type OpenAIImageResponse,
  type ThumbnailClientConfig,
  type ThumbnailGenerateParams,
  type ThumbnailGenerateResult,
  type ThumbnailProviderPreference,
} from './thumbnail-client-types';

export {
  ThumbnailClientError,
  type FalThumbnailModel,
  type ThumbnailClientConfig,
  type ThumbnailGenerateParams,
  type ThumbnailGenerateResult,
  type ThumbnailProviderPreference,
};

const DEFAULT_BASE_URL = 'https://api.openai.com/v1';
const DEFAULT_TIMEOUT_MS = 60_000;

function mapSizeToFalImageSize(size: ThumbnailGenerateParams['size']): string {
  if (size === '1024x1792') return 'portrait_16_9';
  if (size === '1024x1024') return 'square_hd';
  return 'landscape_16_9';
}

function extractFalImageUrl(raw: Record<string, unknown>): string | undefined {
  const images = raw.images as Array<{ url?: string }> | undefined;
  const firstUrl = images?.[0]?.url;
  if (typeof firstUrl === 'string' && firstUrl.startsWith('https://')) {
    return firstUrl;
  }
  const single = raw.image as { url?: string } | undefined;
  if (typeof single?.url === 'string' && single.url.startsWith('https://')) {
    return single.url;
  }
  return undefined;
}

export class ThumbnailClient {
  private readonly apiKey?: string;
  private readonly falApiKey?: string;
  private readonly provider: ThumbnailProviderPreference;
  private readonly falModel?: FalThumbnailModel;
  private readonly userId?: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor({ apiKey, falApiKey, provider, falModel, userId, baseUrl, timeoutMs }: ThumbnailClientConfig) {
    this.apiKey = apiKey?.trim() || undefined;
    this.falApiKey = falApiKey?.trim() || undefined;
    this.provider = provider ?? 'auto';
    this.falModel = falModel;
    this.userId = userId;
    this.baseUrl = (baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, '');
    this.timeoutMs = timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  async generateThumbnail(params: ThumbnailGenerateParams): Promise<ThumbnailGenerateResult> {
    const useFalOnly =
      this.provider === 'fal-ai' || (this.provider === 'auto' && !this.apiKey && Boolean(this.falApiKey));

    if (useFalOnly) {
      return this.generateWithFal(params);
    }

    if (!this.apiKey) {
      throw new ThumbnailClientError(401, '[ThumbnailClient] Missing OpenAI or fal.ai BYOK API key');
    }

    try {
      return await this.generateWithOpenAI(params, this.apiKey);
    } catch (err) {
      if (this.provider === 'auto' && this.falApiKey) {
        logger.warn('[ThumbnailClient] OpenAI thumbnail failed — falling over to fal.ai Flux BYOK', {
          error: err instanceof Error ? err.message : String(err),
        });
        return this.generateWithFal(params);
      }
      throw err;
    }
  }

  private async generateWithOpenAI(
    params: ThumbnailGenerateParams,
    apiKey: string,
  ): Promise<ThumbnailGenerateResult> {
    const { prompt, size = '1792x1024', quality = 'hd', style = 'vivid' } = params;
    const breakerRef = this.userId?.trim() || undefined;

    if (!shouldAllowRequest('openai', breakerRef)) {
      throw new ThumbnailClientError(0, '[ThumbnailClient] Circuit breaker open for openai — too many failures');
    }

    logger.info('[ThumbnailClient] Generating thumbnail via OpenAI', { size, quality, style });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${this.baseUrl}/images/generations`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'gpt-image-1',
          prompt,
          n: 1,
          size,
          quality,
          style,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        await throwThumbnailResponseError(response);
      }

      recordSuccess('openai', breakerRef);
      const output = (await response.json()) as OpenAIImageResponse;
      const imageData = output.data?.[0];
      const imageUrl = imageData?.url;
      if (!imageUrl) {
        throw new ThumbnailClientError(0, '[ThumbnailClient] No image URL in response');
      }

      return {
        imageUrl,
        revisedPrompt: imageData.revised_prompt,
        provider: 'openai',
        modelId: 'gpt-image-1',
      };
    } catch (err) {
      const shouldRecord =
        !(err instanceof ThumbnailClientError) ||
        err.statusCode === 429 ||
        err.statusCode >= 500 ||
        (Boolean(breakerRef) && (err.statusCode === 401 || err.statusCode === 403));
      if (shouldRecord) {
        const kind =
          err instanceof ThumbnailClientError
            ? classifyHttpStatus(err.statusCode)
            : classifyError(err);
        recordFailure('openai', kind, breakerRef);
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  private async generateWithFal(params: ThumbnailGenerateParams): Promise<ThumbnailGenerateResult> {
    if (!this.falApiKey) {
      throw new ThumbnailClientError(401, '[ThumbnailClient] Missing fal.ai BYOK API key');
    }

    const { prompt, size = '1792x1024', quality = 'hd' } = params;
    const modelId: FalThumbnailModel =
      this.falModel ?? (quality === 'standard' ? 'fal-ai/flux/schnell' : 'fal-ai/flux/dev');

    logger.info('[ThumbnailClient] Generating UGC thumbnail via fal.ai Flux', { modelId, size });

    const submitted = await submitFalQueueJob({
      apiKey: this.falApiKey,
      modelId,
      userId: this.userId,
      timeoutMs: this.timeoutMs,
      payload: {
        prompt,
        image_size: mapSizeToFalImageSize(size),
        num_images: 1,
        enable_safety_checker: true,
      },
    });

    if (!submitted.ok) {
      throw new ThumbnailClientError(
        submitted.error.statusCode ?? 502,
        `[ThumbnailClient] fal.ai thumbnail failed (${submitted.error.code}): ${submitted.error.message}`,
      );
    }

    let imageUrl = extractFalImageUrl(submitted.value.raw);
    if (!imageUrl && submitted.value.statusUrl) {
      const polled = await pollFalQueueStatus({
        apiKey: this.falApiKey,
        statusUrl: submitted.value.statusUrl,
        responseUrl: submitted.value.responseUrl,
        userId: this.userId,
        maxWaitMs: this.timeoutMs,
      });
      if (!polled.ok) {
        throw new ThumbnailClientError(
          polled.error.statusCode ?? 502,
          `[ThumbnailClient] fal.ai thumbnail poll failed (${polled.error.code}): ${polled.error.message}`,
        );
      }
      imageUrl = extractFalImageUrl(polled.value);
    }

    if (!imageUrl) {
      throw new ThumbnailClientError(0, '[ThumbnailClient] No image URL returned from fal.ai');
    }

    return {
      imageUrl,
      provider: 'fal-ai',
      modelId,
    };
  }
}
