/**
 * Unit tests for Cloudflare Email Service client + Resend removal regression guard.
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockGetCloudflareContext } = vi.hoisted(() => ({
  mockGetCloudflareContext: vi.fn(),
}));

vi.mock('@opennextjs/cloudflare', () => ({
  getCloudflareContext: mockGetCloudflareContext,
}));

import {
  formatEmailFrom,
  getCloudflareEmailBinding,
  isCloudflareEmailConfigured,
  parseEmailAddress,
  sanitizeHeaderValue,
  sendCloudflareEmail,
  stripHtmlToText,
} from '../cloudflare-email-client';

function walkTsFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (entry === 'node_modules' || entry === '.next') continue;
      walkTsFiles(full, acc);
    } else if (/\.(ts|tsx|js|mjs)$/.test(entry)) {
      acc.push(full);
    }
  }
  return acc;
}

describe('parseEmailAddress', () => {
  it('parses bare email address', () => {
    expect(parseEmailAddress('noreply@mekongmind.com')).toEqual({
      email: 'noreply@mekongmind.com',
    });
  });

  it('parses Display Name <email@domain>', () => {
    expect(parseEmailAddress('Sophia AI <noreply@mekongmind.com>')).toEqual({
      email: 'noreply@mekongmind.com',
      name: 'Sophia AI',
    });
  });

  it('parses quoted display name', () => {
    expect(parseEmailAddress('"MediaForge, Inc." <hello@mediaforge.io>')).toEqual({
      email: 'hello@mediaforge.io',
      name: 'MediaForge, Inc.',
    });
  });

  it('parses angle-bracketed email without name', () => {
    expect(parseEmailAddress('<ops@mekongmind.com>')).toEqual({
      email: 'ops@mekongmind.com',
    });
  });

  it('formats branded sender without nested angle brackets and strips CRLF', () => {
    expect(formatEmailFrom('Acme\r\nBcc: evil@attacker.com', 'Sophia AI <noreply@mekongmind.com>')).toBe(
      'Acme Bcc: evil@attacker.com <noreply@mekongmind.com>',
    );
    expect(sanitizeHeaderValue('Hello\r\nWorld')).toBe('Hello World');
  });
});

describe('stripHtmlToText', () => {
  it('converts HTML tags into clean plain text', () => {
    expect(stripHtmlToText('<h1>Welcome</h1><p>Hello <strong>world</strong>!</p>')).toBe(
      'Welcome\nHello world !',
    );
  });
});

describe('sendCloudflareEmail', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCloudflareContext.mockRejectedValue(new Error('No CF context in unit tests'));
    delete process.env.CLOUDFLARE_EMAIL_API_TOKEN;
    delete process.env.CLOUDFLARE_ACCOUNT_ID;
    delete process.env.EMAIL_FROM;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.unstubAllEnvs();
  });

  it('sends via native Workers EMAIL binding with parsed from, html, and auto-generated text', async () => {
    const mockSend = vi.fn().mockResolvedValue({ messageId: 'cf-msg-123' });
    mockGetCloudflareContext.mockResolvedValue({ env: { EMAIL: { send: mockSend } } });

    expect(await getCloudflareEmailBinding()).not.toBeNull();
    expect(mockGetCloudflareContext).toHaveBeenCalledWith({ async: true });
    expect(await isCloudflareEmailConfigured()).toBe(true);

    const res = await sendCloudflareEmail({
      to: 'ceo@example.com',
      from: 'Sophia AI <noreply@mekongmind.com>',
      replyTo: 'Support <support@mekongmind.com>',
      subject: 'Welcome!',
      html: '<h1>Welcome!</h1><p>Ready to launch.</p>',
      headers: { 'X-Campaign-ID': 'welcome-1' },
    });

    expect(res).toEqual({
      success: true,
      messageId: 'cf-msg-123',
      provider: 'cloudflare-email',
    });
    expect(mockSend).toHaveBeenCalledWith({
      to: 'ceo@example.com',
      from: { email: 'noreply@mekongmind.com', name: 'Sophia AI' },
      replyTo: { email: 'support@mekongmind.com', name: 'Support' },
      subject: 'Welcome!',
      html: '<h1>Welcome!</h1><p>Ready to launch.</p>',
      text: 'Welcome!\nReady to launch.',
      headers: { 'X-Campaign-ID': 'welcome-1' },
    });
  });

  it('HTML-escapes plain text when generating fallback <pre> HTML', async () => {
    const mockSend = vi.fn().mockResolvedValue({ messageId: 'cf-msg-esc' });
    mockGetCloudflareContext.mockResolvedValue({ env: { EMAIL: { send: mockSend } } });

    await sendCloudflareEmail({
      to: 'ceo@example.com',
      subject: 'Alert <script>alert(1)</script>',
      text: 'Value: <img src=x onerror=alert(1)> & "quotes" \'single\'',
    });

    const sentPayload = mockSend.mock.calls[0][0] as { html?: string; text?: string };
    expect(sentPayload.html).toBe(
      '<pre>Value: &lt;img src=x onerror=alert(1)&gt; &amp; &quot;quotes&quot; &#39;single&#39;</pre>',
    );
    expect(sentPayload.text).toBe('Value: <img src=x onerror=alert(1)> & "quotes" \'single\'');
  });

  it('returns error result when Workers EMAIL binding throws', async () => {
    const mockSend = vi.fn().mockRejectedValue(new Error('E_SENDER_NOT_VERIFIED'));
    mockGetCloudflareContext.mockResolvedValue({ env: { EMAIL: { send: mockSend } } });

    const res = await sendCloudflareEmail({
      to: 'ceo@example.com',
      subject: 'Test',
      html: '<p>Hello</p>',
    });

    expect(res).toEqual({
      success: false,
      error: 'E_SENDER_NOT_VERIFIED',
      provider: 'cloudflare-email',
    });
  });

  it('falls back to Cloudflare Email Sending REST API when binding absent and REST env configured', async () => {
    process.env.CLOUDFLARE_EMAIL_API_TOKEN = 'cf_token_test';
    process.env.CLOUDFLARE_ACCOUNT_ID = 'acct_123';

    expect(await isCloudflareEmailConfigured()).toBe(true);

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        result: { message_id: 'cf-server-msg-99', delivered: ['ceo@example.com'], permanent_bounces: [], queued: [] },
      }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const res = await sendCloudflareEmail({
      to: 'ceo@example.com',
      from: 'Sophia AI <noreply@mekongmind.com>',
      replyTo: 'support@mekongmind.com',
      subject: 'REST Test\r\nInjected',
      html: '<p>Hello REST</p>',
      text: 'Hello REST',
    });

    expect(res.success).toBe(true);
    expect(res.messageId).toBe('cf-server-msg-99');
    expect(res.provider).toBe('cloudflare-email');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.cloudflare.com/client/v4/accounts/acct_123/email/sending/send');
    const parsedBody = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(parsedBody.from).toEqual({ address: 'noreply@mekongmind.com', name: 'Sophia AI' });
    expect(parsedBody.reply_to).toBe('support@mekongmind.com');
    expect(parsedBody.subject).toBe('REST Test Injected');
  });

  it('returns error result when Cloudflare REST API responds non-OK', async () => {
    process.env.CLOUDFLARE_EMAIL_API_TOKEN = 'cf_token_test';
    process.env.CLOUDFLARE_ACCOUNT_ID = 'acct_123';

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      text: async () => 'Sender domain not verified',
    }) as unknown as typeof fetch;

    const res = await sendCloudflareEmail({
      to: 'ceo@example.com',
      subject: 'REST Fail',
      text: 'body',
    });

    expect(res.success).toBe(false);
    expect(res.provider).toBe('cloudflare-email');
    expect(res.error).toContain('Cloudflare Email REST 400');
  });

  it('returns clean dry-run result when neither binding nor REST credentials are configured', async () => {
    expect(await isCloudflareEmailConfigured()).toBe(false);

    const res = await sendCloudflareEmail({
      to: 'dev@example.com',
      subject: 'Local dev test',
      html: '<p>Hi</p>',
    });

    expect(res).toEqual({
      success: false,
      error: 'Cloudflare Email Service not configured',
      provider: 'dry-run',
    });
  });
});

describe('Resend removal regression guard', () => {
  it('contains zero Resend SDK imports and zero api.resend.com URLs across src/', () => {
    const srcRoot = resolve(__dirname, '../../..');
    const files = walkTsFiles(srcRoot);
    const resendImportHits: string[] = [];
    const resendApiHits: string[] = [];

    for (const file of files) {
      if (file.endsWith('cloudflare-email-client.test.ts')) continue;
      const content = readFileSync(file, 'utf8');
      if (/from\s+['"]resend['"]/.test(content)) {
        resendImportHits.push(file);
      }
      if (content.includes('https://api.resend.com')) {
        resendApiHits.push(file);
      }
    }

    expect(resendImportHits).toEqual([]);
    expect(resendApiHits).toEqual([]);
  });
});
