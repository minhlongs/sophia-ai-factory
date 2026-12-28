/**
 * Provider Health Probe — Live upstream connection & authentication validator.
 *
 * Calls upstream lightweight provider endpoints with a strict 5s timeout.
 * Never logs raw key bytes; masks key to `****...${last4}`.
 *
 * @module tree/byok/provider-probe
 */

import { logger } from '@/seed/utils/logger-utility';
import {
  maskApiKey,
  resolveProviderHealthStatus,
} from '@/tree/byok/provider-health-checker';
import {
  PROBE_TARGETS,
  type ProbeResult,
  type ProbeTarget,
} from './provider-probe-endpoints';
import {
  classifyElevenLabsHttp400,
  elevenLabsResult,
  elevenLabsUnknownResult,
  validateElevenLabsUserResponse,
} from './elevenlabs-probe-response';

import {
  sanitizeCredential,
  isMaskedCredential,
  validateDID,
  isProVideoByokProvider,
  validateProVideoByokKeyFormat,
  isDeepResearchByokProvider,
  validateDeepResearchByokKeyFormat,
} from './key-format-validators';
import {
  enrichFalAiProbeWithBalance,
  probeFalAiKeyAndBalance,
} from './fal-balance-probe';

export { PROBE_TARGETS, probeFalAiKeyAndBalance, type ProbeResult, type ProbeTarget };

async function handleProbeSuccessResponse(
  provider: string,
  res: Response,
  status: ProbeResult['status'],
  latencyMs: number,
  maskedKey: string,
): Promise<ProbeResult> {
  if (provider === 'elevenlabs') {
    let payload: unknown;
    try {
      payload = await res.json();
    } catch {
      return elevenLabsUnknownResult(provider, maskedKey, latencyMs, res.status);
    }
    if (!validateElevenLabsUserResponse(payload)) {
      return elevenLabsUnknownResult(provider, maskedKey, latencyMs, res.status);
    }
  }

  if (provider === 'openrouter' && typeof res.json === 'function') {
    const payload = (await res.json().catch(() => null)) as {
      data?: { limit?: number | null; limit_remaining?: number | null };
    } | null;
    const limit = payload?.data?.limit;
    const remaining = payload?.data?.limit_remaining;
    if (
      typeof limit === 'number' && Number.isFinite(limit) &&
      typeof remaining === 'number' && Number.isFinite(remaining) &&
      remaining <= 0
    ) {
      return {
        ok: false,
        valid: false,
        provider,
        status: resolveProviderHealthStatus({ hasKey: true, probeSuccess: false, httpStatus: 402 }),
        latencyMs,
        httpStatus: 402,
        message: 'Your OpenRouter API key has $0 remaining credit limit. Please top up or raise the key limit on openrouter.ai.',
        message_vi: 'Khóa API OpenRouter này đã hết hạn mức tín dụng (còn $0). Vui lòng nạp thêm hoặc tăng giới hạn khóa tại openrouter.ai.',
        maskedKey,
      };
    }
  }

  return {
    ok: true,
    valid: true,
    provider,
    status,
    latencyMs,
    httpStatus: res.status,
    message: provider === 'fal-ai'
      ? 'API key authenticated for request listing; generation permissions and balance were not checked'
      : 'Connection successful and key is active',
    message_vi: provider === 'fal-ai'
      ? 'Khóa API đã xác thực quyền đọc yêu cầu; chưa kiểm tra quyền tạo nội dung hoặc số dư'
      : 'Kết nối thành công và khóa đang hoạt động',
    maskedKey,
  };
}

function resolveHttpErrorMessages(httpStatus: number): { message: string; message_vi: string } {
  if (httpStatus === 401) {
    return { message: 'Invalid API key credentials', message_vi: 'Khóa API không hợp lệ hoặc đã bị thu hồi' };
  }
  if (httpStatus === 403) {
    return {
      message: 'Provider denied access: key may be invalid or lack required permission or scope (403)',
      message_vi: 'Nhà cung cấp từ chối truy cập: khóa có thể không hợp lệ hoặc thiếu quyền truy cập (403)',
    };
  }
  if (httpStatus === 404) {
    return {
      message: 'Provider verification endpoint not found (404)',
      message_vi: 'Không tìm thấy điểm cuối xác minh của nhà cung cấp (404)',
    };
  }
  if (httpStatus === 402) {
    return {
      message: 'Provider account or API key has insufficient credits (402)',
      message_vi: 'Tài khoản hoặc khóa API đã hết tín dụng (credit) (402)',
    };
  }
  if (httpStatus === 429) {
    return {
      message: `Provider quota or rate limit reached (${httpStatus})`,
      message_vi: `Nhà cung cấp đã đạt giới hạn tần suất hoặc hết hạn mức (${httpStatus})`,
    };
  }
  if (httpStatus >= 500) {
    return {
      message: `Provider temporarily unavailable (${httpStatus})`,
      message_vi: `Nhà cung cấp tạm thời không khả dụng (${httpStatus})`,
    };
  }
  return {
    message: `Provider returned status ${httpStatus}`,
    message_vi: `Nhà cung cấp trả về mã lỗi ${httpStatus}`,
  };
}

async function handleProbeFailureResponse(
  provider: string,
  res: Response,
  status: ProbeResult['status'],
  latencyMs: number,
  maskedKey: string,
): Promise<ProbeResult> {
  if (provider === 'elevenlabs' && res.status === 400) {
    const payload = await res.json().catch(() => null);
    const classification = classifyElevenLabsHttp400(payload);
    if (classification) {
      return elevenLabsResult(provider, maskedKey, latencyMs, classification, res.status);
    }
  }

  const effectiveStatus = res.status === 404 ? 'PROVIDER_UNAVAILABLE' : status;
  const { message, message_vi } = resolveHttpErrorMessages(res.status);
  return {
    ok: false,
    valid: false,
    provider,
    status: effectiveStatus,
    latencyMs,
    httpStatus: res.status,
    message,
    message_vi,
    maskedKey,
  };
}

function probeProVideoByokKey(
  provider: 'screenshotone' | 'urlbox' | 'shotstack' | 'creatomate',
  apiKey: string,
  maskedKey: string,
): ProbeResult {
  const formatCheck = isMaskedCredential(apiKey)
    ? { ok: false as const, message: 'API key is masked or empty' }
    : validateProVideoByokKeyFormat(provider, apiKey);
  if (!formatCheck.ok) {
    return {
      ok: false,
      valid: false,
      provider,
      status: 'INVALID',
      latencyMs: 0,
      httpStatus: 400,
      message: formatCheck.message,
      message_vi: 'Định dạng khóa API không hợp lệ',
      maskedKey,
    };
  }
  return {
    ok: true,
    valid: true,
    provider,
    status: 'ACTIVE',
    latencyMs: 0,
    httpStatus: 200,
    message: 'API key format verified (non-destructive check; live billing endpoint not invoked)',
    message_vi: 'Đã xác thực định dạng khóa API (kiểm tra an toàn không tốn phí)',
    maskedKey,
  };
}

async function probeDeepResearchByokKey(
  provider: 'firecrawl' | 'scrapecreators' | 'monid',
  apiKey: string,
  maskedKey: string,
  timeoutMs: number,
): Promise<ProbeResult> {
  const formatCheck = isMaskedCredential(apiKey)
    ? { ok: false as const, message: 'API key is masked or empty' }
    : validateDeepResearchByokKeyFormat(provider, apiKey);
  if (!formatCheck.ok) {
    return {
      ok: false,
      valid: false,
      provider,
      status: 'INVALID',
      latencyMs: 0,
      httpStatus: 400,
      message: formatCheck.message,
      message_vi: 'Định dạng khóa API không hợp lệ',
      maskedKey,
    };
  }
  if (provider !== 'monid') {
    return {
      ok: true,
      valid: true,
      provider,
      status: 'ACTIVE',
      latencyMs: 0,
      httpStatus: 200,
      message: 'API key format verified (non-destructive $0.00 check; scraping credits not consumed)',
      message_vi: 'Đã xác thực định dạng khóa API (kiểm tra an toàn $0.00 không tốn credit cào dữ liệu)',
      maskedKey,
    };
  }
  const start = Date.now();
  try {
    const res = await fetch('https://api.monid.ai/v1/discover', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${formatCheck.trimmedKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ query: 'saas', limit: 1 }),
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    });
    const latencyMs = Date.now() - start;
    const status = resolveProviderHealthStatus({ hasKey: true, probeSuccess: res.ok, httpStatus: res.status });
    return res.ok
      ? await handleProbeSuccessResponse(provider, res, status, latencyMs, maskedKey)
      : await handleProbeFailureResponse(provider, res, status, latencyMs, maskedKey);
  } catch (err) {
    return buildProbeNetworkError(provider, err, Date.now() - start, timeoutMs, maskedKey);
  }
}

function buildProbeNetworkError(
  provider: string,
  err: unknown,
  latencyMs: number,
  timeoutMs: number,
  maskedKey: string,
): ProbeResult {
  const msg = err instanceof Error ? err.message : String(err);
  const isTimeout = msg.includes('timeout') || msg.includes('abort') || msg.includes('TimeoutError');
  logger.warn('[provider-probe] Upstream probe failed', { provider, isTimeout, latencyMs });

  const httpStatus = isTimeout ? 504 : 502;
  const status = resolveProviderHealthStatus({ hasKey: true, isTimeout, probeSuccess: false, httpStatus });
  return {
    ok: false, valid: false, provider, status, latencyMs, httpStatus,
    message: isTimeout ? `Provider connection timed out (${timeoutMs / 1000}s)` : 'Provider connection failed',
    message_vi: isTimeout ? `Kết nối tới nhà cung cấp hết thời gian (${timeoutMs / 1000}s)` : 'Lỗi kết nối tới nhà cung cấp',
    maskedKey,
  };
}

/**
 * Perform a real-time live ping probe against the upstream provider.
 *
 * @param provider - Provider identifier (e.g. 'openrouter', 'elevenlabs')
 * @param apiKey - Plaintext API key to probe
 * @param timeoutMs - Maximum probe timeout in milliseconds (default: 5000)
 */
export async function probeProviderApiKey(
  provider: string,
  apiKey: string,
  timeoutMs = 5_000,
): Promise<ProbeResult> {
  const target = PROBE_TARGETS[provider];
  const trimmedKey = provider === 'fal-ai' ? apiKey.trim() : sanitizeCredential(apiKey);
  const maskedKey = maskApiKey(trimmedKey);
  const start = Date.now();

  if (isProVideoByokProvider(provider)) {
    return probeProVideoByokKey(provider, apiKey, maskedKey);
  }
  if (isDeepResearchByokProvider(provider)) {
    return probeDeepResearchByokKey(provider, apiKey, maskedKey, timeoutMs);
  }

  if (!target) {
    return {
      ok: false, valid: false, provider, status: 'UNKNOWN', latencyMs: 0, httpStatus: 400,
      message: `Unsupported provider for live probe: ${provider}`,
      message_vi: `Nhà cung cấp chưa được hỗ trợ kiểm tra trực tiếp: ${provider}`,
      maskedKey,
    };
  }

  if (!trimmedKey || isMaskedCredential(trimmedKey) || (provider === 'd-id' && !validateDID(trimmedKey).ok)) {
    return {
      ok: false, valid: false, provider, status: 'INVALID', latencyMs: 0, httpStatus: 400,
      message: 'API key is required',
      message_vi: 'Vui lòng nhập khóa API',
      maskedKey,
    };
  }

  try {
    const headers = target.headers(trimmedKey);
    if (!headers) {
      return {
        ok: false, valid: false, provider, status: 'INVALID', latencyMs: 0, httpStatus: 400,
        message: 'Invalid D-ID key format. Use the key from D-ID Studio.',
        message_vi: 'Định dạng khóa D-ID không hợp lệ. Hãy dùng khóa từ D-ID Studio.',
        maskedKey,
      };
    }

    const res = await fetch(target.url, {
      method: target.method,
      headers,
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (provider === 'fal-ai' && typeof res.text === 'function') {
      return await enrichFalAiProbeWithBalance(trimmedKey, res, start, timeoutMs);
    }

    const latencyMs = Date.now() - start;
    const status = resolveProviderHealthStatus({ hasKey: true, probeSuccess: res.ok, httpStatus: res.status });
    return res.ok
      ? await handleProbeSuccessResponse(provider, res, status, latencyMs, maskedKey)
      : await handleProbeFailureResponse(provider, res, status, latencyMs, maskedKey);
  } catch (err) {
    return buildProbeNetworkError(provider, err, Date.now() - start, timeoutMs, maskedKey);
  }
}
