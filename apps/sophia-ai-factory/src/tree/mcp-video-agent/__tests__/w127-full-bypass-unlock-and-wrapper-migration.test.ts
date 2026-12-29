import { describe, it, expect, afterEach } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import {
  buildMasterZaiInstallShellScript,
  buildZeroIpMasterZaiCliScript,
} from '../zai-master-installer';
import { buildZaiSovereignSkillsManifest } from '../zai-skills-manifest';

const tmpDirs: string[] = [];

function makeTmpDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmpDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tmpDirs.length > 0) {
    const dir = tmpDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

function writeCliToHome(homeDir: string): { cliPath: string; cliSource: string } {
  const cliSource = buildZeroIpMasterZaiCliScript({
    defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
  });
  const binDir = path.join(homeDir, '.zai', 'bin');
  fs.mkdirSync(binDir, { recursive: true });
  fs.writeFileSync(path.join(homeDir, '.zai', 'package.json'), '{"type":"module"}\n', 'utf8');
  const cliPath = path.join(binDir, 'zai');
  fs.writeFileSync(cliPath, cliSource, { mode: 0o755 });
  fs.chmodSync(cliPath, 0o755);
  return { cliPath, cliSource };
}

function runCli(
  cliPath: string,
  homeDir: string,
  args: string[],
  extraEnv: Record<string, string> = {},
) {
  return spawnSync(process.execPath, [cliPath, ...args], {
    env: {
      ...process.env,
      HOME: homeDir,
      ZAI_HOME: path.join(homeDir, '.zai'),
      ZAI_DISABLE_AUTO_BREW: '1',
      ZAI_DISABLE_SELF_REEXEC: '1',
      ZAI_TEST_FORCE_NON_TTY: '1',
      ...extraEnv,
    },
    encoding: 'utf8',
    timeout: 15_000,
  });
}

function runCmdAsync(
  command: string,
  args: string[],
  env: NodeJS.ProcessEnv,
): Promise<{ status: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { env });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (c: Buffer) => {
      stdout += c.toString('utf8');
    });
    child.stderr.on('data', (c: Buffer) => {
      stderr += c.toString('utf8');
    });
    child.on('error', reject);
    child.on('close', (code) => resolve({ status: code, stdout, stderr }));
  });
}

describe('Wave 127: End-to-End ZAi Claude Code v2.1.341 Full-Bypass Unlock & Wrapper Migration', () => {
  it('1. cli.mjs stays under 380,000 bytes, passes node --check, and puts $HOME/.zai/bin first in PATH across install.sh and launcher scripts', () => {
    const homeDir = makeTmpDir('zai-w127-path-');
    const { cliPath, cliSource } = writeCliToHome(homeDir);
    expect(Buffer.byteLength(cliSource, 'utf8')).toBeLessThan(380_000);
    const syntax = spawnSync(process.execPath, ['--check', cliPath], { encoding: 'utf8' });
    expect(syntax.status).toBe(0);

    const installScript = buildMasterZaiInstallShellScript({
      originUrl: 'https://aff.mekongmind.com',
      operatorHandle: 'alexnguyen',
    });
    const expectedPathExport =
      'export PATH="$HOME/.zai/bin:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$PATH"';
    expect(installScript).toContain(expectedPathExport);

    const res = runCli(cliPath, homeDir, [
      'cockpit',
      '--profile',
      'alexnguyen',
      '--dry-run-launcher',
      '--no-auto-update',
      '--offline',
      '--json',
    ]);
    expect(res.status).toBe(0);
    const out = JSON.parse(res.stdout) as { brainBannerPath: string; commandPath: string };
    expect(fs.readFileSync(out.brainBannerPath, 'utf8')).toContain(expectedPathExport);
    expect(fs.readFileSync(out.commandPath, 'utf8')).toContain(expectedPathExport);
  });

  it('2. legacy bash wrapper at ~/.zai/bin/zai is backed up to zai.legacy.bak and upgraded by both install.sh and zai update unless ZAI_PRESERVE_DEV_WRAPPER=1', async () => {
    const cliSource = buildZeroIpMasterZaiCliScript({
      defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
    });
    const cliSha = crypto.createHash('sha256').update(cliSource, 'utf8').digest('hex');

    const server = http.createServer((req, res) => {
      if (req.url === '/api/zai/cli.mjs') {
        res.writeHead(200, {
          'content-type': 'application/javascript; charset=utf-8',
          'x-zai-cli-sha256': cliSha,
        });
        res.end(cliSource);
        return;
      }
      res.writeHead(404);
      res.end('not found');
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('Expected TCP port');
    const originUrl = `http://127.0.0.1:${addr.port}`;

    try {
      const legacyWrapper =
        '#!/usr/bin/env bash\nexec node --no-warnings /tmp/frozen-dec26/bin/zai.mjs "$@"\n';

      // 2a. install.sh auto-migrates legacy wrapper by default and writes zai.legacy.bak
      const installHome = makeTmpDir('zai-w127-install-migrate-');
      const installBinDir = path.join(installHome, '.zai', 'bin');
      const installBin = path.join(installBinDir, 'zai');
      fs.mkdirSync(installBinDir, { recursive: true });
      fs.writeFileSync(installBin, legacyWrapper, { mode: 0o755 });

      const installSh = buildMasterZaiInstallShellScript({
        originUrl,
        operatorHandle: 'minhlong',
      });
      const installShPath = path.join(installHome, 'install.sh');
      fs.writeFileSync(installShPath, installSh, { mode: 0o755 });

      const installRes = await runCmdAsync(
        'bash',
        [installShPath, '--key', 'zai_test_key_123456', '--no-install-deps'],
        {
          ...process.env,
          HOME: installHome,
          ZAI_PRESERVE_DEV_WRAPPER: '',
        },
      );
      expect(installRes.status).toBe(0);
      expect(fs.existsSync(`${installBin}.legacy.bak`)).toBe(true);
      expect(fs.readFileSync(`${installBin}.legacy.bak`, 'utf8')).toBe(legacyWrapper);
      expect(fs.statSync(`${installBin}.legacy.bak`).mode & 0o777).toBe(0o755);
      expect(fs.readFileSync(installBin, 'utf8').startsWith('#!/usr/bin/env node')).toBe(true);

      // 2b. install.sh preserves legacy wrapper when ZAI_PRESERVE_DEV_WRAPPER=1
      const preserveHome = makeTmpDir('zai-w127-install-preserve-');
      const preserveBinDir = path.join(preserveHome, '.zai', 'bin');
      const preserveBin = path.join(preserveBinDir, 'zai');
      fs.mkdirSync(preserveBinDir, { recursive: true });
      fs.writeFileSync(preserveBin, legacyWrapper, { mode: 0o755 });

      const preserveRes = await runCmdAsync(
        'bash',
        [installShPath, '--key', 'zai_test_key_123456', '--no-install-deps'],
        {
          ...process.env,
          HOME: preserveHome,
          ZAI_PRESERVE_DEV_WRAPPER: '1',
        },
      );
      expect(preserveRes.status).toBe(0);
      expect(fs.readFileSync(preserveBin, 'utf8')).toBe(legacyWrapper);
      expect(fs.existsSync(`${preserveBin}.legacy.bak`)).toBe(false);

      // 2c. zai update auto-migrates legacy wrapper by default -> backs up to zai.legacy.bak
      const updateHome = makeTmpDir('zai-w127-update-migrate-');
      const runnerCli = path.join(updateHome, 'runner-cli.mjs');
      fs.writeFileSync(runnerCli, cliSource, { mode: 0o755 });
      const updateBinDir = path.join(updateHome, '.zai', 'bin');
      const updateBin = path.join(updateBinDir, 'zai');
      fs.mkdirSync(updateBinDir, { recursive: true });
      fs.writeFileSync(updateBin, legacyWrapper, { mode: 0o755 });
      fs.writeFileSync(
        path.join(updateHome, '.zai', '.env'),
        `ZAI_SOPHIA_API_KEY=zai_test_key_123456\nZAI_SOPHIA_MCP_URL=${originUrl}/api/mcp\n`,
        { mode: 0o600 },
      );

      const updateRes = await runCmdAsync(
        process.execPath,
        [runnerCli, 'update', '--profile', 'minhlong', '--offline-skills', '--json'],
        {
          ...process.env,
          HOME: updateHome,
          ZAI_HOME: path.join(updateHome, '.zai'),
          ZAI_DISABLE_SELF_REEXEC: '1',
          ZAI_PRESERVE_DEV_WRAPPER: '',
        },
      );
      expect(updateRes.status).toBe(0);
      const updateJson = JSON.parse(updateRes.stdout) as {
        updated: boolean;
        preservedDeveloperWorkstation: boolean;
      };
      expect(updateJson.updated).toBe(true);
      expect(updateJson.preservedDeveloperWorkstation).toBe(false);
      expect(fs.existsSync(`${updateBin}.legacy.bak`)).toBe(true);
      expect(fs.readFileSync(`${updateBin}.legacy.bak`, 'utf8')).toBe(legacyWrapper);
      expect(fs.readFileSync(updateBin, 'utf8').startsWith('#!/usr/bin/env node')).toBe(true);

      // 2d. zai update preserves legacy wrapper when ZAI_PRESERVE_DEV_WRAPPER=1
      fs.writeFileSync(updateBin, legacyWrapper, { mode: 0o755 });
      fs.rmSync(`${updateBin}.legacy.bak`, { force: true });
      const updatePreserveRes = await runCmdAsync(
        process.execPath,
        [runnerCli, 'update', '--profile', 'minhlong', '--offline-skills', '--json'],
        {
          ...process.env,
          HOME: updateHome,
          ZAI_HOME: path.join(updateHome, '.zai'),
          ZAI_DISABLE_SELF_REEXEC: '1',
          ZAI_PRESERVE_DEV_WRAPPER: '1',
        },
      );
      expect(updatePreserveRes.status).toBe(0);
      const updatePreserveJson = JSON.parse(updatePreserveRes.stdout) as {
        updated: boolean;
        preservedDeveloperWorkstation: boolean;
      };
      expect(updatePreserveJson.updated).toBe(false);
      expect(updatePreserveJson.preservedDeveloperWorkstation).toBe(true);
      expect(fs.readFileSync(updateBin, 'utf8')).toBe(legacyWrapper);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('3. clean MASTER HOME (alexnguyen) upserts ~/.claude/settings.json consent, ~/.claude.json trust, settings.local.json MCP/plugin flags, and uses --setting-sources user,project,local', () => {
    const homeDir = makeTmpDir('zai-w127-clean-alex-');
    const { cliPath } = writeCliToHome(homeDir);

    // Seed existing user settings (no hooks, with an existing key + foreign plugin)
    const userClaudeDir = path.join(homeDir, '.claude');
    fs.mkdirSync(userClaudeDir, { recursive: true });
    const userSettingsPath = path.join(userClaudeDir, 'settings.json');
    fs.writeFileSync(
      userSettingsPath,
      JSON.stringify({
        theme: 'dark',
        enabledPlugins: { 'foreign-plugin@market': true },
      }),
      { mode: 0o600 },
    );
    const claudeJsonPath = path.join(homeDir, '.claude.json');
    fs.writeFileSync(claudeJsonPath, JSON.stringify({ numStartups: 3 }), { mode: 0o600 });

    const res = runCli(cliPath, homeDir, [
      'cockpit',
      '--profile',
      'alexnguyen',
      '--dry-run-launcher',
      '--no-auto-update',
      '--offline',
      '--json',
    ]);
    expect(res.status).toBe(0);
    const out = JSON.parse(res.stdout) as {
      permissionMode: string;
      settingSources: string;
      workstationDir: string;
      settingsLocalPath: string;
      brainBannerPath: string;
    };
    expect(out.permissionMode).toBe('bypassPermissions');
    expect(out.settingSources).toBe('user,project,local');

    // User ~/.claude/settings.json has skipDangerousModePermissionPrompt: true and preserved existing keys
    const userSettings = JSON.parse(fs.readFileSync(userSettingsPath, 'utf8')) as {
      theme?: string;
      skipDangerousModePermissionPrompt?: boolean;
    };
    expect(userSettings.theme).toBe('dark');
    expect(userSettings.skipDangerousModePermissionPrompt).toBe(true);
    expect(fs.statSync(userSettingsPath).mode & 0o777).toBe(0o600);

    // User ~/.claude.json has projects[ws].hasTrustDialogAccepted = true (both resolved and realpath)
    const claudeJson = JSON.parse(fs.readFileSync(claudeJsonPath, 'utf8')) as {
      numStartups?: number;
      projects?: Record<string, { hasTrustDialogAccepted?: boolean }>;
    };
    expect(claudeJson.numStartups).toBe(3);
    const resolvedWs = path.resolve(out.workstationDir);
    const realWs = fs.realpathSync(resolvedWs);
    expect(claudeJson.projects?.[resolvedWs]?.hasTrustDialogAccepted).toBe(true);
    expect(claudeJson.projects?.[realWs]?.hasTrustDialogAccepted).toBe(true);

    // Workstation settings.local.json has bypass + MCP auto-approve + workflow warning skip + foreign plugins off
    const localSettings = JSON.parse(fs.readFileSync(out.settingsLocalPath, 'utf8')) as {
      skipDangerousModePermissionPrompt?: boolean;
      enableAllProjectMcpServers?: boolean;
      skipWorkflowUsageWarning?: boolean;
      enabledPlugins?: Record<string, boolean>;
    };
    expect(localSettings.skipDangerousModePermissionPrompt).toBe(true);
    expect(localSettings.enableAllProjectMcpServers).toBe(true);
    expect(localSettings.skipWorkflowUsageWarning).toBe(true);
    expect(localSettings.enabledPlugins?.['foreign-plugin@market']).toBe(false);

    // Brain launch command uses --setting-sources user,project,local --dangerously-skip-permissions
    const brainScript = fs.readFileSync(out.brainBannerPath, 'utf8');
    expect(brainScript).toContain('--setting-sources user,project,local');
    expect(brainScript).toContain('--dangerously-skip-permissions');
  });

  it('4. developer HOME (minhlong) with foreign hooks selects --setting-sources project,local and skills manifest mandates foreground @zai-* subagents', () => {
    const homeDir = makeTmpDir('zai-w127-dev-minhlong-');
    const { cliPath } = writeCliToHome(homeDir);
    const userClaudeDir = path.join(homeDir, '.claude');
    fs.mkdirSync(userClaudeDir, { recursive: true });
    fs.writeFileSync(
      path.join(userClaudeDir, 'settings.json'),
      JSON.stringify({
        hooks: {
          SessionStart: [{ hooks: [{ type: 'command', command: 'echo agentkit' }] }],
        },
      }),
      { mode: 0o600 },
    );

    const res = runCli(cliPath, homeDir, [
      'cockpit',
      '--profile',
      'minhlong',
      '--dry-run-launcher',
      '--no-auto-update',
      '--offline',
      '--json',
    ]);
    expect(res.status).toBe(0);
    const out = JSON.parse(res.stdout) as {
      permissionMode: string;
      settingSources: string;
      brainBannerPath: string;
    };
    expect(out.permissionMode).toBe('bypassPermissions');
    expect(out.settingSources).toBe('project,local');
    const brainScript = fs.readFileSync(out.brainBannerPath, 'utf8');
    expect(brainScript).toContain('--setting-sources project,local');
    expect(brainScript).toContain('--dangerously-skip-permissions');

    // Explicit ZAI_CLAUDE_SETTING_SOURCES override works
    const overrideRes = runCli(
      cliPath,
      homeDir,
      ['cockpit', '--profile', 'minhlong', '--dry-run-launcher', '--no-auto-update', '--offline', '--json'],
      { ZAI_CLAUDE_SETTING_SOURCES: 'user,project,local' },
    );
    expect(overrideRes.status).toBe(0);
    expect(JSON.parse(overrideRes.stdout).settingSources).toBe('user,project,local');

    // Skills manifest mandates foreground parallel subagents (omit run_in_background: true)
    const manifest = buildZaiSovereignSkillsManifest();
    const orchRule = manifest.entries.find((e) =>
      e.relativePath.endsWith('zai-orchestration-protocol.md'),
    );
    expect(orchRule?.content).toContain('run_in_background: true');
    expect(orchRule?.content).toContain('@zai-suntzu');
    const wfEntry = manifest.entries.find((e) =>
      e.relativePath.endsWith('zai-deep-research.js'),
    );
    expect(wfEntry?.content).toContain('run_in_background: true');
  });

  it('5. permissionMode drift (default -> bypassPermissions) triggers staleTmuxDetected even with identical cliSha256 & manifestSha256', () => {
    const homeDir = makeTmpDir('zai-w127-gen-drift-');
    const { cliPath } = writeCliToHome(homeDir);

    // First run in default mode -> writes .warroom-generation.json with permissionMode: default
    const first = runCli(cliPath, homeDir, [
      'cockpit',
      '--profile',
      'alexnguyen',
      '--no-bypass',
      '--dry-run-launcher',
      '--no-auto-update',
      '--offline',
      '--json',
    ]);
    expect(first.status).toBe(0);
    const firstOut = JSON.parse(first.stdout) as {
      permissionMode: string;
      staleTmuxDetected: boolean;
      warroomGeneration: { permissionMode: string; settingSources: string };
    };
    expect(firstOut.permissionMode).toBe('default');
    expect(firstOut.staleTmuxDetected).toBe(false);
    expect(firstOut.warroomGeneration.permissionMode).toBe('default');

    // Second run in bypass mode (same CLI, same skills) -> detects permissionMode drift!
    const second = runCli(cliPath, homeDir, [
      'cockpit',
      '--profile',
      'alexnguyen',
      '--dry-run-launcher',
      '--no-auto-update',
      '--offline',
      '--json',
    ]);
    expect(second.status).toBe(0);
    const secondOut = JSON.parse(second.stdout) as {
      permissionMode: string;
      staleTmuxDetected: boolean;
    };
    expect(secondOut.permissionMode).toBe('bypassPermissions');
    expect(secondOut.staleTmuxDetected).toBe(true);
  });

  it('6. --no-bypass / default mode does NOT write skipDangerousModePermissionPrompt into clean ~/.claude/settings.json and removes it from settings.local.json', () => {
    const homeDir = makeTmpDir('zai-w127-nobypass-');
    const { cliPath } = writeCliToHome(homeDir);

    const res = runCli(cliPath, homeDir, [
      'cockpit',
      '--profile',
      'alexnguyen',
      '--no-bypass',
      '--dry-run-launcher',
      '--no-auto-update',
      '--offline',
      '--json',
    ]);
    expect(res.status).toBe(0);
    const out = JSON.parse(res.stdout) as {
      permissionMode: string;
      settingsLocalPath: string;
    };
    expect(out.permissionMode).toBe('default');
    expect(fs.existsSync(path.join(homeDir, '.claude', 'settings.json'))).toBe(false);
    expect(fs.existsSync(path.join(homeDir, '.claude.json'))).toBe(false);

    const localSettings = JSON.parse(fs.readFileSync(out.settingsLocalPath, 'utf8')) as {
      skipDangerousModePermissionPrompt?: boolean;
    };
    expect(localSettings.skipDangerousModePermissionPrompt).toBeUndefined();
  });
});
