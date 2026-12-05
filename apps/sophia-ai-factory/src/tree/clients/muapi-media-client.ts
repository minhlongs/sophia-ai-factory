/** MuAPI transport: documented video endpoints; all paid submissions fail closed by default. */
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyError, classifyHttpStatus, FailureKind } from '@/seed/types/failure-kind';
import { buildVideoSubmission, checkMuApiSpend, createMuApiSpendAuthorizer, type MuApiSpendAuthorizer } from './muapi-media-client-policy';
import {
  MUAPI_BASE, resolveMuApiFunding, resolveMuApiBreakerKeyRef,
  normalizeMuApiJobStatus, isSafeMuApiJobId,
  type MuApiFunding, type MediaType, type MediaGenerationRequest, type MediaGenerationResult,
} from './muapi-media-types';

export type { MediaType, JobStatus, MediaGenerationRequest, MediaJob, MediaGenerationResult, MuApiFunding } from './muapi-media-types';
export { SUPPORTED_MODELS, isModelSupported, resolveMuApiFunding, resolveMuApiBreakerKeyRef } from './muapi-media-types';
export { getJobStatus } from './muapi-job-poller';
export { createMuApiSpendAuthorizer, type SpendAuthorizerConfig } from './muapi-media-client-policy';

export type EstimateMuApiCostOptions = Pick<
  MediaGenerationRequest,
  'prompt' | 'aspectRatio' | 'negativePrompt' | 'style' | 'imageUrl'
>;

const PRICING_BREAKER_KEY_REF = 'pricing';

/**
 * Queries MuAPI's documented pricing contract (`POST /api/v1/models/{endpoint}/estimate-cost`)
 * with the exact validated submission payload. Fails closed (`undefined`) on any unsupported
 * request, breaker trip, transport error, non-USD currency, or non-positive/non-finite cost.
 */
export async function estimateMuApiCost(
  type: MediaType,
  model: string,
  duration?: number,
  options?: EstimateMuApiCostOptions,
): Promise<number | undefined> {
  const prompt =
    options && Object.hasOwn(options, 'prompt') && options.prompt !== undefined
      ? options.prompt
      : 'cost-estimate';
  const submission = buildVideoSubmission({
    type,
    model,
    prompt,
    duration,
    aspectRatio: options?.aspectRatio,
    negativePrompt: options?.negativePrompt,
    style: options?.style,
    imageUrl: options?.imageUrl,
  });
  if (!submission) return undefined;
  if (!shouldAllowRequest('muapi', PRICING_BREAKER_KEY_REF)) return undefined;

  try {
    const response = await fetch(
      `${MUAPI_BASE}/models/${encodeURIComponent(submission.endpoint)}/estimate-cost`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(submission.body),
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!response.ok) {
      recordFailure('muapi', classifyHttpStatus(response.status), PRICING_BREAKER_KEY_REF);
      return undefined;
    }
    const data: unknown = await response.json();
    if (!data || typeof data !== 'object') {
      recordFailure('muapi', FailureKind.UNKNOWN, PRICING_BREAKER_KEY_REF);
      return undefined;
    }
    const quote = data as Record<string, unknown>;
    const quotedModel = typeof quote.model === 'string' ? quote.model.trim() : '';
    const currency = typeof quote.currency === 'string' ? quote.currency.trim().toUpperCase() : '';
    const cost = quote.cost;
    if (
      quotedModel !== submission.endpoint ||
      currency !== 'USD' ||
      typeof cost !== 'number' ||
      !Number.isFinite(cost) ||
      cost <= 0
    ) {
      recordFailure('muapi', FailureKind.UNKNOWN, PRICING_BREAKER_KEY_REF);
      return undefined;
    }
    recordSuccess('muapi', PRICING_BREAKER_KEY_REF);
    return cost;
  } catch (err) {
    recordFailure('muapi', classifyError(err), PRICING_BREAKER_KEY_REF);
    return undefined;
  }
}

/** The third argument is trusted server policy, not an HTTP approval/price field.
 * No automatic retry: a timeout or malformed success can already represent a paid job.
 */
export async function submitMediaJob(
  request: MediaGenerationRequest,
  funding: MuApiFunding,
  authorize?: MuApiSpendAuthorizer,
): Promise<MediaGenerationResult> {
  const resolved = resolveMuApiFunding(funding);
  if (!resolved.ok) return { success: false, code: resolved.code, error: resolved.error };
  const apiKey = resolved.apiKey;

  const snapshot = Object.freeze({ ...request });
  const submission = buildVideoSubmission(snapshot);
  if (!submission) return { success: false, code: 'UNSUPPORTED_MODEL', error: 'Unsupported or invalid documented MuAPI video request' };
  const spendError = await checkMuApiSpend(snapshot, funding, authorize);
  if (spendError) return { success: false, code: spendError,
    error: 'MuAPI submission blocked: trusted pricing and spending authorization required' };

  const keyRef = await resolveMuApiBreakerKeyRef(resolved);
  if (!shouldAllowRequest('muapi', keyRef)) {
    return { success: false, error: 'MuAPI service temporarily unavailable (circuit open)' };
  }
  try {
    const response = await fetch(`${MUAPI_BASE}/${submission.endpoint}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey },
      body: JSON.stringify(submission.body), signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) {
      recordFailure('muapi', classifyError({ status: response.status }), keyRef);
      return { success: false, error: `MuAPI error: ${response.status}` };
    }
    const data: unknown = await response.json();
    if (!data || typeof data !== 'object') throw new Error('Invalid response');
    const result = data as Record<string, unknown>;
    const status = normalizeMuApiJobStatus(result.status);
    if (!isSafeMuApiJobId(result.request_id) || !status) throw new Error('Invalid response');
    if (status === 'failed' || status === 'cancelled') return { success: false, error: `MuAPI job ${status}` };
    recordSuccess('muapi', keyRef);
    return { success: true, job: { id: result.request_id, status, type: snapshot.type,
      model: snapshot.model, createdAt: new Date().toISOString() } };
  } catch (err) {
    recordFailure('muapi', classifyError(err), keyRef);
    return { success: false, code: 'INVALID_PROVIDER_RESPONSE', error: 'MuAPI submission outcome unknown; do not automatically retry' };
  }
}
