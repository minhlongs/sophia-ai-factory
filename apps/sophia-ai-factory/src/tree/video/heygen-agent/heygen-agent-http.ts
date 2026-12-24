/**
 * Shared circuit-breaker-guarded JSON HTTP helper for HeyGen v3 endpoints.
 *
 * Layer: tree/video/heygen-agent
 * @module tree/video/heygen-agent/heygen-agent-http
 */

import { recordFailure, recordSuccess, shouldAllowRequest } from '@/seed/security/circuit-breaker';
import { classifyError, classifyHttpStatus } from '@/seed/types/failure-kind';
import { failure, success, type Result } from '@/seed/types/result';
import {
  fetchHeyGenApi,
  resolveHeyGenBreakerKeyRef,
  shouldTripHeyGenBreaker,
  type HeyGenAgentError,
} from './heygen-agent-types';

export interface HeyGenJsonRequestParams {
  readonly url: string;
  readonly method: 'GET' | 'POST';
  readonly apiKey: string;
  readonly userId?: string;
  readonly body?: Record<string, unknown>;
  readonly fetchImpl?: typeof fetch;
  readonly mapPlanUnsupportedStatuses?: boolean;
  readonly contextLabel: string;
}

/**
 * Executes a HeyGen API JSON request with per-user circuit breaker isolation,
 * redirect rejection, and selective breaker tripping (429 / 5xx / network only).
 */
export async function requestHeyGenJson(
  params: HeyGenJsonRequestParams,
): Promise<Result<unknown, HeyGenAgentError>> {
  const apiKey = params.apiKey.trim();
  if (!apiKey) {
    return failure({ code: 'INVALID_API_KEY', message: 'HeyGen API key is required' });
  }

  const keyRef = resolveHeyGenBreakerKeyRef(apiKey, params.userId);
  if (!shouldAllowRequest('heygen', keyRef)) {
    return failure({ code: 'CIRCUIT_OPEN', message: 'HeyGen circuit breaker is open for this user' });
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Api-Key': apiKey,
  };
  const init: RequestInit = { method: params.method, headers };
  if (params.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(params.body);
  }

  let response: Response;
  try {
    response = await fetchHeyGenApi(params.url, init, params.fetchImpl);
  } catch (err) {
    recordFailure('heygen', classifyError(err), keyRef);
    return failure({
      code: 'HEYGEN_NETWORK_ERROR',
      message: err instanceof Error ? err.message : String(err),
    });
  }

  if (!response.ok) {
    const rawBody = await response.text().catch(() => '');
    if (shouldTripHeyGenBreaker(response.status)) {
      recordFailure('heygen', classifyHttpStatus(response.status), keyRef);
    }
    if (
      params.mapPlanUnsupportedStatuses &&
      (response.status === 402 || response.status === 403 || response.status === 404)
    ) {
      return failure({
        code: 'VIDEO_AGENT_PLAN_UNSUPPORTED',
        status: response.status,
        message: `HeyGen Video Agent unsupported on current plan (HTTP ${response.status})`,
      });
    }
    return failure({
      code: response.status === 401 ? 'INVALID_API_KEY' : 'HEYGEN_HTTP_ERROR',
      status: response.status,
      message: `${params.contextLabel} failed: HTTP ${response.status} ${rawBody.slice(0, 160)}`.trim(),
    });
  }

  let parsed: unknown;
  try {
    parsed = await response.json();
  } catch {
    return failure({
      code: 'HEYGEN_INVALID_RESPONSE',
      message: `${params.contextLabel} response is not valid JSON`,
    });
  }

  recordSuccess('heygen', keyRef);
  return success(parsed);
}
