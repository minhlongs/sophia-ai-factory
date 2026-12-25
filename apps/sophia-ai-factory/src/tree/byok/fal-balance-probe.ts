/**
 * Live fal.ai BYOK Key & USD Billing Balance Probe.
 *
 * Step A: GET https://api.fal.ai/v1/account/billing?expand=credits
 * Step B: On 403/404, inspect for Exhausted balance / User is locked, else fall back
 *         to GET /v1/models/requests/by-endpoint + $0.00 read-only queue status probe.
 *
 * Never logs raw API keys; masks via maskApiKey.
 *
 * @module tree/byok/fal-balance-probe
 */

import { logger } from '@/seed/utils/logger-utility';
import { isMaskedCredential } from './key-format-validators';
import { maskApiKey, resolveProviderHealthStatus } from './provider-health-checker';
import { PROBE_TARGETS, type ProbeResult } from './provider-probe-endpoints';

export const FAL_BILLING_CREDITS_URL = 'https://api.fal.ai/v1/account/billing?expand=credits';
export const FAL_REQUESTS_LIST_URL = PROBE_TARGETS['fal-ai'].url;
export const FAL_QUEUE_LOCK_PROBE_URL =
  'https://queue.fal.run/fal-ai/flux/dev/requests/00000000-0000-0000-0000-000000000000/status';

const EXHAUSTED_LOCK_RE =
  /exhausted\s+balance|user\s+is\s+locked|insufficient\s+(credits|balance|funds)|top\s+up\s+your\s+balance/i;

interface BillingCreditsPayload {
  credits?: {
    current_balance?: unknown;
    currency?: unknown;
  };
}

function isExhaustedLockBody(bodyText: string): boolean {
  return EXHAUSTED_LOCK_RE.test(bodyText);
}

async function readBodyTextSafe(res: Response): Promise<string> {
  if (typeof res.text === 'function') {
    return res.text().catch(() => '');
  }
  if (typeof res.json === 'function') {
    const data = await res.json().catch(() => null);
    return data ? JSON.stringify(data) : '';
  }
  return '';
}

async function parseBillingCredits(
  res: Response,
): Promise<{ currentBalance: number; currency: string } | null> {
  if (typeof res.json !== 'function') return null;
  const payload = (await res.json().catch(() => null)) as BillingCreditsPayload | null;
  const balance = payload?.credits?.current_balance;
  if (typeof balance !== 'number' || !Number.isFinite(balance)) return null;
  const rawCurrency = payload?.credits?.currency;
  const currency =
    typeof rawCurrency === 'string' && rawCurrency.trim() ? rawCurrency.trim().toUpperCase() : 'USD';
  return { currentBalance: balance, currency };
}

function buildFundedResult(
  balance: number,
  currency: string,
  latencyMs: number,
  maskedKey: string,
): ProbeResult {
  const formatted = `$${balance.toFixed(2)}`;
  return {
    ok: true,
    valid: true,
    provider: 'fal-ai',
    status: 'ACTIVE',
    latencyMs,
    httpStatus: 200,
    balanceUsd: balance,
    currency,
    hasMoney: true,
    billingScopeGranted: true,
    balanceStatus: 'FUNDED',
    message: `fal.ai API key is active with ${formatted} ${currency} remaining balance.`,
    message_vi: `Khóa API fal.ai đang hoạt động với số dư còn lại ${formatted} ${currency}.`,
    maskedKey,
  };
}

function buildExhaustedZeroResult(
  balance: number,
  currency: string,
  latencyMs: number,
  maskedKey: string,
  billingScopeGranted: boolean,
): ProbeResult {
  const formatted = `$${Math.max(0, balance).toFixed(2)}`;
  return {
    ok: false,
    valid: false,
    provider: 'fal-ai',
    status: resolveProviderHealthStatus({ hasKey: true, probeSuccess: false, httpStatus: 402 }),
    latencyMs,
    httpStatus: 402,
    balanceUsd: balance,
    currency,
    hasMoney: false,
    billingScopeGranted,
    balanceStatus: 'EXHAUSTED_ZERO',
    message: `fal.ai account has ${formatted} ${currency} remaining balance. Please top up credits on fal.ai.`,
    message_vi: `Tài khoản fal.ai còn ${formatted} ${currency} số dư. Vui lòng nạp thêm tín dụng tại fal.ai.`,
    maskedKey,
  };
}

function buildExhaustedLockedResult(latencyMs: number, maskedKey: string): ProbeResult {
  return {
    ok: false,
    valid: false,
    provider: 'fal-ai',
    status: resolveProviderHealthStatus({ hasKey: true, probeSuccess: false, httpStatus: 402 }),
    latencyMs,
    httpStatus: 402,
    balanceUsd: 0,
    currency: 'USD',
    hasMoney: false,
    billingScopeGranted: false,
    balanceStatus: 'EXHAUSTED_LOCKED',
    message: 'fal.ai account is locked due to exhausted balance. Please top up credits on fal.ai.',
    message_vi: 'Tài khoản fal.ai đang bị khóa do hết số dư. Vui lòng nạp thêm tín dụng tại fal.ai.',
    maskedKey,
  };
}

function buildApiScopeOnlyResult(latencyMs: number, maskedKey: string): ProbeResult {
  return {
    ok: true,
    valid: true,
    provider: 'fal-ai',
    status: 'ACTIVE',
    latencyMs,
    httpStatus: 200,
    balanceUsd: null,
    currency: 'USD',
    hasMoney: true,
    billingScopeGranted: false,
    balanceStatus: 'ACTIVE_API_SCOPE_ONLY',
    message:
      'fal.ai API key is active and not locked. Grant billing:usage:read (FULL/BILLING preset) for exact USD balance.',
    message_vi:
      'Khóa API fal.ai đang hoạt động và không bị khóa. Cấp quyền billing:usage:read (gói FULL/BILLING) để xem chính xác số dư USD.',
    maskedKey,
  };
}

function buildInvalidKeyResult(latencyMs: number, maskedKey: string, httpStatus = 401): ProbeResult {
  const isRequired = httpStatus === 400;
  return {
    ok: false,
    valid: false,
    provider: 'fal-ai',
    status: 'INVALID',
    latencyMs,
    httpStatus,
    hasMoney: false,
    balanceStatus: 'INVALID_KEY',
    message: isRequired ? 'API key is required' : 'Invalid API key credentials',
    message_vi: isRequired ? 'Vui lòng nhập khóa API' : 'Khóa API không hợp lệ hoặc đã bị thu hồi',
    maskedKey,
  };
}

function buildFallbackHttpFailure(
  httpStatus: number,
  latencyMs: number,
  maskedKey: string,
): ProbeResult {
  if (httpStatus === 401) return buildInvalidKeyResult(latencyMs, maskedKey, 401);
  if (httpStatus === 402) return buildExhaustedZeroResult(0, 'USD', latencyMs, maskedKey, false);

  const status =
    httpStatus === 404
      ? 'PROVIDER_UNAVAILABLE'
      : resolveProviderHealthStatus({ hasKey: true, probeSuccess: false, httpStatus });

  const messages: Record<number, { en: string; vi: string }> = {
    403: {
      en: 'Provider denied access: key may be invalid or lack required permission or scope (403)',
      vi: 'Nhà cung cấp từ chối truy cập: khóa có thể không hợp lệ hoặc thiếu quyền truy cập (403)',
    },
    404: {
      en: 'Provider verification endpoint not found (404)',
      vi: 'Không tìm thấy điểm cuối xác minh của nhà cung cấp (404)',
    },
    429: {
      en: 'Provider quota or rate limit reached (429)',
      vi: 'Nhà cung cấp đã đạt giới hạn tần suất hoặc hết hạn mức (429)',
    },
  };
  const msg = messages[httpStatus] ?? {
    en: httpStatus >= 500 ? `Provider temporarily unavailable (${httpStatus})` : `Provider returned status ${httpStatus}`,
    vi: httpStatus >= 500 ? `Nhà cung cấp tạm thời không khả dụng (${httpStatus})` : `Nhà cung cấp trả về mã lỗi ${httpStatus}`,
  };

  return {
    ok: false,
    valid: false,
    provider: 'fal-ai',
    status,
    latencyMs,
    httpStatus,
    hasMoney: false,
    balanceStatus: 'UNAVAILABLE',
    message: msg.en,
    message_vi: msg.vi,
    maskedKey,
  };
}

function buildNetworkError(
  err: unknown,
  latencyMs: number,
  timeoutMs: number,
  maskedKey: string,
): ProbeResult {
  const msg = err instanceof Error ? err.message : String(err);
  const isTimeout = msg.includes('timeout') || msg.includes('abort') || msg.includes('TimeoutError');
  logger.warn('[fal-balance-probe] Upstream probe failed', { isTimeout, latencyMs });

  const httpStatus = isTimeout ? 504 : 502;
  return {
    ok: false,
    valid: false,
    provider: 'fal-ai',
    status: resolveProviderHealthStatus({ hasKey: true, isTimeout, probeSuccess: false, httpStatus }),
    latencyMs,
    httpStatus,
    balanceStatus: 'UNAVAILABLE',
    message: isTimeout ? `Provider connection timed out (${timeoutMs / 1000}s)` : 'Provider connection failed',
    message_vi: isTimeout
      ? `Kết nối tới nhà cung cấp hết thời gian (${timeoutMs / 1000}s)`
      : 'Lỗi kết nối tới nhà cung cấp',
    maskedKey,
  };
}

function remainingTimeoutMs(deadlineMs: number): number {
  return Math.max(1, deadlineMs - Date.now());
}

async function runQueueLockProbe(
  trimmedKey: string,
  deadlineMs: number,
  fetchImpl: typeof fetch,
): Promise<boolean> {
  try {
    const queueRes = await fetchImpl(FAL_QUEUE_LOCK_PROBE_URL, {
      method: 'GET',
      headers: { Authorization: `Key ${trimmedKey}` },
      signal: AbortSignal.timeout(remainingTimeoutMs(deadlineMs)),
    });
    if (queueRes.status === 402) return true;
    if (queueRes.status === 403) {
      return isExhaustedLockBody(await readBodyTextSafe(queueRes));
    }
    return false;
  } catch {
    return false;
  }
}

async function classifyBillingStepA(
  billingRes: Response,
  latencyMs: number,
  maskedKey: string,
): Promise<ProbeResult | 'FALLBACK'> {
  if (billingRes.status === 200) {
    const credits = await parseBillingCredits(billingRes);
    if (!credits) {
      return {
        ok: true,
        valid: true,
        provider: 'fal-ai',
        status: 'ACTIVE',
        latencyMs,
        httpStatus: 200,
        message: 'Connection successful and key is active',
        message_vi: 'Kết nối thành công và khóa đang hoạt động',
        maskedKey,
      };
    }
    return credits.currentBalance > 0
      ? buildFundedResult(credits.currentBalance, credits.currency, latencyMs, maskedKey)
      : buildExhaustedZeroResult(credits.currentBalance, credits.currency, latencyMs, maskedKey, true);
  }
  if (billingRes.status === 401) return buildInvalidKeyResult(latencyMs, maskedKey, 401);
  if (billingRes.status === 402) return buildExhaustedZeroResult(0, 'USD', latencyMs, maskedKey, true);
  if (billingRes.status === 403 || billingRes.status === 404) {
    const body = await readBodyTextSafe(billingRes);
    return isExhaustedLockBody(body) ? buildExhaustedLockedResult(latencyMs, maskedKey) : 'FALLBACK';
  }
  return buildFallbackHttpFailure(billingRes.status, latencyMs, maskedKey);
}

async function resolveRequestsFallback(
  res2: Response,
  trimmedKey: string,
  startMs: number,
  deadlineMs: number,
  maskedKey: string,
  fetchImpl: typeof fetch,
): Promise<ProbeResult> {
  if (!res2.ok) {
    const body = await readBodyTextSafe(res2);
    if (isExhaustedLockBody(body)) {
      return buildExhaustedLockedResult(Date.now() - startMs, maskedKey);
    }
    return buildFallbackHttpFailure(res2.status, Date.now() - startMs, maskedKey);
  }
  const locked = await runQueueLockProbe(trimmedKey, deadlineMs, fetchImpl);
  return locked
    ? buildExhaustedLockedResult(Date.now() - startMs, maskedKey)
    : buildApiScopeOnlyResult(Date.now() - startMs, maskedKey);
}

/**
 * Probe a fal.ai BYOK key for live USD credit balance and exhausted-lock status.
 */
export async function probeFalAiKeyAndBalance(
  apiKey: string,
  timeoutMs = 5_000,
  fetchImpl: typeof fetch = fetch,
): Promise<ProbeResult> {
  const trimmedKey = apiKey.trim();
  const maskedKey = maskApiKey(trimmedKey);
  if (!trimmedKey || isMaskedCredential(trimmedKey)) {
    return buildInvalidKeyResult(0, maskedKey, 400);
  }

  const start = Date.now();
  const deadlineMs = start + timeoutMs;
  const headers = { Authorization: `Key ${trimmedKey}` };
  try {
    const billingRes = await fetchImpl(FAL_BILLING_CREDITS_URL, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(remainingTimeoutMs(deadlineMs)),
    });
    const stepA = await classifyBillingStepA(billingRes, Date.now() - start, maskedKey);
    if (stepA !== 'FALLBACK') return stepA;

    const res2 = await fetchImpl(FAL_REQUESTS_LIST_URL, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(remainingTimeoutMs(deadlineMs)),
    });
    return resolveRequestsFallback(res2, trimmedKey, start, deadlineMs, maskedKey, fetchImpl);
  } catch (err) {
    return buildNetworkError(err, Date.now() - start, timeoutMs, maskedKey);
  }
}

/**
 * Enrich an initial fal.ai /v1/models/requests/by-endpoint response with live billing balance
 * and $0.00 queue lock verification without re-requesting the requests endpoint.
 */
export async function enrichFalAiProbeWithBalance(
  trimmedKey: string,
  initialRequestsRes: Response,
  startMs: number,
  timeoutMs = 5_000,
  fetchImpl: typeof fetch = fetch,
): Promise<ProbeResult> {
  const maskedKey = maskApiKey(trimmedKey);
  if (initialRequestsRes.status === 401) {
    return buildInvalidKeyResult(Date.now() - startMs, maskedKey, 401);
  }
  if (initialRequestsRes.status === 402) {
    return buildExhaustedZeroResult(0, 'USD', Date.now() - startMs, maskedKey, false);
  }
  if (initialRequestsRes.status === 429 || initialRequestsRes.status >= 500) {
    return buildFallbackHttpFailure(initialRequestsRes.status, Date.now() - startMs, maskedKey);
  }

  const deadlineMs = startMs + timeoutMs;
  try {
    const billingRes = await fetchImpl(FAL_BILLING_CREDITS_URL, {
      method: 'GET',
      headers: { Authorization: `Key ${trimmedKey}` },
      signal: AbortSignal.timeout(remainingTimeoutMs(deadlineMs)),
    });
    if (initialRequestsRes.ok && (billingRes.status === 429 || billingRes.status >= 500)) {
      return resolveRequestsFallback(
        initialRequestsRes,
        trimmedKey,
        startMs,
        deadlineMs,
        maskedKey,
        fetchImpl,
      );
    }
    const stepA = await classifyBillingStepA(billingRes, Date.now() - startMs, maskedKey);
    if (stepA !== 'FALLBACK') return stepA;
    return resolveRequestsFallback(
      initialRequestsRes,
      trimmedKey,
      startMs,
      deadlineMs,
      maskedKey,
      fetchImpl,
    );
  } catch {
    return resolveRequestsFallback(
      initialRequestsRes,
      trimmedKey,
      startMs,
      deadlineMs,
      maskedKey,
      fetchImpl,
    );
  }
}
