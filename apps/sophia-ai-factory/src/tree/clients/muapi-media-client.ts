/** MuAPI transport: documented video endpoints; all paid submissions fail closed by default. */
import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyError } from '@/seed/types/failure-kind';
import { buildVideoSubmission, checkMuApiSpend, type MuApiSpendAuthorizer } from './muapi-media-client-policy';
import {
  MUAPI_BASE, resolveMuApiFunding, resolveMuApiBreakerKeyRef,
  normalizeMuApiJobStatus, isSafeMuApiJobId,
  type MuApiFunding, type MediaType, type MediaGenerationRequest, type MediaGenerationResult,
} from './muapi-media-types';

export type { MediaType, JobStatus, MediaGenerationRequest, MediaJob, MediaGenerationResult, MuApiFunding } from './muapi-media-types';
export { SUPPORTED_MODELS, isModelSupported, resolveMuApiFunding, resolveMuApiBreakerKeyRef } from './muapi-media-types';
export { getJobStatus } from './muapi-job-poller';

/** No authoritative pre-submit pricing source is wired. Never substitute a guessed price. */
export function estimateMuApiCost(_type: MediaType, _model: string, _duration?: number): undefined {
  return undefined;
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
