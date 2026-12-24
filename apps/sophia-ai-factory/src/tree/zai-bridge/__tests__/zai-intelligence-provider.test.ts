import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BasicLocalStrategy,
  DEFAULT_ZAI_MCP_TIMEOUT_MS,
  RemoteZAiMcpAdapter,
  resolveZAiIntelligenceProvider,
  type ZAiCompileRequest,
} from '../index';

function generateRuntimeSecret(bytes = 24): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function computeExpectedHmacHex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
}

const SAMPLE_REQUEST: ZAiCompileRequest = {
  productName: 'Sophia Clip Engine',
  productSummary: 'Auto-builds 9:16 affiliate product demos from a single URL.',
  targetAudience: 'solo creators',
  ctaLabel: 'Try it free today',
  locale: 'en',
  durationSeconds: 22,
};

const PUBLIC_ENDPOINT = 'https://mcp.zai-private.example.com/v1/rpc';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('resolveZAiIntelligenceProvider', () => {
  it('returns BasicLocalStrategy when endpoint or key is absent', () => {
    const noConfig = resolveZAiIntelligenceProvider();
    expect(noConfig).toBeInstanceOf(BasicLocalStrategy);
    expect(noConfig.capabilities).toEqual({
      mode: 'basic_local_oss',
      maxHooks: 1,
      hasEvRadar: false,
    });

    const missingKey = resolveZAiIntelligenceProvider({ zaiMcpEndpoint: PUBLIC_ENDPOINT });
    expect(missingKey).toBeInstanceOf(BasicLocalStrategy);
  });

  it('returns RemoteZAiMcpAdapter when both endpoint and key are configured', () => {
    const provider = resolveZAiIntelligenceProvider({
      zaiMcpEndpoint: PUBLIC_ENDPOINT,
      zaiMcpKey: generateRuntimeSecret(),
    });
    expect(provider).toBeInstanceOf(RemoteZAiMcpAdapter);
    expect(provider.capabilities).toEqual({
      mode: 'remote_zai_blackbox_mcp',
      maxHooks: 7,
      hasEvRadar: true,
    });
  });
});

describe('BasicLocalStrategy', () => {
  it('produces a complete 1-hook 9:16 1080x1920 60/40 split-screen storyboard offline', async () => {
    const strategy = new BasicLocalStrategy();
    const pack = await strategy.compileStoryboard(SAMPLE_REQUEST);

    expect(pack.providerMode).toBe('basic_local_oss');
    expect(pack.aspectRatio).toBe('9:16');
    expect(pack.resolution).toBe('1080x1920');
    expect(pack.layout).toBe('split_screen_60_40');
    expect(pack.totalDurationSec).toBe(22);
    expect(pack.hookCount).toBe(1);
    expect(pack.hooks).toHaveLength(1);
    expect(pack.evScoreBand).toBe('UNSCORED_LOCAL_OSS');
    expect(pack.fallbackUsed).toBe(false);
    expect(pack.segments).toHaveLength(3);
    expect(pack.segments[0]).toMatchObject({ id: 'hook', startSec: 0, endSec: 3 });
    expect(pack.segments[1]).toMatchObject({ id: 'demo', startSec: 3, endSec: 17 });
    expect(pack.segments[2]).toMatchObject({ id: 'cta', startSec: 17, endSec: 22 });
  });

  it('clamps duration to [20, 24] seconds and supports Vietnamese locale', async () => {
    const strategy = new BasicLocalStrategy();
    const shortPack = await strategy.compileStoryboard({
      ...SAMPLE_REQUEST,
      locale: 'vi',
      durationSeconds: 10,
    });
    expect(shortPack.totalDurationSec).toBe(20);
    expect(shortPack.segments[1]).toMatchObject({ startSec: 3, endSec: 15 });
    expect(shortPack.segments[2]).toMatchObject({ startSec: 15, endSec: 20 });
    expect(shortPack.segments[1].onScreenText).toContain('Demo trực tiếp:');

    const longPack = await strategy.compileStoryboard({
      ...SAMPLE_REQUEST,
      durationSeconds: 40,
    });
    expect(longPack.totalDurationSec).toBe(24);
  });
});

describe('RemoteZAiMcpAdapter', () => {
  it('uses 4500ms default timeout and sends verified HMAC-SHA256 + Bearer headers on happy path', async () => {
    expect(DEFAULT_ZAI_MCP_TIMEOUT_MS).toBe(4500);

    const apiKey = generateRuntimeSecret();
    const signingSecret = generateRuntimeSecret();
    let capturedHeaders: Record<string, string> = {};
    let capturedBody = '';

    const remotePayload = {
      jsonrpc: '2.0',
      id: 'zai-compile-storyboard',
      result: {
        aspectRatio: '9:16',
        resolution: '1080x1920',
        layout: 'split_screen_60_40',
        totalDurationSec: 22,
        hooks: ['Hook 1', 'Hook 2', 'Hook 3'],
        segments: [
          {
            id: 'hook',
            startSec: 0,
            endSec: 3,
            visualRole: 'hook_avatar',
            narration: 'Hook 1',
            onScreenText: 'Sophia Clip Engine',
          },
          {
            id: 'demo',
            startSec: 3,
            endSec: 17,
            visualRole: 'live_ui_demo',
            narration: 'Live UI walkthrough',
            onScreenText: 'Live UI',
          },
          {
            id: 'cta',
            startSec: 17,
            endSec: 22,
            visualRole: 'cta_overlay',
            narration: 'Try it free today',
            onScreenText: 'Try it free today',
          },
        ],
        evScoreBand: 'HIGH',
      },
    };

    const fetchMock = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      capturedHeaders = (init?.headers ?? {}) as Record<string, string>;
      capturedBody = String(init?.body ?? '');
      expect(init?.redirect).toBe('manual');
      return new Response(JSON.stringify(remotePayload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const adapter = new RemoteZAiMcpAdapter({
      endpoint: PUBLIC_ENDPOINT,
      apiKey,
      signingSecret,
    });
    const pack = await adapter.compileStoryboard(SAMPLE_REQUEST);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(capturedHeaders.Authorization).toBe(`Bearer ${apiKey}`);
    expect(capturedHeaders['X-Zai-Timestamp']).toMatch(/^\d+$/);

    const expectedSig = await computeExpectedHmacHex(
      signingSecret,
      `${capturedHeaders['X-Zai-Timestamp']}.${capturedBody}`,
    );
    expect(capturedHeaders['X-Zai-Signature']).toBe(expectedSig);

    expect(pack.providerMode).toBe('remote_zai_blackbox_mcp');
    expect(pack.hookCount).toBe(3);
    expect(pack.evScoreBand).toBe('HIGH');
    expect(pack.fallbackUsed).toBe(false);
  });

  it('gracefully falls back to BasicLocalStrategy when request exceeds timeout', async () => {
    const fetchMock = vi.fn((_url: RequestInfo | URL, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(init.signal?.reason ?? new DOMException('Timed out', 'TimeoutError'));
        });
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const adapter = new RemoteZAiMcpAdapter({
      endpoint: PUBLIC_ENDPOINT,
      apiKey: generateRuntimeSecret(),
      timeoutMs: 30,
    });

    const pack = await adapter.compileStoryboard(SAMPLE_REQUEST);
    expect(pack.providerMode).toBe('basic_local_oss');
    expect(pack.evScoreBand).toBe('UNSCORED_LOCAL_OSS');
    expect(pack.fallbackUsed).toBe(true);
    expect(pack.fallbackReason).toBeTruthy();
  });

  it('gracefully falls back on HTTP 429 quota exhaustion and HTTP 500 server error', async () => {
    for (const status of [429, 500, 401, 403]) {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => new Response('error', { status })),
      );
      const adapter = new RemoteZAiMcpAdapter({
        endpoint: PUBLIC_ENDPOINT,
        apiKey: generateRuntimeSecret(),
      });
      const pack = await adapter.compileStoryboard(SAMPLE_REQUEST);

      expect(pack.providerMode).toBe('basic_local_oss');
      expect(pack.fallbackUsed).toBe(true);
      expect(pack.fallbackReason).toBe(`http_${status}`);
    }
  });

  it('gracefully falls back on SSRF-blocked endpoint without invoking fetch', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    for (const blockedUrl of [
      'http://127.0.0.1:8787/rpc',
      'https://169.254.169.254/latest/meta-data',
      'https://localhost/rpc',
    ]) {
      const adapter = new RemoteZAiMcpAdapter({
        endpoint: blockedUrl,
        apiKey: generateRuntimeSecret(),
      });
      const pack = await adapter.compileStoryboard(SAMPLE_REQUEST);

      expect(pack.providerMode).toBe('basic_local_oss');
      expect(pack.fallbackUsed).toBe(true);
      expect(pack.fallbackReason).toContain('SSRF_BLOCKED');
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('gracefully falls back on HTTP 302 redirect and malformed JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 302, headers: { Location: 'https://evil.example.com' } })),
    );
    const adapter = new RemoteZAiMcpAdapter({
      endpoint: PUBLIC_ENDPOINT,
      apiKey: generateRuntimeSecret(),
    });
    const redirectPack = await adapter.compileStoryboard(SAMPLE_REQUEST);
    expect(redirectPack.fallbackUsed).toBe(true);
    expect(redirectPack.fallbackReason).toContain('HTTP redirect rejected');

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('not-json{{{', { status: 200 })),
    );
    const malformedPack = await adapter.compileStoryboard(SAMPLE_REQUEST);
    expect(malformedPack.providerMode).toBe('basic_local_oss');
    expect(malformedPack.fallbackUsed).toBe(true);
  });
});
