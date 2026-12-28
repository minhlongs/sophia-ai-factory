/**
 * @vitest-environment node
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { spawn, spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { SOPHIA_MCP_TOOL_NAMES } from '@/tree/mcp-video-agent/mcp-protocol-types';
import { buildZeroIpMasterZaiCliScript } from '@/tree/mcp-video-agent/zai-master-installer';
import { buildZaiSovereignSkillsManifest } from '@/tree/mcp-video-agent/zai-skills-manifest';
import { ZAI_HERMETIC_HOOK_SCRIPTS } from '@/tree/mcp-video-agent/zai-zero-ip-hermetic-hooks-template';
import { ZAI_LOCAL_MCP_TOOL_NAMES } from '@/tree/mcp-video-agent/zai-zero-ip-local-media-muscle';

function runCliAsync(
  args: string[],
  env: NodeJS.ProcessEnv,
  stdinText?: string,
): Promise<{ status: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      env,
      stdio: [stdinText !== undefined ? 'pipe' : 'ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout?.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8');
    });
    child.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8');
    });
    child.on('error', reject);
    child.on('close', (code) => {
      resolve({ status: code, stdout, stderr });
    });
    if (stdinText !== undefined && child.stdin) {
      child.stdin.write(stdinText);
      child.stdin.end();
    }
  });
}

describe('Wave 115 MASTER Full-Armor Zero-Friction (FA-1..FA-4)', () => {
  it('preserves cli.mjs byte ceiling (< 373KB / < 380KB), 27 MCP tools (18+9), and 59 manifest entries', () => {
    const cliScript = buildZeroIpMasterZaiCliScript({
      defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
    });
    const bytes = Buffer.byteLength(cliScript, 'utf8');
    expect(bytes).toBeLessThan(373_000);
    expect(bytes).toBeLessThan(380_000);
    expect(SOPHIA_MCP_TOOL_NAMES).toHaveLength(18);
    expect(ZAI_LOCAL_MCP_TOOL_NAMES).toHaveLength(9);
    expect(buildZaiSovereignSkillsManifest().entries).toHaveLength(59);
  });

  it('FA-1: zai update & zai cockpit self-re-exec into newly downloaded CLI in 1 shot without looping, and respect ZAI_DISABLE_SELF_REEXEC=1', async () => {
    const manifest = buildZaiSovereignSkillsManifest();
    const oldCli = buildZeroIpMasterZaiCliScript({
      defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
      version: '3.2.0-old-w115-test',
    });
    const newCli = buildZeroIpMasterZaiCliScript({
      defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
      version: '3.4.0-new-w115-reexec',
    });
    const newCliSha = crypto.createHash('sha256').update(newCli, 'utf8').digest('hex');
    let cliDownloads = 0;

    const server = http.createServer((req, res) => {
      if (req.url === '/api/zai/cli.mjs' && req.method === 'GET') {
        cliDownloads += 1;
        res.writeHead(200, {
          'content-type': 'text/javascript; charset=utf-8',
          'x-zai-cli-sha256': newCliSha,
        });
        res.end(newCli);
        return;
      }
      if (req.url === '/api/zai/skills' && req.method === 'GET') {
        res.writeHead(200, {
          'content-type': 'application/json',
          etag: `"${manifest.manifestSha256}"`,
        });
        res.end(JSON.stringify(manifest));
        return;
      }
      res.writeHead(404);
      res.end('not found');
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as AddressInfo).port;
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'zai-w115-fa1-'));
    const fakeHome = path.join(tmpRoot, 'home');
    const oldCliFile = path.join(tmpRoot, 'old-cli.mjs');
    fs.mkdirSync(fakeHome, { recursive: true });
    fs.writeFileSync(oldCliFile, oldCli, { mode: 0o755 });

    const baseEnv: NodeJS.ProcessEnv = {
      ...process.env,
      HOME: fakeHome,
      ZAI_OPERATOR_HANDLE: 'alex',
      ZAI_SOPHIA_API_KEY: 'zai_master_w115_fa1_token',
      ZAI_SOPHIA_MCP_URL: `http://127.0.0.1:${port}/api/mcp`,
      ZAI_SKIP_CLAUDE_VERSION_PROBE: '1',
    };

    try {
      // 1. Normal 1-shot zai update downloads once, re-execs new CLI, reports new version & 59 skills
      const updateRes = await runCliAsync(
        [oldCliFile, 'update', '--profile', 'alex', '--json'],
        baseEnv,
      );
      expect(updateRes.status).toBe(0);
      expect(cliDownloads).toBe(1);
      const updateJson = JSON.parse(updateRes.stdout) as {
        ok: boolean;
        updated: boolean;
        reexecuted: boolean;
        version: string;
        cliSha256: string;
        skills: { status: string; syncedCount: number };
      };
      expect(updateJson.ok).toBe(true);
      expect(updateJson.updated).toBe(true);
      expect(updateJson.reexecuted).toBe(true);
      expect(updateJson.version).toBe('3.4.0-new-w115-reexec');
      expect(updateJson.cliSha256).toBe(newCliSha);
      expect(updateJson.skills.status).toBe('synced');
      expect(updateJson.skills.syncedCount).toBe(59);

      // 2. Fallback when ZAI_DISABLE_SELF_REEXEC=1 stays in-process with old version
      const fallbackRes = await runCliAsync(
        [oldCliFile, 'update', '--profile', 'alex', '--json'],
        { ...baseEnv, ZAI_DISABLE_SELF_REEXEC: '1' },
      );
      expect(fallbackRes.status).toBe(0);
      const fallbackJson = JSON.parse(fallbackRes.stdout) as {
        ok: boolean;
        updated: boolean;
        reexecuted: boolean;
        version: string;
      };
      expect(fallbackJson.ok).toBe(true);
      expect(fallbackJson.updated).toBe(true);
      expect(fallbackJson.reexecuted).toBe(false);
      expect(fallbackJson.version).toBe('3.2.0-old-w115-test');

      // 3. zai cockpit hot-update re-execs into newly downloaded CLI in 1 shot
      const fakeHome2 = path.join(tmpRoot, 'home2');
      fs.mkdirSync(fakeHome2, { recursive: true });
      cliDownloads = 0;
      const cockpitRes = await runCliAsync(
        [oldCliFile, 'cockpit', '--profile', 'alex', '--dry-run-launcher', '--force-auto-update', '--json'],
        { ...baseEnv, HOME: fakeHome2 },
      );
      expect(cockpitRes.status).toBe(0);
      expect(cliDownloads).toBe(1);
      const cockpitJson = JSON.parse(cockpitRes.stdout) as {
        reexecuted: boolean;
        skillsSync: { status: string; syncedCount: number };
        warroomGeneration: { cliSha256: string | null; manifestSha256: string | null };
      };
      expect(cockpitJson.reexecuted).toBe(true);
      expect(cockpitJson.skillsSync.status).toBe('synced');
      expect(cockpitJson.skillsSync.syncedCount).toBe(59);
      expect(cockpitJson.warroomGeneration.cliSha256).toBe(newCliSha);
      expect(cockpitJson.warroomGeneration.manifestSha256).toBe(manifest.manifestSha256);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('FA-2: tracks .warroom-generation.json (0600), detects stale generations, and respects .active-render.lock', async () => {
    const cliScript = buildZeroIpMasterZaiCliScript({
      defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
    });
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'zai-w115-fa2-'));
    const fakeHome = path.join(tmpRoot, 'home');
    const cliFile = path.join(tmpRoot, 'cli.mjs');
    fs.mkdirSync(path.join(fakeHome, '.zai', 'bin'), { recursive: true });
    fs.writeFileSync(cliFile, cliScript, { mode: 0o755 });
    fs.writeFileSync(path.join(fakeHome, '.zai', 'bin', 'zai'), cliScript, { mode: 0o755 });

    const env: NodeJS.ProcessEnv = {
      ...process.env,
      HOME: fakeHome,
      ZAI_OPERATOR_HANDLE: 'alex',
      ZAI_SOPHIA_API_KEY: 'zai_master_w115_fa2_token',
      ZAI_SKIP_CLAUDE_VERSION_PROBE: '1',
    };

    try {
      // 1. Initial dry-run creates .warroom-generation.json with mode 0600
      const first = await runCliAsync(
        [cliFile, 'cockpit', '--profile', 'alex', '--dry-run-launcher', '--offline-skills', '--json'],
        env,
      );
      expect(first.status).toBe(0);
      const genPath = path.join(fakeHome, '.zai', 'profiles', 'alex', 'run', '.warroom-generation.json');
      expect(fs.existsSync(genPath)).toBe(true);
      expect(fs.statSync(genPath).mode & 0o777).toBe(0o600);

      // 2. Same generation -> staleTmuxDetected === false
      const second = await runCliAsync(
        [cliFile, 'cockpit', '--profile', 'alex', '--dry-run-launcher', '--offline-skills', '--json'],
        env,
      );
      expect(second.status).toBe(0);
      const secondJson = JSON.parse(second.stdout) as { staleTmuxDetected: boolean; activeRenderLocked: boolean };
      expect(secondJson.staleTmuxDetected).toBe(false);
      expect(secondJson.activeRenderLocked).toBe(false);

      // 3. Stale prior generation -> staleTmuxDetected === true & dry-run does NOT prematurely advance .warroom-generation.json
      fs.writeFileSync(
        genPath,
        JSON.stringify({ cliSha256: 'stale-old-sha', manifestSha256: 'stale-manifest', updatedAt: '2026-01-01T00:00:00.000Z' }),
        { mode: 0o600 },
      );
      const third = await runCliAsync(
        [cliFile, 'cockpit', '--profile', 'alex', '--dry-run-launcher', '--offline-skills', '--json'],
        env,
      );
      expect(third.status).toBe(0);
      const thirdJson = JSON.parse(third.stdout) as { staleTmuxDetected: boolean; activeRenderLocked: boolean };
      expect(thirdJson.staleTmuxDetected).toBe(true);
      expect(thirdJson.activeRenderLocked).toBe(false);
      const stillStaleGen = JSON.parse(fs.readFileSync(genPath, 'utf8')) as { cliSha256: string };
      expect(stillStaleGen.cliSha256).toBe('stale-old-sha');

      // 4. Active render lock preserves old generation and blocks recycle
      const lockPath = path.join(fakeHome, '.zai', 'profiles', 'alex', 'run', '.active-render.lock');
      fs.writeFileSync(lockPath, 'rendering\n', { mode: 0o600 });
      fs.writeFileSync(
        genPath,
        JSON.stringify({ cliSha256: 'locked-old-sha', manifestSha256: null, updatedAt: '2026-01-01T00:00:00.000Z' }),
        { mode: 0o600 },
      );
      const fourth = await runCliAsync(
        [cliFile, 'cockpit', '--profile', 'alex', '--dry-run-launcher', '--offline-skills', '--json'],
        env,
      );
      expect(fourth.status).toBe(0);
      const fourthJson = JSON.parse(fourth.stdout) as {
        staleTmuxDetected: boolean;
        activeRenderLocked: boolean;
        recycledStaleTmux: boolean;
      };
      expect(fourthJson.staleTmuxDetected).toBe(true);
      expect(fourthJson.activeRenderLocked).toBe(true);
      expect(fourthJson.recycledStaleTmux).toBe(false);
      const preservedGen = JSON.parse(fs.readFileSync(genPath, 'utf8')) as { cliSha256: string };
      expect(preservedGen.cliSha256).toBe('locked-old-sha');
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('FA-3: Cloud-Vault BYOK parity across zai byok check, zai doctor, zai_local_preflight_doctor MCP, and SessionStart hook with zero secret leakage', async () => {
    const cliScript = buildZeroIpMasterZaiCliScript({
      defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
    });
    const fakeSecretMask = '****...9999';
    let byokBalanceCalls = 0;

    const server = http.createServer((req, res) => {
      if (req.url === '/api/mcp' && req.method === 'POST') {
        let body = '';
        req.on('data', (chunk: Buffer) => {
          body += chunk.toString('utf8');
        });
        req.on('end', () => {
          const rpc = JSON.parse(body) as { id: number; method: string; params?: { name?: string } };
          if (rpc.method === 'tools/call' && rpc.params?.name === 'sophia_check_byok_balance') {
            byokBalanceCalls += 1;
            const payload = {
              ownerId: 'alex-owner-id',
              checkedAtIso: '2026-12-28T21:00:00.000Z',
              providers: [
                { provider: 'fal-ai', configured: true, maskedKey: fakeSecretMask, valid: true, hasMoney: true, balanceStatus: 'FUNDED' },
                { provider: 'openrouter', configured: true, maskedKey: '****...8888', valid: true, hasMoney: true, balanceStatus: 'FUNDED' },
                { provider: 'elevenlabs', configured: true, maskedKey: '****...7777', valid: true, hasMoney: true, balanceStatus: 'FUNDED' },
                { provider: 'firecrawl', configured: false, maskedKey: null, valid: false, hasMoney: false, balanceStatus: 'NOT_CONFIGURED' },
                { provider: 'scrapecreators', configured: false, maskedKey: null, valid: false, hasMoney: false, balanceStatus: 'NOT_CONFIGURED' },
                { provider: 'monid', configured: false, maskedKey: null, valid: false, hasMoney: false, balanceStatus: 'NOT_CONFIGURED' },
              ],
              summary: { requestedCount: 6, configuredCount: 3, fundedCount: 3, exhaustedCount: 0 },
            };
            res.writeHead(200, { 'content-type': 'application/json' });
            res.end(
              JSON.stringify({
                jsonrpc: '2.0',
                id: rpc.id,
                result: {
                  content: [{ type: 'text', text: JSON.stringify(payload) }],
                  structuredContent: payload,
                },
              }),
            );
            return;
          }
          res.writeHead(404);
          res.end('not found');
        });
        return;
      }
      res.writeHead(404);
      res.end('not found');
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as AddressInfo).port;
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'zai-w115-fa3-'));
    const fakeHome = path.join(tmpRoot, 'home');
    const cliFile = path.join(tmpRoot, 'cli.mjs');
    const zaiDir = path.join(fakeHome, '.zai');
    fs.mkdirSync(zaiDir, { recursive: true });
    fs.writeFileSync(cliFile, cliScript, { mode: 0o755 });
    // Local .env has ONLY Sophia key — zero local FAL_KEY / OPENROUTER_API_KEY
    fs.writeFileSync(
      path.join(zaiDir, '.env'),
      `ZAI_SOPHIA_API_KEY=zai_master_w115_fa3_token\nZAI_SOPHIA_MCP_URL=http://127.0.0.1:${port}/api/mcp\nZAI_OPERATOR_HANDLE=alex\n`,
      { mode: 0o600 },
    );

    const env: NodeJS.ProcessEnv = {
      ...process.env,
      HOME: fakeHome,
      ZAI_SKIP_CLAUDE_VERSION_PROBE: '1',
    };
    delete env.FAL_KEY;
    delete env.OPENROUTER_API_KEY;
    delete env.ELEVENLABS_API_KEY;
    delete env.FIRECRAWL_API_KEY;
    delete env.SCRAPECREATORS_API_KEY;
    delete env.MONID_API_KEY;
    delete env.ZAI_SOPHIA_API_KEY;
    delete env.ZAI_SOPHIA_MCP_URL;
    delete env.ZAI_OPERATOR_HANDLE;

    try {
      // 1. zai byok check --json queries /api/mcp and reports cloud_vault parity
      const byokJsonRes = await runCliAsync([cliFile, 'byok', 'check', '--profile', 'alex', '--json'], env);
      expect(byokJsonRes.status).toBe(0);
      expect(byokBalanceCalls).toBe(1);
      const byokJson = JSON.parse(byokJsonRes.stdout) as {
        ok: boolean;
        providers: { falKey: boolean; openrouterKey: boolean; firecrawlKey: boolean };
        byokSources: { fal: string; openrouter: string; elevenlabs: string; firecrawl: string };
        localEnvKeys: { fal: boolean };
        cloudVaultKeys: { fal: boolean; elevenlabs: boolean };
      };
      expect(byokJson.ok).toBe(true);
      expect(byokJson.providers.falKey).toBe(true);
      expect(byokJson.providers.openrouterKey).toBe(true);
      expect(byokJson.providers.firecrawlKey).toBe(false);
      expect(byokJson.byokSources.fal).toBe('cloud_vault');
      expect(byokJson.byokSources.openrouter).toBe('cloud_vault');
      expect(byokJson.byokSources.elevenlabs).toBe('cloud_vault');
      expect(byokJson.byokSources.firecrawl).toBe('none');
      expect(byokJson.localEnvKeys.fal).toBe(false);
      expect(byokJson.cloudVaultKeys.fal).toBe(true);
      expect(byokJson.cloudVaultKeys.elevenlabs).toBe(true);

      // 2. Human text output prints fal=true(cloud_vault)
      const byokTextRes = await runCliAsync([cliFile, 'byok', 'check', '--profile', 'alex', '--offline'], env);
      expect(byokTextRes.status).toBe(0);
      expect(byokTextRes.stdout).toContain('fal=true(cloud_vault)');

      // 3. Cached cloud-byok-status.json is 0600 and contains ZERO key material
      const cachePath = path.join(zaiDir, 'profiles', 'alex', 'telemetry', 'cloud-byok-status.json');
      expect(fs.existsSync(cachePath)).toBe(true);
      expect(fs.statSync(cachePath).mode & 0o777).toBe(0o600);
      const cacheRaw = fs.readFileSync(cachePath, 'utf8');
      expect(cacheRaw).not.toContain(fakeSecretMask);
      expect(cacheRaw).not.toContain('zai_master_');

      // 4. zai doctor --json --offline reads cached Cloud-Vault receipt
      const docRes = await runCliAsync([cliFile, 'doctor', '--profile', 'alex', '--offline', '--json'], env);
      expect(docRes.status).toBe(0);
      const docJson = JSON.parse(docRes.stdout) as {
        falKeyConfigured: boolean;
        byokSources: { fal: string };
      };
      expect(docJson.falKeyConfigured).toBe(true);
      expect(docJson.byokSources.fal).toBe('cloud_vault');

      // 5. SessionStart hook prints fal=cloud instead of fal=false
      const hookPath = path.join(tmpRoot, 'zai-session-init.cjs');
      fs.writeFileSync(hookPath, ZAI_HERMETIC_HOOK_SCRIPTS['zai-session-init.cjs'], { mode: 0o755 });
      const profileDir = path.join(zaiDir, 'profiles', 'alex');
      fs.writeFileSync(path.join(profileDir, '.env'), 'ZAI_SOPHIA_API_KEY=zai_master_w115_fa3_token\n', { mode: 0o600 });
      const hookRes = spawnSync(process.execPath, [hookPath], {
        input: '{}',
        encoding: 'utf8',
        env: { ...env, ZAI_HOME: profileDir, ZAI_OPERATOR_HANDLE: 'alex' },
      });
      expect(hookRes.status).toBe(0);
      expect(hookRes.stdout).toContain('BYOK(sophia=true,fal=cloud)');
      expect(hookRes.stdout).not.toContain('fal=false');

      // 6. zai_local_preflight_doctor over stdio MCP refreshes cache when missing
      fs.unlinkSync(cachePath);
      const mcpInput =
        JSON.stringify({
          jsonrpc: '2.0',
          id: 42,
          method: 'tools/call',
          params: { name: 'zai_local_preflight_doctor', arguments: {} },
        }) + '\n';
      const mcpRes = await runCliAsync([cliFile, 'mcp', '--profile', 'alex'], env, mcpInput);
      expect(mcpRes.status).toBe(0);
      const rpcLine = mcpRes.stdout.trim().split(/\r?\n/).pop() ?? '{}';
      const rpcParsed = JSON.parse(rpcLine) as { result: { content: Array<{ text: string }> } };
      const mcpDoc = JSON.parse(rpcParsed.result.content[0]?.text ?? '{}') as {
        falKeyConfigured: boolean;
        byokSources: { fal: string };
      };
      expect(mcpDoc.falKeyConfigured).toBe(true);
      expect(mcpDoc.byokSources.fal).toBe('cloud_vault');

      // 7. Symlinked cloud-byok-status.json is rejected on both write and read
      const outsideTarget = path.join(tmpRoot, 'outside-secret.json');
      fs.writeFileSync(outsideTarget, 'UNTOUCHED', { mode: 0o600 });
      fs.unlinkSync(cachePath);
      fs.symlinkSync(outsideTarget, cachePath);
      const symRes = await runCliAsync([cliFile, 'doctor', '--profile', 'alex', '--json'], env);
      expect(symRes.status).toBe(0);
      expect(fs.readFileSync(outsideTarget, 'utf8')).toBe('UNTOUCHED');
      const symDoc = JSON.parse(symRes.stdout) as { falKeyConfigured: boolean };
      expect(symDoc.falKeyConfigured).toBe(false);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('FA-4: detects Claude Code semver >= 2.1.337 and emits remediation hint when outdated', async () => {
    const cliScript = buildZeroIpMasterZaiCliScript({
      defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
    });
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'zai-w115-fa4-'));
    const fakeHome = path.join(tmpRoot, 'home');
    const fakeBin = path.join(tmpRoot, 'bin');
    const cliFile = path.join(tmpRoot, 'cli.mjs');
    const fakeClaude = path.join(fakeBin, 'claude');
    fs.mkdirSync(fakeHome, { recursive: true });
    fs.mkdirSync(fakeBin, { recursive: true });
    fs.writeFileSync(cliFile, cliScript, { mode: 0o755 });

    const baseEnv: NodeJS.ProcessEnv = {
      ...process.env,
      HOME: fakeHome,
      PATH: `${fakeBin}:${process.env.PATH ?? ''}`,
    };
    delete baseEnv.ZAI_SKIP_CLAUDE_VERSION_PROBE;

    try {
      // 1. claude 2.1.337 -> supported, no hint
      fs.writeFileSync(fakeClaude, '#!/bin/sh\necho "2.1.337 (Claude Code)"\n', { mode: 0o755 });
      const okRes = await runCliAsync([cliFile, 'doctor', '--offline', '--json'], baseEnv);
      expect(okRes.status).toBe(0);
      const okDoc = JSON.parse(okRes.stdout) as {
        claudeVersion: string | null;
        dynamicWorkflowsSupported: boolean | null;
        workflowHint: string | null;
      };
      expect(okDoc.claudeVersion).toBe('2.1.337');
      expect(okDoc.dynamicWorkflowsSupported).toBe(true);
      expect(okDoc.workflowHint).toBeNull();

      // 2. claude 2.1.200 -> unsupported + remediation hint
      fs.writeFileSync(fakeClaude, '#!/bin/sh\necho "2.1.200 (Claude Code)"\n', { mode: 0o755 });
      const oldRes = await runCliAsync([cliFile, 'doctor', '--offline', '--json'], baseEnv);
      expect(oldRes.status).toBe(0);
      const oldDoc = JSON.parse(oldRes.stdout) as {
        claudeVersion: string | null;
        dynamicWorkflowsSupported: boolean | null;
        workflowHint: string | null;
      };
      expect(oldDoc.claudeVersion).toBe('2.1.200');
      expect(oldDoc.dynamicWorkflowsSupported).toBe(false);
      expect(oldDoc.workflowHint).toContain('claude update');
      expect(oldDoc.workflowHint).toContain('2.1.337');

      // 3. Non-zero exit from claude --version with stderr semver -> ignored (nulls)
      fs.writeFileSync(fakeClaude, '#!/bin/sh\necho "glibc 2.34.0 error" >&2\nexit 1\n', { mode: 0o755 });
      const errRes = await runCliAsync([cliFile, 'doctor', '--offline', '--json'], baseEnv);
      expect(errRes.status).toBe(0);
      const errDoc = JSON.parse(errRes.stdout) as {
        claudeVersion: string | null;
        dynamicWorkflowsSupported: boolean | null;
        workflowHint: string | null;
      };
      expect(errDoc.claudeVersion).toBeNull();
      expect(errDoc.dynamicWorkflowsSupported).toBeNull();
      expect(errDoc.workflowHint).toBeNull();

      // 4. ZAI_SKIP_CLAUDE_VERSION_PROBE=1 -> nulls
      const skipRes = await runCliAsync(
        [cliFile, 'doctor', '--offline', '--json'],
        { ...baseEnv, ZAI_SKIP_CLAUDE_VERSION_PROBE: '1' },
      );
      expect(skipRes.status).toBe(0);
      const skipDoc = JSON.parse(skipRes.stdout) as {
        claudeVersion: string | null;
        dynamicWorkflowsSupported: boolean | null;
        workflowHint: string | null;
      };
      expect(skipDoc.claudeVersion).toBeNull();
      expect(skipDoc.dynamicWorkflowsSupported).toBeNull();
      expect(skipDoc.workflowHint).toBeNull();
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});
