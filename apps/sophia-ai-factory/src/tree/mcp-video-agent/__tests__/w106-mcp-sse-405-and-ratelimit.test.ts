import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { NextRequest } from 'next/server';

const {
  verifyApiKeyMock,
  getUserTierMock,
  firstMock,
  checkRateLimitMock,
} = vi.hoisted(() => ({
  verifyApiKeyMock: vi.fn(),
  getUserTierMock: vi.fn(),
  firstMock: vi.fn(),
  checkRateLimitMock: vi.fn(),
}));

vi.mock('@/forest/api-keys/d1-store', () => ({
  verifyApiKey: verifyApiKeyMock,
}));

vi.mock('@/seed/db/get-user-tier', () => ({
  getUserTier: getUserTierMock,
}));

vi.mock('@/forest/middleware/rate-limit-wrapper', () => ({
  withRateLimit: (handler: (req: NextRequest) => Promise<Response>) => handler,
}));

vi.mock('@/forest/middleware/tenant-isolation', () => ({
  tenantIsolationMiddleware: vi.fn().mockResolvedValue(null),
}));

vi.mock('@/forest/middleware/agy-tenant-isolation', () => ({
  agyTenantIsolation: vi.fn().mockResolvedValue(null),
  agyTenantIsolationMiddleware: vi.fn().mockResolvedValue(null),
}));

vi.mock('@/seed/security/rate-limiting-middleware', async () => {
  const actual = await vi.importActual<typeof import('@/seed/security/sql-rate-limiter-queries')>(
    '@/seed/security/sql-rate-limiter-queries',
  );
  return {
    checkRateLimit: checkRateLimitMock,
    getClientIdentifier: vi.fn().mockReturnValue('ip:203.0.113.42'),
    RATE_LIMITS: actual.RATE_LIMITS,
  };
});

vi.mock('@/forest/middleware/auth-guard', () => ({
  isPublicApiRoute: vi.fn().mockReturnValue(true),
}));

vi.mock('@/tree/usage-metering', () => ({
  emitUsageEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/tree/signals/track', () => ({
  track: vi.fn(),
}));

import { GET, POST, DELETE } from '@/app/api/mcp/route';
import { handleApiRoute } from '@/middleware/api-handler';
import { track } from '@/tree/signals/track';
import { ApiRateLimitHitSchema } from '@/tree/signals/events/schemas-business';
import { buildZeroIpMasterZaiCliScript } from '../zai-master-installer';

const MOCK_DB = {
  prepare: vi.fn().mockReturnValue({
    bind: vi.fn().mockReturnValue({
      first: firstMock,
    }),
  }),
};

function setMockD1(db: unknown): void {
  const g = globalThis as unknown as Record<string, Record<string, unknown> | undefined>;
  g.__env = db ? { DB: db } : undefined;
}

function makeMcpPost(body: unknown): NextRequest {
  return new NextRequest('https://aff.mekongmind.com/api/mcp', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: 'Bearer raas_w106_test_key',
    },
    body: JSON.stringify(body),
  });
}

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

describe('MCP stateless SSE 405, handshake methods, Bearer rate-limit isolation, and stdio proxy relay', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setMockD1(MOCK_DB);
    verifyApiKeyMock.mockResolvedValue({
      id: 'key_row_1',
      keyId: 'raas_key_1',
      permissions: ['mcp:read', 'mcp:write'],
    });
    getUserTierMock.mockResolvedValue('MASTER');
    firstMock.mockResolvedValue({ owner_id: 'owner_w106' });
  });

  afterEach(() => {
    setMockD1(null);
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir && fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  it('returns 405 Allow: POST for GET /api/mcp with Accept: text/event-stream and DELETE /api/mcp, while keeping GET metadata 200', async () => {
    const sseReq = new NextRequest('https://aff.mekongmind.com/api/mcp', {
      method: 'GET',
      headers: { accept: 'text/event-stream' },
    });
    const sseRes = await GET(sseReq);
    expect(sseRes.status).toBe(405);
    expect(sseRes.headers.get('allow')).toBe('POST');
    expect(sseRes.headers.get('vary')).toBe('Accept');
    expect(sseRes.headers.get('cache-control')).toBe('no-store');
    expect(sseRes.headers.get('mcp-protocol-version')).toBe('2025-03-26');

    const deleteRes = await DELETE();
    expect(deleteRes.status).toBe(405);
    expect(deleteRes.headers.get('allow')).toBe('POST');

    const jsonReq = new NextRequest('https://aff.mekongmind.com/api/mcp', {
      method: 'GET',
      headers: { accept: 'application/json' },
    });
    const jsonRes = await GET(jsonReq);
    expect(jsonRes.status).toBe(200);
    expect(jsonRes.headers.get('vary')).toBe('Accept');
    const jsonBody = (await jsonRes.json()) as { toolsCount: number };
    expect(jsonBody.toolsCount).toBe(18);

    const noArgRes = await GET();
    expect(noArgRes.status).toBe(200);
  });

  it('returns 200 empty results for MCP handshake discovery methods while keeping resources/read as 400 -32601', async () => {
    const cases: Array<{ method: string; expected: Record<string, unknown> }> = [
      { method: 'resources/list', expected: { resources: [] } },
      { method: 'resources/templates/list', expected: { resourceTemplates: [] } },
      { method: 'prompts/list', expected: { prompts: [] } },
      { method: 'logging/setLevel', expected: {} },
      {
        method: 'completion/complete',
        expected: { completion: { values: [], total: 0, hasMore: false } },
      },
    ];

    for (const c of cases) {
      const res = await POST(makeMcpPost({ jsonrpc: '2.0', id: c.method, method: c.method }));
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({
        jsonrpc: '2.0',
        id: c.method,
        result: c.expected,
      });
    }

    const readRes = await POST(
      makeMcpPost({ jsonrpc: '2.0', id: 'r1', method: 'resources/read', params: { uri: 'file:///x' } }),
    );
    expect(readRes.status).toBe(400);
    const readJson = (await readRes.json()) as { error: { code: number } };
    expect(readJson.error.code).toBe(-32601);
  });

  it('skips rate-limit on GET/DELETE /api/mcp and isolates distinct Bearer keys on the same shared IP', async () => {
    const counts = new Map<string, number>();
    checkRateLimitMock.mockImplementation(
      async (identifier: string, config: { maxRequests: number; identifier: string }) => {
        const bucketKey = `${config.identifier}:${identifier}`;
        const next = (counts.get(bucketKey) ?? 0) + 1;
        counts.set(bucketKey, next);
        return {
          success: next <= config.maxRequests,
          remaining: Math.max(0, config.maxRequests - next),
          reset: Date.now() + 60_000,
        };
      },
    );

    const getRes = await handleApiRoute(
      new NextRequest('https://aff.mekongmind.com/api/mcp', {
        method: 'GET',
        headers: { accept: 'text/event-stream', 'cf-connecting-ip': '203.0.113.42' },
      }),
      '/api/mcp',
      Date.now(),
    );
    expect(getRes).toBeNull();
    expect(checkRateLimitMock).not.toHaveBeenCalled();

    const delRes = await handleApiRoute(
      new NextRequest('https://aff.mekongmind.com/api/mcp', {
        method: 'DELETE',
        headers: { 'cf-connecting-ip': '203.0.113.42' },
      }),
      '/api/mcp',
      Date.now(),
    );
    expect(delRes).toBeNull();
    expect(checkRateLimitMock).not.toHaveBeenCalled();

    // Two operators on the same office Wi-Fi IP sending 75 requests each (150 total > 100 IP limit)
    for (let i = 0; i < 75; i++) {
      const resA = await handleApiRoute(
        new NextRequest('https://aff.mekongmind.com/api/mcp', {
          method: 'POST',
          headers: {
            authorization: 'Bearer raas_operator_alex_key_001',
            'cf-connecting-ip': '203.0.113.42',
          },
        }),
        '/api/mcp',
        Date.now(),
      );
      expect(resA).toBeNull();

      const resB = await handleApiRoute(
        new NextRequest('https://aff.mekongmind.com/api/mcp', {
          method: 'POST',
          headers: {
            authorization: 'Bearer raas_operator_huuthong_key_002',
            'cf-connecting-ip': '203.0.113.42',
          },
        }),
        '/api/mcp',
        Date.now(),
      );
      expect(resB).toBeNull();
    }

    const mcpBuckets = Array.from(counts.keys()).filter((k) => k.startsWith('mcp_bearer:mcp_key:'));
    expect(mcpBuckets).toHaveLength(2);
    expect(counts.get(mcpBuckets[0]!)).toBe(75);
    expect(counts.get(mcpBuckets[1]!)).toBe(75);

    // Unauthenticated POST /api/mcp falls back to IP bucket with RATE_LIMITS.api (100/min)
    const unauthRes = await handleApiRoute(
      new NextRequest('https://aff.mekongmind.com/api/mcp', {
        method: 'POST',
        headers: { 'cf-connecting-ip': '203.0.113.42' },
      }),
      '/api/mcp',
      Date.now(),
    );
    expect(unauthRes).toBeNull();
    expect(counts.get('api:ip:203.0.113.42')).toBe(1);

    // 429 on mcp_bearer emits valid ApiRateLimitHitSchema telemetry without leaking raw token
    const secretToken = 'raas_super_secret_bearer_token_do_not_leak';
    checkRateLimitMock
      .mockResolvedValueOnce({ success: true, remaining: 2999, reset: Date.now() + 60_000 })
      .mockResolvedValueOnce({ success: false, remaining: 0, reset: Date.now() + 60_000 });
    const limitedRes = await handleApiRoute(
      new NextRequest('https://aff.mekongmind.com/api/mcp', {
        method: 'POST',
        headers: {
          authorization: `Bearer ${secretToken}`,
          'cf-connecting-ip': '203.0.113.42',
        },
      }),
      '/api/mcp',
      Date.now(),
    );
    expect(limitedRes?.status).toBe(429);
    const trackCall = vi.mocked(track).mock.calls.at(-1);
    expect(trackCall).toBeDefined();
    const payload = trackCall?.[2] as Record<string, unknown>;
    expect(ApiRateLimitHitSchema.safeParse(payload).success).toBe(true);
    expect(JSON.stringify(payload)).not.toContain(secretToken);
  });

  it('handles resources/list, local opc commander alias, unknown zai_* guard without upstream fetch, and relays upstream -32602 as isError tool result in cli.mjs', async () => {
    const tmpHome = makeTempDir('zai-w106-mcp-');
    const cliPath = path.join(tmpHome, 'cli.mjs');
    const upstreamRequests: Array<{ method?: string; toolName?: string }> = [];

    const server = http.createServer((req, res) => {
      let raw = '';
      req.on('data', (chunk) => {
        raw += String(chunk);
      });
      req.on('end', () => {
        const parsed = JSON.parse(raw) as {
          id?: unknown;
          method?: string;
          params?: { name?: string };
        };
        upstreamRequests.push({ method: parsed.method, toolName: parsed.params?.name });
        if (parsed.params?.name === 'sophia_zai_hunt_deals') {
          res.writeHead(429, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ error: 'Too many requests', retryAfter: 30 }));
          return;
        }
        res.writeHead(400, { 'content-type': 'application/json' });
        res.end(
          JSON.stringify({
            jsonrpc: '2.0',
            id: parsed.id ?? null,
            error: {
              code: -32602,
              message: 'Invalid parameters: productName is required',
              data: { field: 'productName' },
            },
          }),
        );
      });
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const mcpUrl = `http://127.0.0.1:${port}/api/mcp`;

    try {
      const cliSource = buildZeroIpMasterZaiCliScript({
        defaultMcpUrl: mcpUrl,
      });
      fs.writeFileSync(cliPath, cliSource, 'utf8');

      const stdinLines = [
        JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'resources/list' }),
        JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'resources/templates/list' }),
        JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'prompts/list' }),
        JSON.stringify({ jsonrpc: '2.0', id: 4, method: 'logging/setLevel', params: { level: 'info' } }),
        JSON.stringify({
          jsonrpc: '2.0',
          id: 5,
          method: 'tools/call',
          params: { name: 'zai_local_opc_commander', arguments: { action: 'brief' } },
        }),
        JSON.stringify({
          jsonrpc: '2.0',
          id: 6,
          method: 'tools/call',
          params: { name: 'zai_nonexistent_local_alias', arguments: {} },
        }),
        JSON.stringify({
          jsonrpc: '2.0',
          id: 7,
          method: 'tools/call',
          params: { name: 'sophia_plan_1long_3short_funnel', arguments: {} },
        }),
        JSON.stringify({
          jsonrpc: '2.0',
          id: 8,
          method: 'tools/call',
          params: { name: 'sophia_zai_hunt_deals', arguments: {} },
        }),
      ].join('\n') + '\n';

      const run = await new Promise<{ status: number | null; stdout: string; stderr: string }>((resolve, reject) => {
        const child = spawn(process.execPath, [cliPath, 'mcp'], {
          env: {
            ...process.env,
            HOME: tmpHome,
            ZAI_SOPHIA_API_KEY: 'raas_w106_test_key',
            ZAI_SOPHIA_MCP_URL: mcpUrl,
          },
          stdio: ['pipe', 'pipe', 'pipe'],
        });
        let stdout = '';
        let stderr = '';
        child.stdout.on('data', (d) => { stdout += String(d); });
        child.stderr.on('data', (d) => { stderr += String(d); });
        child.on('error', reject);
        child.on('close', (code) => resolve({ status: code, stdout, stderr }));
        child.stdin.end(stdinLines);
      });

      expect(run.status).toBe(0);
      const responses = run.stdout
        .trim()
        .split('\n')
        .map((line) => JSON.parse(line) as { id: number; result?: Record<string, unknown>; error?: unknown });
      const byId = new Map(responses.map((r) => [r.id, r]));

      expect(byId.get(1)?.result).toEqual({ resources: [] });
      expect(byId.get(2)?.result).toEqual({ resourceTemplates: [] });
      expect(byId.get(3)?.result).toEqual({ prompts: [] });
      expect(byId.get(4)?.result).toEqual({});

      // id 5: zai_local_opc_commander ran locally with 0 upstream calls
      const opcResult = byId.get(5)?.result as { content: Array<{ text: string }>; isError: boolean };
      expect(opcResult.isError).toBe(false);
      expect(JSON.parse(opcResult.content[0]!.text).ok).toBe(true);

      // id 6: unknown zai_* blocked locally with 0 upstream calls
      const unknownZai = byId.get(6)?.result as { content: Array<{ text: string }>; isError: boolean };
      expect(unknownZai.isError).toBe(true);
      const unknownPayload = JSON.parse(unknownZai.content[0]!.text) as {
        code: string;
        availableLocalTools: string[];
      };
      expect(unknownPayload.code).toBe('LOCAL_TOOL_NOT_IN_ZERO_IP_PROFILE');
      expect(unknownPayload.availableLocalTools.length).toBeGreaterThanOrEqual(9);

      // id 7: upstream -32602 converted into structured isError: true MCP tool result
      const upstreamErr = byId.get(7)?.result as { content: Array<{ text: string }>; isError: boolean };
      expect(upstreamErr.isError).toBe(true);
      const upstreamPayload = JSON.parse(upstreamErr.content[0]!.text) as {
        code: string;
        httpStatus: number;
        rpcCode: number;
        message: string;
        details?: Record<string, unknown>;
      };
      expect(upstreamPayload.code).toBe('UPSTREAM_MCP_TOOL_ERROR');
      expect(upstreamPayload.httpStatus).toBe(400);
      expect(upstreamPayload.rpcCode).toBe(-32602);
      expect(upstreamPayload.message).toContain('productName is required');
      expect(upstreamPayload.details).toEqual({ field: 'productName' });

      // id 8: upstream HTTP 429 string-valued error preserves message + retryAfter
      const rateLimitErr = byId.get(8)?.result as { content: Array<{ text: string }>; isError: boolean };
      expect(rateLimitErr.isError).toBe(true);
      const rateLimitPayload = JSON.parse(rateLimitErr.content[0]!.text) as {
        code: string;
        httpStatus: number;
        message: string;
        retryAfter?: number;
      };
      expect(rateLimitPayload.code).toBe('UPSTREAM_MCP_TOOL_ERROR');
      expect(rateLimitPayload.httpStatus).toBe(429);
      expect(rateLimitPayload.message).toBe('Too many requests');
      expect(rateLimitPayload.retryAfter).toBe(30);

      // Only id 7 and id 8 should have touched upstream HTTP
      expect(upstreamRequests).toEqual([
        { method: 'tools/call', toolName: 'sophia_plan_1long_3short_funnel' },
        { method: 'tools/call', toolName: 'sophia_zai_hunt_deals' },
      ]);
    } finally {
      server.close();
    }
  });
});
