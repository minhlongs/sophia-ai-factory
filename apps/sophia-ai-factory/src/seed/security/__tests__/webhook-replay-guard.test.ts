/** @vitest-environment node */
import { describe, it, expect } from 'vitest';
import {
  timingSafeStringEqual,
  parseWebhookTimestampSeconds,
  validateWebhookTimestamp,
  isOutOfOrderReplay,
} from '../webhook-replay-guard';

describe('webhook-replay-guard (F26)', () => {
  it('timingSafeStringEqual compares equal/unequal/empty strings safely', () => {
    expect(timingSafeStringEqual('secret-token', 'secret-token')).toBe(true);
    expect(timingSafeStringEqual('secret-token', 'secret-tokeN')).toBe(false);
    expect(timingSafeStringEqual('short', 'longer-token')).toBe(false);
    expect(timingSafeStringEqual('', '')).toBe(false);
  });

  it('parses unix seconds, unix milliseconds, and ISO-8601 timestamps', () => {
    expect(parseWebhookTimestampSeconds(1700000000)).toBe(1700000000);
    expect(parseWebhookTimestampSeconds(1700000000123)).toBe(1700000000);
    expect(parseWebhookTimestampSeconds('1700000000')).toBe(1700000000);
    expect(parseWebhookTimestampSeconds('2026-12-11T10:00:00Z')).toBe(
      Math.floor(Date.parse('2026-12-11T10:00:00Z') / 1000),
    );
    expect(parseWebhookTimestampSeconds('not-a-date')).toBeNull();
    expect(parseWebhookTimestampSeconds(-5)).toBeNull();
  });

  it('validateWebhookTimestamp allows missing timestamp, accepts fresh, rejects stale/invalid', () => {
    const now = 1700000000;
    expect(validateWebhookTimestamp(undefined, 300, now)).toEqual({
      ok: true,
      eventTimestampSec: null,
    });
    expect(validateWebhookTimestamp(now - 120, 300, now)).toEqual({
      ok: true,
      eventTimestampSec: now - 120,
    });
    expect(validateWebhookTimestamp(now - 301, 300, now)).toEqual({
      ok: false,
      reason: 'stale_timestamp',
    });
    expect(validateWebhookTimestamp(now + 400, 300, now)).toEqual({
      ok: false,
      reason: 'stale_timestamp',
    });
    expect(validateWebhookTimestamp('garbage', 300, now)).toEqual({
      ok: false,
      reason: 'invalid_timestamp',
    });
  });

  it('isOutOfOrderReplay detects older timestamps than recorded_at', () => {
    expect(isOutOfOrderReplay(1000, 1050)).toBe(true);
    expect(isOutOfOrderReplay(1050, 1050)).toBe(false);
    expect(isOutOfOrderReplay(1100, 1050)).toBe(false);
    expect(isOutOfOrderReplay(null, 1050)).toBe(false);
    expect(isOutOfOrderReplay(1000, null)).toBe(false);
  });
});
