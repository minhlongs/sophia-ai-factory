'use client';

/**
 * Event handlers for ApiKeysManager.
 * Layer: components/settings
 * @module components/settings/api-keys-manager-handlers
 */

import { getCsrfHeaders } from '@/seed/security/use-csrf-token';
import { isMaskedCredential, sanitizeCredential } from '@/tree/byok/key-format-validators';

const FORMAT_ONLY_PROVIDERS = new Set([
  'inngest',
  's3_storage',
  'social_relay',
  'youtube_oauth',
  'tiktok_oauth',
  'instagram_oauth',
]);

async function validateProviderKeyLive(
  providerId: string,
  trimmedKey: string,
  csrfHeaders: Record<string, string>,
  isVi: boolean,
): Promise<{ ok: boolean; message?: string }> {
  if (FORMAT_ONLY_PROVIDERS.has(providerId)) return { ok: true };
  const valRes = await fetch('/api/setup-wizard/validate-key', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...csrfHeaders },
    body: JSON.stringify({ provider: providerId, api_key: trimmedKey }),
  });
  const valData = (await valRes.json().catch(() => ({}))) as { ok?: boolean; message?: string };
  if (valRes.ok && valData.ok) return { ok: true };
  return {
    ok: false,
    message: isVi
      ? 'Xác thực khóa API thất bại. Vui lòng kiểm tra lại.'
      : valData.message || 'Key validation failed.',
  };
}

export async function handleTestAndSave(
  providerId: string,
  inputKey: string,
  locale: 'vi' | 'en' = 'en',
): Promise<{ ok: boolean; message?: string }> {
  const isVi = locale === 'vi';
  if (!sanitizeCredential(inputKey) || isMaskedCredential(inputKey)) {
    return { ok: false, message: isVi ? 'Khóa API không được để trống.' : 'Key cannot be empty' };
  }
  try {
    const csrfHeaders = getCsrfHeaders();
    const liveCheck = await validateProviderKeyLive(providerId, inputKey.trim(), csrfHeaders, isVi);
    if (!liveCheck.ok) return liveCheck;
    const saveRes = await fetch('/api/user/byok', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...csrfHeaders },
      body: JSON.stringify({ provider: providerId, key: inputKey.trim() }),
    });
    if (saveRes.ok) {
      return {
        ok: true,
        message: isVi ? `Đã kết nối ${providerId} thành công!` : `Connected ${providerId}!`,
      };
    }
    const err = (await saveRes.json().catch(() => ({}))) as { error?: string };
    return {
      ok: false,
      message: isVi ? 'Không thể lưu khóa API. Vui lòng thử lại.' : err.error || 'Failed to save key',
    };
  } catch {
    return {
      ok: false,
      message: isVi ? 'Lỗi kết nối mạng. Vui lòng thử lại.' : 'Network connection failed',
    };
  }
}

export async function handleRevoke(
  providerId: string,
  locale: 'vi' | 'en' = 'en',
): Promise<{ ok: boolean; message?: string }> {
  const isVi = locale === 'vi';
  const promptText = isVi
    ? `Bạn có chắc muốn thu hồi khóa cho ${providerId}?`
    : `Are you sure you want to revoke the key for ${providerId}?`;
  if (!confirm(promptText)) return { ok: false };
  try {
    const res = await fetch('/api/user/byok', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
      body: JSON.stringify({ provider: providerId }),
    });
    if (res.ok) {
      return {
        ok: true,
        message: isVi ? `Đã thu hồi khóa ${providerId}.` : `Revoked ${providerId} key.`,
      };
    }
    return {
      ok: false,
      message: isVi ? 'Không thể thu hồi khóa API.' : 'Failed to revoke key',
    };
  } catch {
    return {
      ok: false,
      message: isVi ? 'Không thể thu hồi khóa API.' : 'Failed to revoke key',
    };
  }
}