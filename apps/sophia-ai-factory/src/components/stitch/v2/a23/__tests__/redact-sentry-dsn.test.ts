import { describe, expect, it } from 'vitest';
import { redactSentryDsn } from '../a23-contract';

describe('redactSentryDsn', () => {
  it('redacts a standard 32-hex Sentry DSN while keeping protocol, 4-char key prefix, and numeric project ID', () => {
    const raw = 'https://abcdef1234567890abcdef1234567890@o123456.ingest.sentry.io/4507890123';
    const result = redactSentryDsn(raw);

    expect(result).toBe('https://abcd…@[redacted-host]/4507890123');
    expect(result).not.toContain('o123456');
    expect(result).not.toContain('sentry.io');
    expect(result).not.toContain('ef1234567890');
  });

  it('strips legacy secret password and host completely from pub:secret@host/123 DSNs', () => {
    const raw = 'https://publicKey987654:superSecretPasswordXYZ@internal.sentry.corp.example/123';
    const result = redactSentryDsn(raw);

    expect(result).toBe('https://publ…@[redacted-host]/123');
    expect(result).not.toContain('superSecretPasswordXYZ');
    expect(result).not.toContain('Secret');
    expect(result).not.toContain('internal.sentry.corp.example');
    expect(result).not.toContain('corp.example');
  });

  it('returns [redacted] when username is shorter than 8 characters', () => {
    expect(redactSentryDsn('https://short77@o1.ingest.sentry.io/42')).toBe('[redacted]');
    expect(redactSentryDsn('https://o1.ingest.sentry.io/42')).toBe('[redacted]');
  });

  it('omits non-numeric path segments', () => {
    const raw = 'https://abcdef1234567890@o123.ingest.sentry.io/org/secret-path';
    expect(redactSentryDsn(raw)).toBe('https://abcd…@[redacted-host]');
  });

  it('returns [redacted] for malformed strings', () => {
    expect(redactSentryDsn('not-a-valid-url')).toBe('[redacted]');
    expect(redactSentryDsn('://missing-protocol')).toBe('[redacted]');
  });

  it('returns [not configured] for empty, null, or undefined input', () => {
    expect(redactSentryDsn('')).toBe('[not configured]');
    expect(redactSentryDsn('   ')).toBe('[not configured]');
    expect(redactSentryDsn(null)).toBe('[not configured]');
    expect(redactSentryDsn(undefined)).toBe('[not configured]');
  });
});
