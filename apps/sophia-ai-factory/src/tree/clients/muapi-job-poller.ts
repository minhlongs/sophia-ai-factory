/**
 * MuAPI Media Job Status Poller
 *
 * @module tree/clients/muapi-job-poller
 */

import { shouldAllowRequest, recordSuccess, recordFailure } from '@/seed/security/circuit-breaker';
import { classifyError } from '@/seed/types/failure-kind';
import {
  MUAPI_BASE,
  resolveMuApiFunding,
  resolveMuApiBreakerKeyRef,
  normalizeMuApiJobStatus,
  isSafeMuApiJobId,
  type MuApiFunding,
  type MediaType,
  type MediaGenerationResult,
} from './muapi-media-types';

/**
 * Poll job status from muapi.ai.
 * Requires explicit `MuApiFunding` so callers cannot fall back onto operator
 * credentials by omitting an argument.
 */
export async function getJobStatus(
  jobId: string, funding: MuApiFunding, context?: { type: MediaType; model: string },
): Promise<MediaGenerationResult> {
  const resolved = resolveMuApiFunding(funding);
  if (!resolved.ok) return { success: false, code: resolved.code, error: resolved.error };
  if (!isSafeMuApiJobId(jobId)) return { success: false, code: 'INVALID_JOB_ID', error: 'Invalid jobId' };
  const keyRef = await resolveMuApiBreakerKeyRef(resolved);
  if (!shouldAllowRequest('muapi', keyRef)) return { success: false, error: 'Circuit breaker open for muapi' };
  try {
    const response = await fetch(`${MUAPI_BASE}/predictions/${encodeURIComponent(jobId)}/result`, {
      headers: { 'x-api-key': resolved.apiKey }, signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      recordFailure('muapi', classifyError({ status: response.status }), keyRef);
      return { success: false, error: `MuAPI error: ${response.status}` };
    }
    const data: unknown = await response.json();
    if (!data || typeof data !== 'object') throw new Error('Invalid response');
    const result = data as Record<string, unknown>;
    const status = normalizeMuApiJobStatus(result.status);
    if (result.id !== jobId || !status) throw new Error('Invalid identity/status');
    const outputs = result.outputs;
    if (status === 'completed' && (!Array.isArray(outputs) || !outputs.length
      || !outputs.every((url: unknown) => typeof url === 'string' && /^https:\/\//.test(url)))) {
      throw new Error('Invalid outputs');
    }
    recordSuccess('muapi', keyRef);
    return { success: true, job: { id: jobId, status, type: context?.type ?? 'video', model: context?.model ?? '',
      resultUrl: status === 'completed' ? (outputs as string[])[0] : undefined,
      error: status === 'failed' || status === 'cancelled' ? `MuAPI job ${status}` : undefined,
      createdAt: new Date().toISOString() } };
  } catch (err) {
    recordFailure('muapi', classifyError(err), keyRef);
    return { success: false, code: 'INVALID_PROVIDER_RESPONSE', error: 'Invalid or unavailable MuAPI status response' };
  }
}
