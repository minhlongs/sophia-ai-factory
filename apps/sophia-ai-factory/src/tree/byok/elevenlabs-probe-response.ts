import type { ProviderHealthStatus } from './provider-health-checker';

interface ElevenLabsErrorClassification {
  status: ProviderHealthStatus;
  message: string;
  message_vi: string;
}

const ERROR_CLASSIFICATIONS: Record<string, ElevenLabsErrorClassification> = {
  invalid_api_key: {
    status: 'INVALID',
    message: 'ElevenLabs rejected this API key. Check the key and try again.',
    message_vi: 'ElevenLabs từ chối khóa API này. Vui lòng kiểm tra khóa và thử lại.',
  },
  quota_exceeded: {
    status: 'PROVIDER_UNAVAILABLE',
    message: 'ElevenLabs reports the account quota is exhausted. Check your plan or usage and try again later.',
    message_vi: 'ElevenLabs thông báo tài khoản đã hết hạn mức. Vui lòng kiểm tra gói hoặc mức sử dụng và thử lại sau.',
  },
};

function errorCodeFrom(payload: unknown): string | undefined {
  if (!payload || typeof payload !== 'object') return undefined;
  const detail = (payload as { detail?: unknown }).detail;
  if (!detail || typeof detail !== 'object') return undefined;
  const value = detail as { code?: unknown; status?: unknown; type?: unknown };
  for (const candidate of [value.code, value.status, value.type]) {
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim().toLowerCase();
  }
  return undefined;
}

export function elevenLabsResult(
  provider: string,
  maskedKey: string,
  latencyMs: number,
  result: ElevenLabsErrorClassification,
  httpStatus: number,
): import('./provider-probe-endpoints').ProbeResult {
  return {
    ok: false,
    valid: false,
    provider,
    status: result.status,
    latencyMs,
    httpStatus,
    message: result.message,
    message_vi: result.message_vi,
    maskedKey,
  };
}

export function elevenLabsUnknownResult(
  provider: string,
  maskedKey: string,
  latencyMs: number,
  httpStatus: number,
): import('./provider-probe-endpoints').ProbeResult {
  return elevenLabsResult(provider, maskedKey, latencyMs, {
    status: 'UNKNOWN',
    message: 'ElevenLabs returned an unrecognized or invalid account response. Check the API key and try again.',
    message_vi: 'ElevenLabs trả về phản hồi tài khoản không hợp lệ hoặc không xác định. Vui lòng kiểm tra khóa API và thử lại.',
  }, httpStatus);
}

export function classifyElevenLabsHttp400(payload: unknown): ElevenLabsErrorClassification {
  const code = errorCodeFrom(payload);
  if (code === 'missing_permissions') {
    return {
      status: 'UNKNOWN',
      message: 'ElevenLabs could not verify this key with the requested account endpoint. Check the key permissions or try another key.',
      message_vi: 'ElevenLabs không thể xác minh khóa này qua điểm cuối tài khoản. Vui lòng kiểm tra quyền của khóa hoặc thử khóa khác.',
    };
  }
  return (code ? ERROR_CLASSIFICATIONS[code] : undefined) ?? {
    status: 'UNKNOWN',
    message: 'ElevenLabs rejected the verification request. Check the key permissions and request details, then try again.',
    message_vi: 'ElevenLabs từ chối yêu cầu xác minh. Vui lòng kiểm tra quyền của khóa và thông tin yêu cầu rồi thử lại.',
  };
}

export function validateElevenLabsUserResponse(payload: unknown): boolean {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return false;
  const userId = (payload as { user_id?: unknown }).user_id;
  return typeof userId === 'string' && userId.trim().length > 0;
}
