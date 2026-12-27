/**
 * @vitest-environment node
 */
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { spawn, spawnSync } from 'node:child_process';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import type { ApiKeyInfo } from '@/forest/api-keys/d1-store';

const verifyApiKeyMock = vi.fn();
const getUserTierMock = vi.fn();
const getCurrentUserFromHeadersMock = vi.fn();

vi.mock('@/forest/api-keys/d1-store', () => ({
  verifyApiKey: (...args: unknown[]) => verifyApiKeyMock(...args),
}));

vi.mock('@/seed/db/get-user-tier', () => ({
  getUserTier: (...args: unknown[]) => getUserTierMock(...args),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUserFromHeaders: (...args: unknown[]) => getCurrentUserFromHeadersMock(...args),
}));

import { GET as getCliMjs } from '@/app/api/zai/cli.mjs/route';
import { SOPHIA_MCP_TOOL_NAMES } from '@/tree/mcp-video-agent/mcp-protocol-types';
import { buildZeroIpMasterZaiCliScript } from '@/tree/mcp-video-agent/zai-master-installer';
import { ZAI_LOCAL_MCP_TOOL_NAMES } from '@/tree/mcp-video-agent/zai-zero-ip-local-media-muscle';
import {
  buildZaiSovereignSkillsManifest,
  ZAI_HARNESS_PROTOCOL_VERSION,
} from '@/tree/mcp-video-agent/zai-skills-manifest';

const prepareMock = vi.fn<(sql: string) => { bind: () => { first: () => Promise<unknown> } }>();
const MOCK_DB = { prepare: prepareMock } as unknown as D1Database;

const VALID_API_KEY_INFO: ApiKeyInfo = {
  id: 'key-row-parity-1',
  keyId: 'kid_parity_01',
  prefix: 'zai_master_...',
  name: 'Master Parity Key',
  permissions: ['mcp:*'],
  rateLimitPerMin: 2000,
  createdAt: 1_766_000_000,
  expiresAt: null,
  revokedAt: null,
  lastUsedAt: null,
};

function setMockD1(db: D1Database | null): void {
  const g = globalThis as unknown as Record<string, Record<string, unknown> | undefined>;
  if (db) {
    g.__env = { DB: db };
  } else {
    delete g.__env;
  }
}

function runCliAsync(
  args: string[],
  env: NodeJS.ProcessEnv,
  stdinText?: string,
): Promise<{ status: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { env, stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8');
    });
    child.on('error', reject);
    child.on('close', (code) => {
      resolve({ status: code, stdout, stderr });
    });
    if (stdinText !== undefined) {
      child.stdin.write(stdinText);
    }
    child.stdin.end();
  });
}

describe('Wave 88 ZAi Skills vs Zero-IP Runtime Parity & Customer-Machine Smoke', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setMockD1(MOCK_DB);
    verifyApiKeyMock.mockResolvedValue(VALID_API_KEY_INFO);
    getUserTierMock.mockResolvedValue('MASTER');
    getCurrentUserFromHeadersMock.mockResolvedValue(null);
    prepareMock.mockImplementation(() => ({
      bind: () => ({
        first: async () => ({ owner_id: 'user_master_huuthong' }),
      }),
    }));
  });

  afterEach(() => {
    setMockD1(null);
  });

  it('guarantees 0 phantom MCP tools and 100% CLI subcommand parity across all 12 skills manifest entries', () => {
    const manifest = buildZaiSovereignSkillsManifest();
    expect(manifest.harnessProtocolVersion).toBe('2026.12.90');
    expect(manifest.entries).toHaveLength(12);

    const cliScript = buildZeroIpMasterZaiCliScript({
      defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
    });

    const knownTools = new Set<string>([
      ...SOPHIA_MCP_TOOL_NAMES,
      ...ZAI_LOCAL_MCP_TOOL_NAMES,
    ]);
    const knownTopCommands = new Set([
      'doctor',
      'byok',
      'deals',
      'suntzu',
      'config',
      'mcp',
      'atoz',
      'cockpit',
      'update',
    ]);

    const referencedTools = new Set<string>();
    const referencedCommands = new Set<string>();

    for (const entry of manifest.entries) {
      const toolMatches = entry.content.match(/\b(?:sophia|zai_local|zai_harness|zai_hunt|zai_inspect|zai_mkt)_[a-z0-9_]+\b/g) ?? [];
      for (const tool of toolMatches) {
        referencedTools.add(tool);
        expect(knownTools.has(tool)).toBe(true);
      }
      const cmdMatches = entry.content.match(/`(?:~\/\.zai\/bin\/)?zai\s+([a-z][a-z0-9-]*)/g) ?? [];
      for (const raw of cmdMatches) {
        const sub = raw.replace(/^`(?:~\/\.zai\/bin\/)?zai\s+/, '');
        referencedCommands.add(sub);
        expect(knownTopCommands.has(sub)).toBe(true);
        expect(cliScript).toContain(`cmd === "${sub}"`);
      }
    }

    expect(referencedTools.size).toBeGreaterThanOrEqual(8);
    expect(referencedCommands.size).toBeGreaterThanOrEqual(5);
    for (const localTool of ZAI_LOCAL_MCP_TOOL_NAMES) {
      expect(cliScript).toContain(`"${localTool}"`);
    }
  });

  it('executes clean simulated customer MASTER workstation (doctor, byok, Dual-Plane MCP 23 tools, fail-closed visual verdict)', async () => {
    const cliScript = buildZeroIpMasterZaiCliScript({
      defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
    });

    const server = http.createServer((req, res) => {
      if (req.url === '/api/mcp' && req.method === 'POST') {
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => chunks.push(c));
        req.on('end', () => {
          const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
            id?: unknown;
            method?: string;
          };
          if (parsed.method === 'tools/list') {
            res.writeHead(200, { 'content-type': 'application/json' });
            res.end(
              JSON.stringify({
                jsonrpc: '2.0',
                id: parsed.id ?? null,
                result: {
                  tools: SOPHIA_MCP_TOOL_NAMES.map((name) => ({
                    name,
                    description: `Cloud tool ${name}`,
                    inputSchema: { type: 'object' },
                  })),
                },
              }),
            );
            return;
          }
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ jsonrpc: '2.0', id: parsed.id ?? null, result: { ok: true } }));
        });
        return;
      }
      res.writeHead(404);
      res.end('not found');
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as AddressInfo).port;
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'zai-customer-parity-'));
    const cliFile = path.join(tmpRoot, 'cli.mjs');
    const fakeHome = path.join(tmpRoot, 'home');
    fs.mkdirSync(fakeHome, { recursive: true });
    fs.writeFileSync(cliFile, cliScript, { mode: 0o755 });

    const secretApiKey = 'zai_secret_customer_key_never_leak_999';
    const childEnv: NodeJS.ProcessEnv = {
      ...process.env,
      HOME: fakeHome,
      ZAI_SOPHIA_API_KEY: secretApiKey,
      ZAI_SOPHIA_MCP_URL: `http://127.0.0.1:${port}/api/mcp`,
      FAL_KEY: 'fal_secret_customer_never_leak_888',
    };
    delete childEnv.CLAUDECODE;
    delete childEnv.CLAUDE_CODE_ENTRYPOINT;
    delete childEnv.CODEX_SANDBOX;

    try {
      // 1. doctor --json & byok check --json exit 0 with zero leaked secrets
      const doctorRes = await runCliAsync([cliFile, 'doctor', '--json'], childEnv);
      expect(doctorRes.status).toBe(0);
      expect(doctorRes.stdout).not.toContain(secretApiKey);
      expect(doctorRes.stdout).not.toContain('fal_secret_customer_never_leak_888');
      const docJson = JSON.parse(doctorRes.stdout) as { ok: boolean; apiKeyConfigured: boolean };
      expect(docJson.ok).toBe(true);
      expect(docJson.apiKeyConfigured).toBe(true);

      const byokRes = await runCliAsync([cliFile, 'byok', 'check', '--json'], childEnv);
      expect(byokRes.status).toBe(0);
      expect(byokRes.stdout).not.toContain(secretApiKey);
      const byokJson = JSON.parse(byokRes.stdout) as {
        ok: boolean;
        providers: { sophiaApiKey: boolean; falKey: boolean };
      };
      expect(byokJson.ok).toBe(true);
      expect(byokJson.providers.sophiaApiKey).toBe(true);
      expect(byokJson.providers.falKey).toBe(true);

      // 2. Dual-Plane MCP tools/list returns all 18 sophia_* + 5 zai_local_* = 23 tools
      // 3. Calling zai_local_record_visual_verdict with PASS when *-all-scenes-grid.png missing fails closed!
      const mcpInput = [
        JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
        JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }),
        JSON.stringify({
          jsonrpc: '2.0',
          id: 3,
          method: 'tools/call',
          params: {
            name: 'zai_local_record_visual_verdict',
            arguments: {
              runId: 'run-missing-sheets',
              gate: 'post',
              verdict: 'PASS',
              uiProofVisible: true,
              humanHeadFramingIntact: true,
              badgeMatchesVisual: true,
              threeShortsDistinct: true,
              captionSafeZoneClear: true,
            },
          },
        }),
      ].join('\n') + '\n';

      const mcpRes = await runCliAsync([cliFile, 'mcp'], childEnv, mcpInput);
      expect(mcpRes.status).toBe(0);
      const responses = mcpRes.stdout
        .trim()
        .split('\n')
        .map((line) => JSON.parse(line) as Record<string, unknown>);
      expect(responses).toHaveLength(3);

      const toolsList = (responses[1]?.result as { tools: Array<{ name: string }> }).tools;
      expect(toolsList).toHaveLength(24);
      const listedNames = new Set(toolsList.map((t) => t.name));
      for (const name of [...SOPHIA_MCP_TOOL_NAMES, ...ZAI_LOCAL_MCP_TOOL_NAMES]) {
        expect(listedNames.has(name)).toBe(true);
      }

      const verdictResult = responses[2]?.result as {
        isError: boolean;
        content: Array<{ text: string }>;
      };
      expect(verdictResult.isError).toBe(true);
      const verdictPayload = JSON.parse(verdictResult.content[0]?.text ?? '{}') as {
        ok: boolean;
        status: string;
        missingSheets: string[];
      };
      expect(verdictPayload.ok).toBe(false);
      expect(verdictPayload.status).toBe('VISUAL_CONTACT_SHEETS_MISSING');
      expect(verdictPayload.missingSheets).toHaveLength(4);

      // 4. Test `node cli.mjs atoz inspect-video` in isolated customer HOME when ffmpeg is available
      const hasFfmpeg = spawnSync('which', ['ffmpeg'], { encoding: 'utf8' }).status === 0;
      if (hasFfmpeg) {
        const sampleMp4 = path.join(tmpRoot, 'sample-blue.mp4');
        const gen = spawnSync(
          'ffmpeg',
          [
            '-hide_banner',
            '-nostats',
            '-f',
            'lavfi',
            '-i',
            'color=c=#1E40AF:s=640x360:d=1',
            '-f',
            'lavfi',
            '-i',
            'sine=frequency=440:duration=1',
            '-c:v',
            'libx264',
            '-pix_fmt',
            'yuv420p',
            '-c:a',
            'aac',
            '-y',
            sampleMp4,
          ],
          { encoding: 'utf8', timeout: 30_000 },
        );
        expect(gen.status).toBe(0);
        const inspectRes = await runCliAsync(
          [cliFile, 'atoz', 'inspect-video', '--video', sampleMp4, '--mode', 'pops', '--json'],
          childEnv,
        );
        expect(inspectRes.status).toBe(0);
        const inspectJson = JSON.parse(inspectRes.stdout) as {
          ok: boolean;
          mode: string;
          frameZeroBlackSlop: boolean;
        };
        expect(inspectJson.ok).toBe(true);
        expect(inspectJson.mode).toBe('pops');
        expect(inspectJson.frameZeroBlackSlop).toBe(false);
      }
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('GET /api/zai/cli.mjs returns ETag + X-Zai-Protocol-Version: 2026.12.90 and honors If-None-Match -> 304', async () => {
    const req1 = new NextRequest('https://aff.mekongmind.com/api/zai/cli.mjs', {
      method: 'GET',
      headers: { authorization: 'Bearer zai_master_test_token_001' },
    });
    const res1 = await getCliMjs(req1);
    expect(res1.status).toBe(200);
    const etag = res1.headers.get('etag');
    const sha = res1.headers.get('x-zai-cli-sha256');
    expect(etag).toBe(`"${sha}"`);
    expect(sha).toMatch(/^[a-f0-9]{64}$/);
    expect(res1.headers.get('x-zai-protocol-version')).toBe(ZAI_HARNESS_PROTOCOL_VERSION);
    expect(res1.headers.get('vary')).toBe('Authorization, Cookie');

    const req2 = new NextRequest('https://aff.mekongmind.com/api/zai/cli.mjs', {
      method: 'GET',
      headers: {
        authorization: 'Bearer zai_master_test_token_001',
        'if-none-match': etag ?? '',
      },
    });
    const res2 = await getCliMjs(req2);
    expect(res2.status).toBe(304);
    expect(res2.headers.get('etag')).toBe(etag);
    expect(await res2.text()).toBe('');
  });
});
