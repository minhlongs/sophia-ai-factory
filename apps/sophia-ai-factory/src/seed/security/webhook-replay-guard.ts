/**
 * Shared constant-time comparison and timestamp/replay guards for inbound webhooks.
 * Edge-runtime safe — zero Node built-ins.
 * @module seed/security/webhook-replay-guard
 */

export const DEFAULT_WEBHOOK_MAX_DRIFT_SECONDS = 300; // 5 minutes

/**
 * Constant-time UTF-8 string comparison (returns false on empty or mismatched lengths).
 */
export function timingSafeStringEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);

  if (aBytes.length === 0 || aBytes.length !== bBytes.length) {
    return false;
  }

  let diff = 0;
  for (let i = 0; i < aBytes.length; i++) {
    diff |= aBytes[i] ^ bBytes[i];
  }
  return diff === 0;
}

/**
 * Parse a webhook timestamp (Unix seconds, Unix ms, or ISO-8601 string) to Unix seconds.
 */
export function parseWebhookTimestampSeconds(raw: string | number | undefined | null): number | null {
  if (raw === undefined || raw === null || raw === '') return null;

  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0) return null;
    return raw > 1e12 ? Math.floor(raw / 1000) : Math.floor(raw);
  }

  if (typeof raw !== 'string') return null;

  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num <= 0) return null;
    return num > 1e12 ? Math.floor(num / 1000) : Math.floor(num);
  }

  const parsedMs = Date.parse(trimmed);
  if (Number.isNaN(parsedMs) || parsedMs <= 0) return null;
  return Math.floor(parsedMs / 1000);
}

export type WebhookTimestampCheckResult =
  | { ok: true; eventTimestampSec: number | null }
  | { ok: false; reason: 'invalid_timestamp' | 'stale_timestamp' };

/**
 * Validate optional webhook timestamp against a ±maxDriftSeconds window.
 * If no timestamp is provided (`undefined`/`null`/`''`), returns `{ ok: true, eventTimestampSec: null }`.
 */
export function validateWebhookTimestamp(
  raw: string | number | undefined | null,
  maxDriftSeconds: number = DEFAULT_WEBHOOK_MAX_DRIFT_SECONDS,
  nowSec: number = Math.floor(Date.now() / 1000),
): WebhookTimestampCheckResult {
  if (raw === undefined || raw === null || raw === '') {
    return { ok: true, eventTimestampSec: null };
  }

  const parsedSec = parseWebhookTimestampSeconds(raw);
  if (parsedSec === null) {
    return { ok: false, reason: 'invalid_timestamp' };
  }

  if (Math.abs(nowSec - parsedSec) > maxDriftSeconds) {
    return { ok: false, reason: 'stale_timestamp' };
  }

  return { ok: true, eventTimestampSec: parsedSec };
}

/**
 * Monotonic replay guard: returns true if the incoming event timestamp is older
 * than the already-recorded state.
 */
export function isOutOfOrderReplay(
  eventTimestampSec: number | null,
  lastRecordedSec: number | null | undefined,
): boolean {
  if (eventTimestampSec === null) return false;
  if (typeof lastRecordedSec !== 'number' || !Number.isFinite(lastRecordedSec)) return false;
  return eventTimestampSec < lastRecordedSec;
}
