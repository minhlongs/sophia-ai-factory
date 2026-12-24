import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mockLoggerWarn = vi.hoisted(() => vi.fn());
const mockLoggerError = vi.hoisted(() => vi.fn());

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: mockLoggerWarn, error: mockLoggerError },
}));

import { POST } from '../route';

function makeRequest(body: string, headers?: Record<string, string>): NextRequest {
  return new NextRequest('http://localhost/api/csp-report', {
    method: 'POST',
    headers,
    body,
  });
}

describe('POST /api/csp-report', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects requests whose Content-Length exceeds 16KB with 413', async () => {
    const res = await POST(makeRequest('{}', { 'content-length': String(17 * 1024) }));
    expect(res.status).toBe(413);
    expect(mockLoggerWarn).not.toHaveBeenCalled();
  });

  it('rejects requests whose actual body exceeds 16KB with 413', async () => {
    const huge = 'a'.repeat(16 * 1024 + 1);
    const res = await POST(makeRequest(huge));
    expect(res.status).toBe(413);
    expect(mockLoggerWarn).not.toHaveBeenCalled();
  });

  it('parses CSP report JSON and scrubs document-uri and referrer PII', async () => {
    const payload = JSON.stringify({
      'csp-report': {
        'document-uri': 'https://example.com/secret?token=123',
        referrer: 'https://ref.example.com/private',
        'violated-directive': 'script-src',
      },
    });
    const res = await POST(makeRequest(payload, { 'user-agent': 'TestBrowser/1.0' }));
    expect(res.status).toBe(204);
    expect(mockLoggerWarn).toHaveBeenCalledWith('[csp-report] CSP violation received', {
      ua: 'TestBrowser/1.0',
      report: {
        'csp-report': {
          'document-uri': '[redacted]',
          referrer: '[redacted]',
          'violated-directive': 'script-src',
        },
      },
    });
  });

  it('logs raw text when body is not valid JSON', async () => {
    const res = await POST(makeRequest('not-json-body'));
    expect(res.status).toBe(204);
    expect(mockLoggerWarn).toHaveBeenCalledWith('[csp-report] CSP violation received', {
      ua: 'unknown',
      report: 'not-json-body',
    });
  });

  it('logs JSON object without csp-report key as-is', async () => {
    const res = await POST(makeRequest(JSON.stringify({ type: 'csp-violation', body: {} })));
    expect(res.status).toBe(204);
    expect(mockLoggerWarn).toHaveBeenCalledWith('[csp-report] CSP violation received', {
      ua: 'unknown',
      report: { type: 'csp-violation', body: {} },
    });
  });

  it('returns 204 and logs error when request.text() throws', async () => {
    const badReq = {
      headers: new Headers(),
      text: vi.fn().mockRejectedValue(new Error('stream aborted')),
    } as unknown as NextRequest;

    const res = await POST(badReq);
    expect(res.status).toBe(204);
    expect(mockLoggerError).toHaveBeenCalledWith('[csp-report] Parse failed', expect.any(Error));
  });
});
