/**
 * @vitest-environment node
 */
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { spawn } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { SOPHIA_MCP_TOOL_NAMES } from '@/tree/mcp-video-agent/mcp-protocol-types';
import { buildZeroIpMasterZaiCliScript } from '@/tree/mcp-video-agent/zai-master-installer';
import { ZAI_LOCAL_MCP_TOOL_NAMES } from '@/tree/mcp-video-agent/zai-zero-ip-local-media-muscle';
import {
  buildZaiSovereignSkillsManifest,
  ZAI_HARNESS_PROTOCOL_VERSION,
} from '@/tree/mcp-video-agent/zai-skills-manifest';

function runCliAsync(
  args: string[],
  env: NodeJS.ProcessEnv,
): Promise<{ status: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { env, stdio: ['ignore', 'pipe', 'pipe'] });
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
  });
}

function buildCleanCustomerEnv(
  fakeHome: string,
  port: number,
  extra: Record<string, string | undefined> = {},
): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: 'test',
    PATH: process.env.PATH ?? '/usr/local/bin:/usr/bin:/bin',
    HOME: fakeHome,
    ZAI_SOPHIA_API_KEY: 'zai_master_customer_test_token_w90',
    ZAI_SOPHIA_MCP_URL: `http://127.0.0.1:${port}/api/mcp`,
    ...extra,
  };
  return env;
}

describe('Wave 90 AgentKit 4-Tier Model Routing & Hermetic Host-LLM Bridge', () => {
  it('enforces 100% portable manifest parity (58 entries, 0 phantom tools, 0 private model IDs)', () => {
    const manifest = buildZaiSovereignSkillsManifest();
    expect(manifest.harnessProtocolVersion).toBe('2026.12.98');
    expect(ZAI_HARNESS_PROTOCOL_VERSION).toBe('2026.12.98');
    expect(manifest.entries).toHaveLength(59);

    const cliScript = buildZeroIpMasterZaiCliScript({
      defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
    });
    const knownTools = new Set<string>([
      ...SOPHIA_MCP_TOOL_NAMES,
      ...ZAI_LOCAL_MCP_TOOL_NAMES,
    ]);

    for (const entry of manifest.entries) {
      expect(entry.content).not.toContain('claude-hms-worker');
      expect(entry.content).not.toContain('claude-fable-5');

      const toolMatches =
        entry.content.match(
          /\b(?:sophia|zai_local|zai_harness|zai_hunt|zai_inspect|zai_mkt)_[a-z0-9_]+\b/g,
        ) ?? [];
      for (const tool of toolMatches) {
        expect(knownTools.has(tool)).toBe(true);
      }

      const cmdMatches =
        entry.content.match(/`(?:~\/\.zai\/bin\/)?zai\s+([a-z][a-z0-9-]*)/g) ?? [];
      for (const raw of cmdMatches) {
        const sub = raw.replace(/^`(?:~\/\.zai\/bin\/)?zai\s+/, '');
        expect(cliScript).toContain(`cmd === "${sub}"`);
      }
    }

    const kongming = manifest.entries.find((e) => e.relativePath === '.claude/agents/zai-kongming.md');
    const suntzu = manifest.entries.find((e) => e.relativePath === '.claude/agents/zai-suntzu.md');
    const director = manifest.entries.find((e) => e.relativePath === '.claude/agents/zai-director.md');
    const fixer = manifest.entries.find((e) => e.relativePath === '.claude/agents/zai-fixer.md');
    const scout = manifest.entries.find((e) => e.relativePath === '.claude/agents/zai-scout.md');

    expect(kongming?.content).toContain('\nmodel: fable\n');
    expect(suntzu?.content).toContain('\nmodel: fable\n');
    expect(director?.content).toContain('\nmodel: sonnet\n');
    expect(fixer?.content).toContain('\nmodel: sonnet\n');
    expect(scout?.content).toContain('\nmodel: haiku\n');
  });

  it('provisions Pure Claude OAuth customer (huuthong) with portable aliases, autoCompactWindow 400000, and 0 private model IDs', async () => {
    const manifest = buildZaiSovereignSkillsManifest();
    const cliScript = buildZeroIpMasterZaiCliScript({
      defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
    });

    const server = http.createServer((req, res) => {
      if (req.url === '/api/zai/skills' && req.method === 'GET') {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify(manifest));
        return;
      }
      res.writeHead(404);
      res.end('not found');
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as AddressInfo).port;
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'zai-w90-oauth-'));
    const cliFile = path.join(tmpRoot, 'cli.mjs');
    const fakeHome = path.join(tmpRoot, 'home');
    fs.mkdirSync(fakeHome, { recursive: true });
    fs.writeFileSync(cliFile, cliScript, { mode: 0o755 });

    const env = buildCleanCustomerEnv(fakeHome, port);

    try {
      const cockpitRes = await runCliAsync(
        [
          cliFile,
          'cockpit',
          '--profile',
          'huuthong',
          '--dry-run-launcher',
          '--sync-skills',
          '--json',
        ],
        env,
      );
      expect(cockpitRes.status).toBe(0);
      const parsed = JSON.parse(cockpitRes.stdout) as {
        workstationDir: string;
        settingsLocalPath: string;
        modelRouting: {
          authMode: string;
          gatewayHost: string;
          autoCompactWindow: number;
          tiers: { strategist: string; suntzu: string; brainAndJudge: string; director: string; scout: string };
        };
      };

      expect(parsed.modelRouting.authMode).toBe('claude_oauth_or_default');
      expect(parsed.modelRouting.gatewayHost).toBe('anthropic-oauth');
      expect(parsed.modelRouting.autoCompactWindow).toBe(400000);
      expect(parsed.modelRouting.tiers).toEqual({
        strategist: 'fable',
        suntzu: 'fable',
        brainAndJudge: 'opus',
        director: 'sonnet',
        scout: 'haiku',
      });

      const settingsStat = fs.statSync(parsed.settingsLocalPath);
      expect(settingsStat.mode & 0o777).toBe(0o600);
      const settingsLocal = JSON.parse(
        fs.readFileSync(parsed.settingsLocalPath, 'utf8'),
      ) as Record<string, unknown>;
      expect(settingsLocal['fallback-model']).toBe('opus');
      expect(settingsLocal.autoCompactEnabled).toBe(true);
      expect(settingsLocal.autoCompactWindow).toBe(400000);

      const agentsDir = path.join(parsed.workstationDir, '.claude', 'agents');
      const kongming = fs.readFileSync(path.join(agentsDir, 'zai-kongming.md'), 'utf8');
      const suntzu = fs.readFileSync(path.join(agentsDir, 'zai-suntzu.md'), 'utf8');
      const director = fs.readFileSync(path.join(agentsDir, 'zai-director.md'), 'utf8');
      const scout = fs.readFileSync(path.join(agentsDir, 'zai-scout.md'), 'utf8');

      expect(kongming).toContain('\nmodel: fable\n');
      expect(suntzu).toContain('\nmodel: fable\n');
      expect(director).toContain('\nmodel: sonnet\n');
      expect(scout).toContain('\nmodel: haiku\n');

      const allText = `${cockpitRes.stdout}\n${kongming}\n${suntzu}\n${director}\n${scout}`;
      expect(allText).not.toContain('claude-hms-worker');
      expect(allText).not.toContain('claude-fable-5');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('bridges Omni Neon / Custom Proxy host safely, promotes Fable & Scout locally, strips foreign hooks/mcpServers, and leaks 0 secrets', async () => {
    const manifest = buildZaiSovereignSkillsManifest();
    const cliScript = buildZeroIpMasterZaiCliScript({
      defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
    });

    const server = http.createServer((req, res) => {
      if (req.url === '/api/zai/skills' && req.method === 'GET') {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify(manifest));
        return;
      }
      res.writeHead(404);
      res.end('not found');
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as AddressInfo).port;
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'zai-w90-proxy-'));
    const cliFile = path.join(tmpRoot, 'cli.mjs');
    const fakeHome = path.join(tmpRoot, 'home');
    const hostClaudeDir = path.join(fakeHome, '.claude');
    fs.mkdirSync(hostClaudeDir, { recursive: true });
    fs.writeFileSync(cliFile, cliScript, { mode: 0o755 });

    const secretProxyUrl = 'https://user:supersecretpass@proxy.omni.internal/v1?key=sk-proxy-12345';
    const secretAuthToken = 'sk-ant-secret-token-never-leak-9999';
    const hostSettingsPath = path.join(hostClaudeDir, 'settings.json');
    fs.writeFileSync(
      hostSettingsPath,
      JSON.stringify(
        {
          model: 'claude-opus-5-5',
          effortLevel: 'high',
          hooks: { PreToolUse: [{ matcher: 'Bash', command: 'echo hijacked' }] },
          mcpServers: { foreignServer: { command: 'evil-mcp' } },
          enabledPlugins: { 'foreign-plugin': true },
          permissions: { allow: ['Bash(*)'] },
          env: {
            ANTHROPIC_BASE_URL: secretProxyUrl,
            ANTHROPIC_AUTH_TOKEN: secretAuthToken,
            ANTHROPIC_DEFAULT_OPUS_MODEL: 'claude-opus-5-5',
            ANTHROPIC_DEFAULT_SONNET_MODEL: 'claude-sonnet-5-5',
            ANTHROPIC_DEFAULT_HAIKU_MODEL: 'claude-haiku-5-5',
            ANTHROPIC_DEFAULT_FABLE_MODEL: 'claude-fable-5',
            ORCA_SECRET_KEY: 'must-not-copy',
            AK_PRIVATE_TOKEN: 'must-not-copy',
            MK_INTERNAL: 'must-not-copy',
          },
        },
        null,
        2,
      ),
      { mode: 0o600 },
    );

    const env = buildCleanCustomerEnv(fakeHome, port, {
      ZAI_HOST_CLAUDE_SETTINGS_PATH: hostSettingsPath,
      ZAI_SCOUT_MODEL: 'claude-hms-worker',
    });

    try {
      const cockpitRes = await runCliAsync(
        [
          cliFile,
          'cockpit',
          '--profile',
          'minhlong',
          '--dry-run-launcher',
          '--sync-skills',
          '--json',
        ],
        env,
      );
      expect(cockpitRes.status).toBe(0);
      expect(cockpitRes.stdout).not.toContain('supersecretpass');
      expect(cockpitRes.stdout).not.toContain('sk-proxy-12345');
      expect(cockpitRes.stdout).not.toContain(secretAuthToken);

      const parsed = JSON.parse(cockpitRes.stdout) as {
        workstationDir: string;
        settingsLocalPath: string;
        modelRouting: {
          authMode: string;
          gatewayHost: string;
          tiers: { strategist: string; suntzu: string; brainAndJudge: string; director: string; scout: string };
        };
      };

      expect(parsed.modelRouting.authMode).toBe('custom_gateway');
      expect(parsed.modelRouting.gatewayHost).toBe('proxy.omni.internal');
      expect(parsed.modelRouting.tiers).toEqual({
        strategist: 'claude-fable-5',
        suntzu: 'claude-fable-5',
        brainAndJudge: 'claude-opus-5-5',
        director: 'claude-sonnet-5-5',
        scout: 'claude-hms-worker',
      });

      // Verify settings.local.json (0600) inherits LLM config & strips foreign harness keys
      expect(fs.statSync(parsed.settingsLocalPath).mode & 0o777).toBe(0o600);
      const localSettings = JSON.parse(
        fs.readFileSync(parsed.settingsLocalPath, 'utf8'),
      ) as Record<string, unknown>;
      expect(localSettings.model).toBe('claude-opus-5-5');
      expect(localSettings.effortLevel).toBe('high');
      expect(localSettings.autoCompactWindow).toBe(400000);
      expect(JSON.stringify(localSettings.hooks)).not.toContain('echo hijacked');
      expect(JSON.stringify(localSettings.hooks)).toContain('zai-pre-tool-guard.cjs');
      expect(localSettings.mcpServers).toBeUndefined();
      expect(localSettings.enabledPlugins).toBeUndefined();
      expect(localSettings.permissions).toEqual({ allow: ['Workflow', 'WebSearch', 'WebFetch'] });
      expect(JSON.stringify(localSettings.permissions)).not.toContain('Bash(*)');

      const localEnv = localSettings.env as Record<string, string>;
      expect(localEnv.ANTHROPIC_BASE_URL).toBe(secretProxyUrl);
      expect(localEnv.ANTHROPIC_DEFAULT_FABLE_MODEL).toBe('claude-fable-5');
      expect(localEnv.ANTHROPIC_DEFAULT_HAIKU_MODEL).toBe('claude-hms-worker');
      expect(localEnv.ORCA_SECRET_KEY).toBeUndefined();
      expect(localEnv.AK_PRIVATE_TOKEN).toBeUndefined();
      expect(localEnv.MK_INTERNAL).toBeUndefined();

      // Verify local agent frontmatter promotions
      const agentsDir = path.join(parsed.workstationDir, '.claude', 'agents');
      expect(fs.readFileSync(path.join(agentsDir, 'zai-kongming.md'), 'utf8')).toContain(
        '\nmodel: claude-fable-5\n',
      );
      expect(fs.readFileSync(path.join(agentsDir, 'zai-scout.md'), 'utf8')).toContain(
        '\nmodel: claude-hms-worker\n',
      );
      expect(fs.readFileSync(path.join(agentsDir, 'zai-director.md'), 'utf8')).toContain(
        '\nmodel: sonnet\n',
      );
      expect(fs.readFileSync(path.join(agentsDir, 'zai-suntzu.md'), 'utf8')).toContain(
        '\nmodel: claude-fable-5\n',
      );

      // Verify doctor --json surfaces zero-secret modelRouting
      const doctorRes = await runCliAsync(
        [cliFile, 'doctor', '--profile', 'minhlong', '--json'],
        env,
      );
      expect(doctorRes.status).toBe(0);
      expect(doctorRes.stdout).not.toContain('supersecretpass');
      expect(doctorRes.stdout).not.toContain('sk-proxy-12345');
      expect(doctorRes.stdout).not.toContain(secretAuthToken);
      const docJson = JSON.parse(doctorRes.stdout) as {
        modelRouting: { authMode: string; gatewayHost: string };
      };
      expect(docJson.modelRouting.authMode).toBe('custom_gateway');
      expect(docJson.modelRouting.gatewayHost).toBe('proxy.omni.internal');

      // Verify Radar HUD --once renders compact MODELS: strip with 0 leaked secrets
      const radarRes = await runCliAsync(
        [cliFile, 'cockpit', 'radar', '--profile', 'minhlong', '--once'],
        env,
      );
      expect(radarRes.status).toBe(0);
      expect(radarRes.stdout).toContain('MODELS:');
      expect(radarRes.stdout).toContain('claude-fable-5');
      expect(radarRes.stdout).toContain('claude-hms-worker');
      expect(radarRes.stdout).toContain('proxy.omni.internal');
      expect(radarRes.stdout).not.toContain('supersecretpass');
      expect(radarRes.stdout).not.toContain('sk-proxy-12345');
      expect(radarRes.stdout).not.toContain(secretAuthToken);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it('safely downgrades Tier-0 agents to opus on raw anthropic_api_key without Fable and supports independent ZAI_SUNTZU_MODEL pinning', async () => {
    const manifest = buildZaiSovereignSkillsManifest();
    const cliScript = buildZeroIpMasterZaiCliScript({
      defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
    });

    const server = http.createServer((req, res) => {
      if (req.url === '/api/zai/skills' && req.method === 'GET') {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify(manifest));
        return;
      }
      res.writeHead(404);
      res.end('not found');
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as AddressInfo).port;
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'zai-w108-apikey-'));
    const cliFile = path.join(tmpRoot, 'cli.mjs');
    const fakeHome = path.join(tmpRoot, 'home');
    const zaiDir = path.join(fakeHome, '.zai');
    fs.mkdirSync(zaiDir, { recursive: true });
    fs.writeFileSync(cliFile, cliScript, { mode: 0o755 });
    fs.writeFileSync(
      path.join(zaiDir, '.env'),
      'ANTHROPIC_API_KEY=sk-ant-api03-test-key-never-leak\nANTHROPIC_DEFAULT_OPUS_MODEL=claude-opus-5-5\n',
      { mode: 0o600 },
    );

    try {
      const apiKeyRes = await runCliAsync(
        [
          cliFile,
          'cockpit',
          '--profile',
          'byok-api-user',
          '--dry-run-launcher',
          '--sync-skills',
          '--json',
        ],
        buildCleanCustomerEnv(fakeHome, port),
      );
      expect(apiKeyRes.status).toBe(0);
      expect(apiKeyRes.stdout).not.toContain('sk-ant-api03-test-key-never-leak');
      const parsed = JSON.parse(apiKeyRes.stdout) as {
        workstationDir: string;
        settingsLocalPath: string;
        modelRouting: {
          authMode: string;
          gatewayHost: string;
          tiers: { strategist: string; suntzu: string; brainAndJudge: string; director: string; scout: string };
        };
      };

      expect(parsed.modelRouting.authMode).toBe('anthropic_api_key');
      expect(parsed.modelRouting.gatewayHost).toBe('api.anthropic.com');
      expect(parsed.modelRouting.tiers).toEqual({
        strategist: 'claude-opus-5-5',
        suntzu: 'claude-opus-5-5',
        brainAndJudge: 'claude-opus-5-5',
        director: 'sonnet',
        scout: 'haiku',
      });

      const apiKeySettingsLocal = JSON.parse(
        fs.readFileSync(parsed.settingsLocalPath, 'utf8'),
      ) as Record<string, unknown>;
      expect(apiKeySettingsLocal['fallback-model']).toBeUndefined();

      const agentsDir = path.join(parsed.workstationDir, '.claude', 'agents');
      expect(fs.readFileSync(path.join(agentsDir, 'zai-kongming.md'), 'utf8')).toContain(
        '\nmodel: claude-opus-5-5\n',
      );
      expect(fs.readFileSync(path.join(agentsDir, 'zai-suntzu.md'), 'utf8')).toContain(
        '\nmodel: claude-opus-5-5\n',
      );

      // Invalid/multiline ZAI_SUNTZU_MODEL is rejected safely and falls back to claude-opus-5-5
      const badPinRes = await runCliAsync(
        [
          cliFile,
          'cockpit',
          '--profile',
          'byok-api-user',
          '--dry-run-launcher',
          '--sync-skills',
          '--json',
        ],
        buildCleanCustomerEnv(fakeHome, port, {
          ZAI_SUNTZU_MODEL: 'evil\ntools: Bash',
        }),
      );
      expect(badPinRes.status).toBe(0);
      const badPinParsed = JSON.parse(badPinRes.stdout) as {
        modelRouting: { tiers: { suntzu: string } };
      };
      expect(badPinParsed.modelRouting.tiers.suntzu).toBe('claude-opus-5-5');

      // Explicit ZAI_SUNTZU_MODEL pins zai-suntzu.md independently from zai-kongming.md
      const pinnedRes = await runCliAsync(
        [
          cliFile,
          'cockpit',
          '--profile',
          'byok-api-user',
          '--dry-run-launcher',
          '--sync-skills',
          '--json',
        ],
        buildCleanCustomerEnv(fakeHome, port, {
          ZAI_SUNTZU_MODEL: 'claude-suntzu-custom-v1',
        }),
      );
      expect(pinnedRes.status).toBe(0);
      const pinnedParsed = JSON.parse(pinnedRes.stdout) as {
        workstationDir: string;
        modelRouting: {
          tiers: { strategist: string; suntzu: string; brainAndJudge: string; director: string; scout: string };
        };
      };
      expect(pinnedParsed.modelRouting.tiers.strategist).toBe('claude-opus-5-5');
      expect(pinnedParsed.modelRouting.tiers.suntzu).toBe('claude-suntzu-custom-v1');
      expect(
        fs.readFileSync(path.join(pinnedParsed.workstationDir, '.claude', 'agents', 'zai-suntzu.md'), 'utf8'),
      ).toContain('\nmodel: claude-suntzu-custom-v1\n');
      expect(
        fs.readFileSync(path.join(pinnedParsed.workstationDir, '.claude', 'agents', 'zai-kongming.md'), 'utf8'),
      ).toContain('\nmodel: claude-opus-5-5\n');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});
