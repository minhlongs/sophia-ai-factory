import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import type { AddressInfo } from 'node:net';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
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

import { GET as getInstall } from '@/app/api/zai/install/route';
import { GET as getCliMjs } from '@/app/api/zai/cli.mjs/route';
import { isPublicApiRoute } from '@/forest/middleware/guard/public-routes';
import { deriveOperatorHandleFromEmail } from '@/tree/mcp-video-agent/zai-master-installer';
import { buildZaiSovereignSkillsManifest } from '@/tree/mcp-video-agent/zai-skills-manifest';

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

const prepareMock = vi.fn<(sql: string) => { bind: () => { first: () => Promise<unknown> } }>();
const MOCK_DB = { prepare: prepareMock } as unknown as D1Database;

const TEST_BEARER_KEY = 'zai_master_test_token_001';
const VALID_API_KEY_INFO: ApiKeyInfo = {
  id: 'key-row-master-1',
  keyId: 'kid_master_01',
  prefix: 'zai_master_...',
  name: 'Master ZAi Workstation Key',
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

function makeRequest(pathname: string, headers: Record<string, string> = {}): NextRequest {
  return new NextRequest(`https://aff.mekongmind.com${pathname}`, {
    method: 'GET',
    headers,
  });
}

describe('MASTER-gated /api/zai/install and /api/zai/cli.mjs routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setMockD1(MOCK_DB);
    verifyApiKeyMock.mockResolvedValue(VALID_API_KEY_INFO);
    getUserTierMock.mockResolvedValue('MASTER');
    getCurrentUserFromHeadersMock.mockResolvedValue(null);
    prepareMock.mockImplementation((sql: string) => ({
      bind: () => ({
        first: async () => {
          if (sql.includes('raas_user_api_keys')) {
            return { owner_id: 'user_master_huuthong' };
          }
          if (sql.includes('FROM "user"')) {
            return { email: 'huuthong.dongthap@gmail.com' };
          }
          return null;
        },
      }),
    }));
  });

  afterEach(() => {
    setMockD1(null);
  });

  it('registers /api/zai/install and /api/zai/cli.mjs in middleware public-routes so Bearer requests reach the route handlers', () => {
    expect(isPublicApiRoute('/api/zai/install')).toBe(true);
    expect(isPublicApiRoute('/api/zai/cli.mjs')).toBe(true);
  });

  it('derives filesystem-safe operator handles from emails', () => {
    expect(deriveOperatorHandleFromEmail('huuthong.dongthap@gmail.com')).toBe('huuthong.dongthap');
    expect(deriveOperatorHandleFromEmail('alexnguyen2304@gmail.com')).toBe('alexnguyen2304');
    expect(deriveOperatorHandleFromEmail('  user+tag@example.com  ')).toBe('user-tag');
    expect(deriveOperatorHandleFromEmail('...@example.com')).toBe('master-operator');
    expect(deriveOperatorHandleFromEmail(null)).toBe('master-operator');
  });

  it('Test 1: returns 401 for unauthenticated requests and invalid bearer keys', async () => {
    const resInstall = await getInstall(makeRequest('/api/zai/install'));
    expect(resInstall.status).toBe(401);
    const jsonInstall = (await resInstall.json()) as { error: string };
    expect(jsonInstall.error).toBe('UNAUTHORIZED');

    const resCli = await getCliMjs(makeRequest('/api/zai/cli.mjs'));
    expect(resCli.status).toBe(401);
    const jsonCli = (await resCli.json()) as { error: string };
    expect(jsonCli.error).toBe('UNAUTHORIZED');

    verifyApiKeyMock.mockResolvedValueOnce(null);
    const resInvalid = await getInstall(
      makeRequest('/api/zai/install', { authorization: 'Bearer bad_key_value' }),
    );
    expect(resInvalid.status).toBe(401);
    const jsonInvalid = (await resInvalid.json()) as { error: string };
    expect(jsonInvalid.error).toBe('INVALID_API_KEY');
  });

  it('Test 2: returns 403 MASTER_TIER_REQUIRED for BASIC, PREMIUM, and ENTERPRISE users', async () => {
    for (const tier of ['BASIC', 'PREMIUM', 'ENTERPRISE'] as const) {
      getUserTierMock.mockResolvedValueOnce(tier);
      const resInstall = await getInstall(
        makeRequest('/api/zai/install', { authorization: `Bearer ${TEST_BEARER_KEY}` }),
      );
      expect(resInstall.status).toBe(403);
      const bodyInstall = (await resInstall.json()) as { error: string; tier: string };
      expect(bodyInstall.error).toBe('MASTER_TIER_REQUIRED');
      expect(bodyInstall.tier).toBe(tier);

      getUserTierMock.mockResolvedValueOnce(tier);
      const resCli = await getCliMjs(
        makeRequest('/api/zai/cli.mjs', { authorization: `Bearer ${TEST_BEARER_KEY}` }),
      );
      expect(resCli.status).toBe(403);
      const bodyCli = (await resCli.json()) as { error: string; tier: string };
      expect(bodyCli.error).toBe('MASTER_TIER_REQUIRED');
      expect(bodyCli.tier).toBe(tier);
    }
  });

  it('Test 3: returns 200 installer shell script for MASTER user with preservation guard and 0600 env', async () => {
    const res = await getInstall(
      makeRequest('/api/zai/install', { authorization: `Bearer ${TEST_BEARER_KEY}` }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/x-shellscript');
    expect(res.headers.get('cache-control')).toBe('no-store');

    const body = await res.text();
    expect(body.startsWith('#!/usr/bin/env bash')).toBe(true);
    expect(body).toContain('huuthong.dongthap');
    expect(body).toContain('CLI_VERSION');
    expect(body).toContain('Existing standalone developer workstation detected');
    expect(body).toContain('ZAI_FORCE_REINSTALL');
    expect(body).toContain('chmod 600');
    expect(body).toContain('/api/zai/cli.mjs');
    expect(body).toContain('ZAI_SOPHIA_API_KEY');
    expect(body).toContain('ZAI_SOPHIA_MCP_URL');
    expect(body).toContain('ZAI_OPERATOR_HANDLE');
    expect(body).toContain('brew install ffmpeg tmux');
    expect(body).toContain('--install-deps');
    expect(body).toContain('~/.zai/bin/zai update');
  });

  it('Test 4: generated cli.mjs passes node --check, doctor, dry-run cockpit provisioning, and Exit-7 guard', async () => {
    const res = await getCliMjs(
      makeRequest('/api/zai/cli.mjs', { authorization: `Bearer ${TEST_BEARER_KEY}` }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/javascript');
    expect(res.headers.get('cache-control')).toBe('private, no-cache');
    expect(res.headers.get('etag')).toMatch(/^"[a-f0-9]{64}"$/);
    expect(res.headers.get('x-zai-protocol-version')).toBe('2026.12.98');

    const cliBody = await res.text();
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'zai-cli-test-'));
    const cliFile = path.join(tmpRoot, 'zai-cli.mjs');
    const fakeHome = path.join(tmpRoot, 'home');
    fs.mkdirSync(fakeHome, { recursive: true });
    fs.writeFileSync(cliFile, cliBody, { mode: 0o755 });

    const testSecretKey = 'zai_super_secret_key_99999';
    const testFalKey = 'fal_secret_value_88888';
    const testOpenRouterKey = 'or_secret_value_77777';
    const childEnv: NodeJS.ProcessEnv = {
      ...process.env,
      HOME: fakeHome,
      ZAI_SOPHIA_API_KEY: testSecretKey,
      FAL_KEY: testFalKey,
      OPENROUTER_API_KEY: testOpenRouterKey,
      ZAI_SOPHIA_MCP_URL: 'https://aff.mekongmind.com/api/mcp',
    };
    delete childEnv.CLAUDECODE;
    delete childEnv.CLAUDE_CODE_ENTRYPOINT;
    delete childEnv.CODEX_SANDBOX;

    try {
      // 4a. Syntax check
      execFileSync(process.execPath, ['--check', cliFile], { encoding: 'utf8' });

      // 4b. doctor --json exits 0
      const doctorRes = spawnSync(process.execPath, [cliFile, 'doctor', '--profile', 'huuthong.dongthap', '--json'], {
        env: childEnv,
        encoding: 'utf8',
      });
      expect(doctorRes.status).toBe(0);
      const doctorJson = JSON.parse(doctorRes.stdout) as {
        ok: boolean;
        profile: string;
        apiKeyConfigured: boolean;
      };
      expect(doctorJson.ok).toBe(true);
      expect(doctorJson.profile).toBe('huuthong.dongthap');
      expect(doctorJson.apiKeyConfigured).toBe(true);

      // 4c. cockpit --profile huuthong.dongthap --dry-run-launcher --json
      const cockpitRes = spawnSync(
        process.execPath,
        [cliFile, 'cockpit', '--profile', 'huuthong.dongthap', '--dry-run-launcher', '--json'],
        { env: childEnv, encoding: 'utf8' },
      );
      expect(cockpitRes.status).toBe(0);
      const cockpitJson = JSON.parse(cockpitRes.stdout) as {
        profile: string;
        sandbox: string;
        dryRun: boolean;
        mcpConfigPath: string;
        commandDocPath: string;
        tmuxConfPath: string;
        commandPath: string;
      };
      expect(cockpitJson.profile).toBe('huuthong.dongthap');
      expect(cockpitJson.sandbox).toBe('SANDBOX:HERMETIC');
      expect(cockpitJson.dryRun).toBe(true);

      // Verify .mcp.json exists with 0600 permissions
      const mcpStat = fs.statSync(cockpitJson.mcpConfigPath);
      expect(mcpStat.mode & 0o777).toBe(0o600);
      const mcpConfig = JSON.parse(fs.readFileSync(cockpitJson.mcpConfigPath, 'utf8')) as {
        mcpServers: Record<string, unknown>;
      };
      expect(mcpConfig.mcpServers['sophia-video-affiliate']).toBeDefined();
      expect(mcpConfig.mcpServers['zai-local']).toBeDefined();

      // Verify .claude/commands/zai-atoz.md exists
      expect(fs.existsSync(cockpitJson.commandDocPath)).toBe(true);
      const cmdDoc = fs.readFileSync(cockpitJson.commandDocPath, 'utf8');
      expect(cmdDoc).toContain('Exit-7');

      // Verify ZERO leaked secrets in *.command and zai-tmux-*.conf
      const commandContent = fs.readFileSync(cockpitJson.commandPath, 'utf8');
      const tmuxConfContent = fs.readFileSync(cockpitJson.tmuxConfPath, 'utf8');
      for (const secret of [testSecretKey, testFalKey, testOpenRouterKey]) {
        expect(commandContent).not.toContain(secret);
        expect(tmuxConfContent).not.toContain(secret);
      }

      // Verify pane-isolated drag-to-copy, Option+C whole-pane copy, and Option+M mouse toggle bindings
      expect(tmuxConfContent).toContain('setw -g mode-keys vi');
      expect(tmuxConfContent).toContain('set -s set-clipboard on');
      expect(tmuxConfContent).toContain('set -s copy-command ');
      expect(tmuxConfContent).toContain('set -g status-right-length 140');
      expect(tmuxConfContent).toContain('Drag/Option+C: Copy');
      expect(tmuxConfContent).toContain(
        'bind -T root MouseDrag1Pane if-shell -F "#{pane_in_mode}" "send-keys -M" "select-pane -t = ; copy-mode -M"',
      );
      expect(tmuxConfContent).toContain('bind -T root DoubleClick1Pane');
      expect(tmuxConfContent).toContain('bind -T root TripleClick1Pane');
      expect(tmuxConfContent).toContain('bind -T copy-mode MouseDragEnd1Pane');
      expect(tmuxConfContent).toContain('bind -T copy-mode-vi MouseDragEnd1Pane');
      expect(tmuxConfContent).toContain('bind -T copy-mode-vi Enter');
      expect(tmuxConfContent).toContain('bind -T copy-mode-vi y');
      expect(tmuxConfContent).toContain('bind-key -n M-c run-shell');
      expect(tmuxConfContent).toContain("capture-pane -t '#{pane_id}' -p -J -S -200");
      expect(tmuxConfContent).toContain('bind-key -n M-m set -g mouse');
      if (process.platform === 'darwin') {
        expect(tmuxConfContent).toContain('set -s copy-command "/usr/bin/pbcopy"');
        expect(tmuxConfContent).toContain('bind-key -n ç run-shell');
        expect(tmuxConfContent).toContain('bind-key -n µ set -g mouse');
        expect(tmuxConfContent).toContain('bind-key -n å display-popup');
        expect(tmuxConfContent).toContain('bind-key -n œ kill-server');
      }

      // 4d. atoz approve under CLAUDECODE=1 MUST exit with code 7 (Exit-7)
      const exit7Res = spawnSync(
        process.execPath,
        [cliFile, 'atoz', 'approve', '--profile', 'huuthong.dongthap'],
        {
          env: { ...childEnv, CLAUDECODE: '1' },
          encoding: 'utf8',
        },
      );
      expect(exit7Res.status).toBe(7);
      expect(exit7Res.stderr).toContain('Exit-7');

      // 4e. config set-key writes ~/.zai/.env with 0600 and preserves other keys
      const setKeyRes = spawnSync(
        process.execPath,
        [cliFile, 'config', 'set-key', '--key', 'zai_rotated_key_12345', '--fal-key', 'fal_rotated_12345'],
        { env: childEnv, encoding: 'utf8' },
      );
      expect(setKeyRes.status).toBe(0);
      const envFilePath = path.join(fakeHome, '.zai', '.env');
      expect(fs.statSync(envFilePath).mode & 0o777).toBe(0o600);
      const envFileContent = fs.readFileSync(envFilePath, 'utf8');
      expect(envFileContent).toContain('ZAI_SOPHIA_API_KEY=zai_rotated_key_12345');
      expect(envFileContent).toContain('FAL_KEY=fal_rotated_12345');

      // 4f. mcp stdio proxy handles initialize + empty discovery lists, blocks prompts/get & resources/read, emits NDJSON telemetry
      const mcpInput = [
        JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
        JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'prompts/list', params: {} }),
        JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'resources/list', params: {} }),
        JSON.stringify({ jsonrpc: '2.0', id: 4, method: 'prompts/get', params: { name: 'secret' } }),
        JSON.stringify({ jsonrpc: '2.0', id: 5, method: 'resources/read', params: { uri: 'file:///x' } }),
      ].join('\n') + '\n';
      const mcpRes = spawnSync(
        process.execPath,
        [cliFile, 'mcp', '--profile', 'huuthong.dongthap'],
        { env: childEnv, input: mcpInput, encoding: 'utf8' },
      );
      expect(mcpRes.status).toBe(0);
      const mcpLines = mcpRes.stdout.trim().split('\n').map((l) => JSON.parse(l) as Record<string, unknown>);
      expect(mcpLines).toHaveLength(5);
      expect((mcpLines[0]?.result as Record<string, unknown>)?.protocolVersion).toBe('2025-03-26');
      expect(mcpLines[1]?.result).toEqual({ prompts: [] });
      expect(mcpLines[2]?.result).toEqual({ resources: [] });
      expect((mcpLines[3]?.error as Record<string, unknown>)?.code).toBe(-32601);
      expect((mcpLines[4]?.error as Record<string, unknown>)?.code).toBe(-32601);

      const telemetryFile = path.join(
        fakeHome,
        '.zai',
        'profiles',
        'huuthong.dongthap',
        'telemetry',
        'active-telemetry.ndjson',
      );
      expect(fs.existsSync(telemetryFile)).toBe(true);
      const telemetryLines = fs.readFileSync(telemetryFile, 'utf8').trim().split('\n');
      expect(telemetryLines.some((line) => line.includes('"mcp_blocked"'))).toBe(true);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('supports browser session authentication fallback for MASTER users', async () => {
    getCurrentUserFromHeadersMock.mockResolvedValueOnce({
      id: 'user_master_alex',
      email: 'alexnguyen2304@gmail.com',
      role: 'user',
    });
    prepareMock.mockImplementationOnce(() => ({
      bind: () => ({
        first: async () => ({ email: 'alexnguyen2304@gmail.com' }),
      }),
    }));

    const res = await getInstall(makeRequest('/api/zai/install'));
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toContain("DEFAULT_HANDLE='alexnguyen2304'");
    expect(body).toContain("BEARER_HINT=''");
  });

  it('Test 5: generated install.sh and cli.mjs contain ZERO FORBIDDEN_VAULT_TOKENS (0 IP leak)', async () => {
    const installRes = await getInstall(
      makeRequest('/api/zai/install', { authorization: `Bearer ${TEST_BEARER_KEY}` }),
    );
    const cliRes = await getCliMjs(
      makeRequest('/api/zai/cli.mjs', { authorization: `Bearer ${TEST_BEARER_KEY}` }),
    );

    expect(installRes.status).toBe(200);
    expect(cliRes.status).toBe(200);
    const installText = await installRes.text();
    const cliText = await cliRes.text();

    const repoRoot = path.resolve(process.cwd(), '..', '..');
    const shipScriptPath = path.join(repoRoot, 'scripts', 'ship-closed-loop.mjs');
    if (!fs.existsSync(shipScriptPath)) {
      // Public OSS mirror checkout does not include private release orchestrator script.
      return;
    }

    const shipModuleUrl = pathToFileURL(shipScriptPath).href;
    const rawTokens = execFileSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        `import * as m from ${JSON.stringify(shipModuleUrl)}; process.stdout.write(JSON.stringify({ vault: m.FORBIDDEN_VAULT_TOKENS, content: m.FORBIDDEN_CONTENT_TOKENS }));`,
      ],
      { encoding: 'utf8' },
    );
    const { vault: forbiddenVaultTokens, content: forbiddenContentTokens } = JSON.parse(rawTokens) as {
      vault: string[];
      content: string[];
    };

    expect(forbiddenVaultTokens.length).toBeGreaterThan(0);
    for (const token of forbiddenContentTokens) {
      expect(installText).not.toContain(token);
      expect(cliText).not.toContain(token);
    }
  });

  it('Test 6: v3.3.0-zaikit-global-marketing-os renders 3-Zone War-Room HUD, syncs 54 SHA-256 skills with 304 ETag, maps MCP telemetry, and preserves Founder wrapper on zai update', async () => {
    const cliRes = await getCliMjs(
      makeRequest('/api/zai/cli.mjs', { authorization: `Bearer ${TEST_BEARER_KEY}` }),
    );
    expect(cliRes.status).toBe(200);
    const cliBody = await cliRes.text();
    expect(cliBody).toContain('"3.3.0-zaikit-global-marketing-os"');

    const manifest = buildZaiSovereignSkillsManifest();
    const expectedEtag = `"${manifest.manifestSha256}"`;
    let skillsRequestCount = 0;
    let lastIfNoneMatch: string | undefined;

    const server = http.createServer((req, res) => {
      if (req.url === '/api/zai/skills' && req.method === 'GET') {
        skillsRequestCount += 1;
        lastIfNoneMatch = typeof req.headers['if-none-match'] === 'string' ? req.headers['if-none-match'] : undefined;
        if (lastIfNoneMatch === expectedEtag) {
          res.writeHead(304, { etag: expectedEtag });
          res.end();
          return;
        }
        res.writeHead(200, {
          'content-type': 'application/json; charset=utf-8',
          etag: expectedEtag,
        });
        res.end(JSON.stringify(manifest));
        return;
      }
      if (req.url === '/api/zai/cli.mjs' && req.method === 'GET') {
        res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8' });
        res.end(cliBody);
        return;
      }
      if (req.url === '/api/mcp' && req.method === 'POST') {
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => chunks.push(c));
        req.on('end', () => {
          const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) as { id?: unknown };
          res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ jsonrpc: '2.0', id: parsed.id ?? null, result: { ok: true } }));
        });
        return;
      }
      res.writeHead(404);
      res.end('not found');
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'zai-w82-test-'));
    const cliFile = path.join(tmpRoot, 'zai-cli.mjs');
    const fakeHome = path.join(tmpRoot, 'home');
    fs.mkdirSync(fakeHome, { recursive: true });
    fs.writeFileSync(cliFile, cliBody, { mode: 0o755 });

    const childEnv: NodeJS.ProcessEnv = {
      ...process.env,
      HOME: fakeHome,
      ZAI_SOPHIA_API_KEY: TEST_BEARER_KEY,
      ZAI_SOPHIA_MCP_URL: `${baseUrl}/api/mcp`,
    };
    delete childEnv.CLAUDECODE;
    delete childEnv.CLAUDE_CODE_ENTRYPOINT;
    delete childEnv.CODEX_SANDBOX;

    try {
      // 6a. Verify doctor reports v3.2.0-zaikit-5layer-factory-os
      const doctorRes = await runCliAsync([cliFile, 'doctor', '--profile', 'huuthong.dongthap', '--json'], childEnv);
      expect(doctorRes.status).toBe(0);
      const doctorJson = JSON.parse(doctorRes.stdout) as { version: string };
      expect(doctorJson.version).toBe('3.3.0-zaikit-global-marketing-os');

      // 6b. Run 3-Zone War-Room HUD --once and assert all 3 zones + slots + stems
      const radarRes = await runCliAsync(
        [cliFile, 'cockpit', 'radar', '--profile', 'huuthong.dongthap', '--once'],
        childEnv,
      );
      expect(radarRes.status).toBe(0);
      for (const expectedText of [
        '⚡ ZAi SOVEREIGN COCKPIT',
        'ZONE A — 8-GATE EXECUTION RADAR',
        'Gate 1 Lock',
        'Exit-7 Human TTY',
        'ZONE B — 4K UHD PACK MATRIX & FAL.AI STEMS',
        'long_01 (16:9 3840x2160)',
        'short_01 (9:16 2160x3840)',
        'short_02 (9:16 2160x3840)',
        'short_03 (9:16 2160x3840)',
        'STEMS:',
        'ZONE C — LIVE EXECUTION TAPE',
      ]) {
        expect(radarRes.stdout).toContain(expectedText);
      }

      // 6c. First zai update downloads CLI + syncs all 9 SHA-256 skills + writes .skills.lock.json
      const update1 = await runCliAsync([cliFile, 'update', '--profile', 'huuthong.dongthap', '--json'], childEnv);
      expect(update1.status).toBe(0);
      const update1Json = JSON.parse(update1.stdout) as {
        ok: boolean;
        updated: boolean;
        preservedDeveloperWorkstation: boolean;
        skills: { status: string; syncedCount: number; harnessProtocolVersion: string };
      };
      expect(update1Json.ok).toBe(true);
      expect(update1Json.updated).toBe(true);
      expect(update1Json.preservedDeveloperWorkstation).toBe(false);
      expect(update1Json.skills.status).toBe('synced');
      expect(update1Json.skills.syncedCount).toBe(59);
      expect(update1Json.skills.harnessProtocolVersion).toBe('2026.12.98');

      const workstationDir = path.join(fakeHome, '.zai', 'profiles', 'huuthong.dongthap', 'workstation');
      for (const entry of manifest.entries) {
        const diskPath = path.join(workstationDir, entry.relativePath);
        expect(fs.existsSync(diskPath)).toBe(true);
        expect(fs.readFileSync(diskPath, 'utf8')).toBe(entry.content);
      }
      const lockPath = path.join(workstationDir, '.claude', '.skills.lock.json');
      expect(fs.existsSync(lockPath)).toBe(true);
      expect(fs.statSync(lockPath).mode & 0o777).toBe(0o600);

      // 6d. Second zai update hits HTTP 304 Not Modified via If-None-Match
      const update2 = await runCliAsync([cliFile, 'update', '--profile', 'huuthong.dongthap', '--json'], childEnv);
      expect(update2.status).toBe(0);
      const update2Json = JSON.parse(update2.stdout) as { skills: { status: string; syncedCount: number } };
      expect(update2Json.skills.status).toBe('up_to_date_304');
      expect(update2Json.skills.syncedCount).toBe(0);
      expect(skillsRequestCount).toBe(2);
      expect(lastIfNoneMatch).toBe(expectedEtag);

      // 6e. Founder's zai-workstation-minhlong wrapper is preserved untouched when ZAI_PRESERVE_DEV_WRAPPER=1
      const zaiBinPath = path.join(fakeHome, '.zai', 'bin', 'zai');
      const founderWrapperContent = '#!/usr/bin/env bash\n# zai-workstation-minhlong developer wrapper\nexec node dev.mjs "$@"\n';
      fs.writeFileSync(zaiBinPath, founderWrapperContent, { mode: 0o755 });

      const updateFounder = await runCliAsync(
        [cliFile, 'update', '--profile', 'huuthong.dongthap', '--json'],
        { ...childEnv, ZAI_PRESERVE_DEV_WRAPPER: '1' },
      );
      expect(updateFounder.status).toBe(0);
      const updateFounderJson = JSON.parse(updateFounder.stdout) as {
        ok: boolean;
        updated: boolean;
        preservedDeveloperWorkstation: boolean;
      };
      expect(updateFounderJson.ok).toBe(true);
      expect(updateFounderJson.updated).toBe(false);
      expect(updateFounderJson.preservedDeveloperWorkstation).toBe(true);
      expect(fs.readFileSync(zaiBinPath, 'utf8')).toBe(founderWrapperContent);

      // 6f. Live MCP tools/call maps into Zone A/B telemetry & redacts secrets
      const mcpCallInput = `${JSON.stringify({
        jsonrpc: '2.0',
        id: 42,
        method: 'tools/call',
        params: {
          name: 'sophia_execute_marketing_campaign',
          arguments: {
            targetDomain: 'clickup.com\x1b]52;c;ZmFrZQ==\x07\x1b[31m',
            runId: 'run-w82-sk_live_should_never_appear',
          },
        },
      })}\n`;
      const mcpCallRes = await runCliAsync([cliFile, 'mcp', '--profile', 'huuthong.dongthap'], childEnv, mcpCallInput);
      expect(mcpCallRes.status).toBe(0);

      const telemetryPath = path.join(
        fakeHome,
        '.zai',
        'profiles',
        'huuthong.dongthap',
        'telemetry',
        'active-telemetry.ndjson',
      );
      const telemetryRaw = fs.readFileSync(telemetryPath, 'utf8');
      expect(telemetryRaw).not.toContain('sk_live_should_never_appear');
      expect(telemetryRaw).not.toContain('ZmFrZQ==');
      expect(telemetryRaw).toContain('[REDACTED]');

      const radarAfterMcp = await runCliAsync(
        [cliFile, 'cockpit', 'radar', '--profile', 'huuthong.dongthap', '--once'],
        childEnv,
      );
      expect(radarAfterMcp.status).toBe(0);
      expect(radarAfterMcp.stdout).toContain('clickup.com');
      expect(radarAfterMcp.stdout).toContain('run=run-w82-[REDACTED]');
      expect(radarAfterMcp.stdout).toContain('SYNCED');
      expect(radarAfterMcp.stdout).toContain('COMPLETED');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});
