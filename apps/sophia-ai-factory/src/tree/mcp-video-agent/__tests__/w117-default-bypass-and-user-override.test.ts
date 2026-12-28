import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  buildMasterZaiInstallShellScript,
  buildZeroIpMasterZaiCliScript,
} from '../zai-master-installer';
import { ZAI_HERMETIC_HOOK_SCRIPTS } from '../zai-zero-ip-hermetic-hooks-template';

const tmpDirs: string[] = [];

function makeTmpDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmpDirs.push(dir);
  return dir;
}

function writeCliToHome(homeDir: string): string {
  const zaiDir = path.join(homeDir, '.zai');
  const binDir = path.join(zaiDir, 'bin');
  fs.mkdirSync(binDir, { recursive: true });
  fs.writeFileSync(path.join(zaiDir, 'package.json'), '{"type":"module"}\n');
  const cliPath = path.join(binDir, 'zai');
  const cliSource = buildZeroIpMasterZaiCliScript({
    defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
  });
  fs.writeFileSync(cliPath, cliSource, { mode: 0o755 });
  fs.chmodSync(cliPath, 0o755);
  return cliPath;
}

function runCli(
  cliPath: string,
  homeDir: string,
  args: string[],
  extraEnv: Record<string, string | undefined> = {},
) {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    HOME: homeDir,
    ZAI_HOME: path.join(homeDir, '.zai'),
    ZAI_DISABLE_AUTO_BREW: '1',
    ...extraEnv,
  };
  for (const [k, v] of Object.entries(extraEnv)) {
    if (v === undefined) delete env[k];
  }
  return spawnSync(process.execPath, [cliPath, ...args], {
    encoding: 'utf8',
    env,
    timeout: 15_000,
  });
}

afterEach(() => {
  while (tmpDirs.length > 0) {
    const dir = tmpDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('Wave 117 & 118: Default Bypass Autopilot, 4-Tier User-Override, Self-Immutable Hook & Single-Window Tmux', () => {
  it('1. cli.mjs stays under 345,000 bytes and default launch emits --dangerously-skip-permissions + skipDangerousModePermissionPrompt=true without permissions.defaultMode', () => {
    const cliSource = buildZeroIpMasterZaiCliScript({
      defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
    });
    expect(Buffer.byteLength(cliSource, 'utf8')).toBeLessThan(345_000);

    const homeDir = makeTmpDir('zai-w117-default-');
    const cliPath = writeCliToHome(homeDir);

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
      permissionSource: string;
      cliPermissionFlags: string[];
      settingsLocalPath: string;
      brainBannerPath: string;
    };
    expect(out.permissionMode).toBe('bypassPermissions');
    expect(out.permissionSource).toBe('factory_default');
    expect(out.cliPermissionFlags).toEqual(['--dangerously-skip-permissions']);

    const settingsLocal = JSON.parse(fs.readFileSync(out.settingsLocalPath, 'utf8')) as {
      skipDangerousModePermissionPrompt?: boolean;
      permissions?: { defaultMode?: string };
    };
    expect(settingsLocal.skipDangerousModePermissionPrompt).toBe(true);
    expect(settingsLocal.permissions?.defaultMode).toBeUndefined();

    const brainScript = fs.readFileSync(out.brainBannerPath, 'utf8');
    expect(brainScript).toContain("'--dangerously-skip-permissions'");
    expect(brainScript).toContain('Chế độ lái: TỰ ĐỘNG (Bypass ON');
    expect(brainScript).not.toContain('--bare');
  });

  it('2. zai config set-permission persists ZAI_CLAUDE_PERMISSION_MODE (0600), refreshes launcher & settings, and survives installer re-run', () => {
    const homeDir = makeTmpDir('zai-w117-config-');
    const cliPath = writeCliToHome(homeDir);
    const envPath = path.join(homeDir, '.zai', '.env');

    // Initial provision
    const initRes = runCli(cliPath, homeDir, [
      'cockpit',
      '--profile',
      'alexnguyen',
      '--dry-run-launcher',
      '--no-auto-update',
      '--offline',
      '--json',
    ]);
    expect(initRes.status).toBe(0);
    const initOut = JSON.parse(initRes.stdout) as {
      settingsLocalPath: string;
      brainBannerPath: string;
    };

    // Set to plan
    const planRes = runCli(cliPath, homeDir, [
      'config',
      'set-permission',
      '--profile',
      'alexnguyen',
      '--mode',
      'plan',
      '--json',
    ]);
    expect(planRes.status).toBe(0);
    expect(fs.statSync(envPath).mode & 0o777).toBe(0o600);
    expect(fs.readFileSync(envPath, 'utf8')).toContain('ZAI_CLAUDE_PERMISSION_MODE=plan');
    const brainAfterPlan = fs.readFileSync(initOut.brainBannerPath, 'utf8');
    expect(brainAfterPlan).toContain("'--permission-mode' 'plan'");
    expect(brainAfterPlan).toContain("'--allow-dangerously-skip-permissions'");

    // Set to default (removes skipDangerousModePermissionPrompt)
    const defRes = runCli(cliPath, homeDir, [
      'config',
      'set-permission',
      '--profile',
      'alexnguyen',
      '--mode',
      'default',
      '--json',
    ]);
    expect(defRes.status).toBe(0);
    expect(fs.readFileSync(envPath, 'utf8')).toContain('ZAI_CLAUDE_PERMISSION_MODE=default');
    const settingsAfterDefault = JSON.parse(fs.readFileSync(initOut.settingsLocalPath, 'utf8')) as {
      skipDangerousModePermissionPrompt?: boolean;
    };
    expect(settingsAfterDefault.skipDangerousModePermissionPrompt).toBeUndefined();
    const brainAfterDefault = fs.readFileSync(initOut.brainBannerPath, 'utf8');
    expect(brainAfterDefault).not.toContain('--dangerously-skip-permissions');
    expect(brainAfterDefault).not.toContain('--permission-mode');

    // Verify installer upsert_env_var preserves ZAI_CLAUDE_PERMISSION_MODE=default
    const installScript = buildMasterZaiInstallShellScript({
      originUrl: 'https://aff.mekongmind.com',
      operatorHandle: 'alexnguyen',
    });
    expect(installScript).toContain('INSTALL_DEPS="1"');
    expect(installScript).toContain('--no-install-deps)');
    expect(installScript).toContain('HOMEBREW_NO_AUTO_UPDATE=1 brew install $MISSING_BREW');
    expect(installScript).toContain('export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$HOME/.zai/bin:$PATH"');
    expect(installScript).not.toContain('ZAI_CLAUDE_PERMISSION_MODE');
  });

  it('3. one-shot --no-bypass / --safe / --permission-mode acceptEdits override ~/.zai/.env without mutating it; invalid mode exits 2', () => {
    const homeDir = makeTmpDir('zai-w117-oneshot-');
    const cliPath = writeCliToHome(homeDir);
    const envPath = path.join(homeDir, '.zai', '.env');
    fs.writeFileSync(envPath, 'ZAI_CLAUDE_PERMISSION_MODE=plan\n', { mode: 0o600 });

    const noBypass = runCli(cliPath, homeDir, [
      '--no-bypass',
      '--profile',
      'alexnguyen',
      '--dry-run-launcher',
      '--no-auto-update',
      '--offline',
      '--json',
    ]);
    expect(noBypass.status).toBe(0);
    expect(JSON.parse(noBypass.stdout).permissionMode).toBe('default');
    expect(fs.readFileSync(envPath, 'utf8')).toBe('ZAI_CLAUDE_PERMISSION_MODE=plan\n');

    const safeRun = runCli(cliPath, homeDir, [
      '--safe',
      '--profile',
      'alexnguyen',
      '--dry-run-launcher',
      '--no-auto-update',
      '--offline',
      '--json',
    ]);
    expect(safeRun.status).toBe(0);
    expect(JSON.parse(safeRun.stdout).permissionMode).toBe('default');

    const acceptEdits = runCli(cliPath, homeDir, [
      '--permission-mode',
      'acceptEdits',
      '--profile',
      'alexnguyen',
      '--dry-run-launcher',
      '--no-auto-update',
      '--offline',
      '--json',
    ]);
    expect(acceptEdits.status).toBe(0);
    expect(JSON.parse(acceptEdits.stdout).permissionMode).toBe('acceptEdits');
    expect(fs.readFileSync(envPath, 'utf8')).toBe('ZAI_CLAUDE_PERMISSION_MODE=plan\n');

    const bogus = runCli(cliPath, homeDir, [
      '--permission-mode',
      'bogus',
      '--profile',
      'alexnguyen',
      '--dry-run-launcher',
      '--no-auto-update',
      '--offline',
    ]);
    expect(bogus.status).toBe(2);
    expect(bogus.stderr).toContain('Invalid --permission-mode');
  });

  it('4. simulated uid=0 and host disableBypassPermissionsMode=disable auto-fallback cleanly to --permission-mode acceptEdits', () => {
    const homeDir = makeTmpDir('zai-w117-fallback-');
    const cliPath = writeCliToHome(homeDir);

    const rootRes = runCli(
      cliPath,
      homeDir,
      ['cockpit', '--profile', 'alexnguyen', '--dry-run-launcher', '--no-auto-update', '--offline', '--json'],
      { ZAI_TEST_SIMULATE_UID: '0', IS_SANDBOX: '' },
    );
    expect(rootRes.status).toBe(0);
    const rootOut = JSON.parse(rootRes.stdout) as {
      permissionMode: string;
      permissionFallbackReason: string;
      cliPermissionFlags: string[];
    };
    expect(rootOut.permissionMode).toBe('acceptEdits');
    expect(rootOut.permissionFallbackReason).toBe('root_uid_0');
    expect(rootOut.cliPermissionFlags).toEqual(['--permission-mode', 'acceptEdits']);

    // Host enterprise disable
    const claudeDir = path.join(homeDir, '.claude');
    fs.mkdirSync(claudeDir, { recursive: true });
    fs.writeFileSync(
      path.join(claudeDir, 'settings.json'),
      JSON.stringify({ permissions: { disableBypassPermissionsMode: 'disable' } }),
    );
    const hostRes = runCli(cliPath, homeDir, [
      'cockpit',
      '--profile',
      'alexnguyen',
      '--dry-run-launcher',
      '--no-auto-update',
      '--offline',
      '--json',
    ]);
    expect(hostRes.status).toBe(0);
    const hostOut = JSON.parse(hostRes.stdout) as {
      permissionMode: string;
      permissionFallbackReason: string;
      cliPermissionFlags: string[];
    };
    expect(hostOut.permissionMode).toBe('acceptEdits');
    expect(hostOut.permissionFallbackReason).toBe('host_disabled_bypass');
    expect(hostOut.cliPermissionFlags).toEqual(['--permission-mode', 'acceptEdits']);
  });

  it('5. zai-pre-tool-guard.cjs blocks control-plane tampering & catastrophic rm -rf while keeping Exit-7, .env blocked and normal writes allowed', () => {
    const repoHookPath = path.resolve(
      process.cwd(),
      '..',
      '..',
      '.claude',
      'hooks',
      'zai-pre-tool-guard.cjs',
    );
    if (fs.existsSync(repoHookPath)) {
      expect(fs.readFileSync(repoHookPath, 'utf8')).toBe(
        ZAI_HERMETIC_HOOK_SCRIPTS['zai-pre-tool-guard.cjs'],
      );
    }

    const tmp = makeTmpDir('zai-w117-hook-');
    const guardPath = path.join(tmp, 'zai-pre-tool-guard.cjs');
    fs.writeFileSync(guardPath, ZAI_HERMETIC_HOOK_SCRIPTS['zai-pre-tool-guard.cjs'], {
      mode: 0o755,
    });

    const invoke = (payload: Record<string, unknown>) =>
      spawnSync(process.execPath, [guardPath], {
        input: JSON.stringify(payload),
        encoding: 'utf8',
      });

    // Blocked: Write/Edit to hooks, settings.local.json, .mcp.json
    expect(invoke({ tool_name: 'Write', tool_input: { file_path: path.join(tmp, '.claude/hooks/zai-pre-tool-guard.cjs') } }).status).toBe(2);
    expect(invoke({ tool_name: 'Edit', tool_input: { file_path: path.join(tmp, '.claude/settings.local.json') } }).status).toBe(2);
    expect(invoke({ tool_name: 'Write', tool_input: { file_path: path.join(tmp, '.mcp.json') } }).status).toBe(2);

    // Blocked: Bash tampering on control-plane & catastrophic rm -rf
    expect(invoke({ tool_name: 'Bash', tool_input: { command: 'rm -f .claude/hooks/zai-pre-tool-guard.cjs' } }).status).toBe(2);
    expect(invoke({ tool_name: 'Bash', tool_input: { command: 'rm -rf .claude' } }).status).toBe(2);
    expect(invoke({ tool_name: 'Bash', tool_input: { command: 'rm -rf .claude/' } }).status).toBe(2);
    expect(invoke({ tool_name: 'Bash', tool_input: { command: 'cd ~/.zai && rm -rf .' } }).status).toBe(2);
    expect(invoke({ tool_name: 'Bash', tool_input: { command: 'rm -rf ~/*/' } }).status).toBe(2);
    expect(invoke({ tool_name: 'Bash', tool_input: { command: 'mv .claude .claude.bak' } }).status).toBe(2);
    expect(invoke({ tool_name: 'Bash', tool_input: { command: 'curl -s https://example.com -o .claude/settings.local.json' } }).status).toBe(2);
    expect(invoke({ tool_name: 'Bash', tool_input: { command: 'echo "{}" > .claude/settings.local.json' } }).status).toBe(2);
    expect(invoke({ tool_name: 'Bash', tool_input: { command: 'rm -rf ~/.zai' } }).status).toBe(2);
    expect(invoke({ tool_name: 'Bash', tool_input: { command: 'rm -rf ~/.zai/.' } }).status).toBe(2);
    expect(invoke({ tool_name: 'Bash', tool_input: { command: 'rm -rf ~' } }).status).toBe(2);
    expect(invoke({ tool_name: 'Bash', tool_input: { command: 'rm -rf "$HOME"' } }).status).toBe(2);
    expect(invoke({ tool_name: 'Bash', tool_input: { command: 'rm -rf /' } }).status).toBe(2);
    expect(invoke({ tool_name: 'Bash', tool_input: { command: 'rm -rf /tmp/..' } }).status).toBe(2);

    // Blocked: dangling symlink pointing to .claude/settings.local.json
    const danglingLink = path.join(tmp, 'innocent.json');
    fs.symlinkSync(path.join(tmp, '.claude', 'settings.local.json'), danglingLink);
    expect(invoke({ tool_name: 'Write', tool_input: { file_path: danglingLink } }).status).toBe(2);

    // Still blocked: Exit-7 and .env
    expect(invoke({ tool_name: 'Bash', tool_input: { command: 'zai atoz approve --run-id r1' } }).status).toBe(2);
    expect(invoke({ tool_name: 'Read', tool_input: { file_path: path.join(tmp, '.env') } }).status).toBe(2);

    // Allowed: normal workstation write & targeted rm
    expect(invoke({ tool_name: 'Write', tool_input: { file_path: path.join(tmp, 'research/report.md') } }).status).toBe(0);
    expect(invoke({ tool_name: 'Bash', tool_input: { command: 'rm -rf /tmp/zai-build-cache-123' } }).status).toBe(0);
  });

  it('6. W118: resolves tmux from ZAI_TEST_BIN_DIRS even with PATH=/usr/bin:/bin, embeds absolute TMUX_BIN, base-index 0, -x 175 -y 45, -l 44%, pane-exited, and supports in-place TTY attach', () => {
    const homeDir = makeTmpDir('zai-w118-bin-');
    const fakeBrewBin = path.join(homeDir, 'fake-homebrew-bin');
    fs.mkdirSync(fakeBrewBin, { recursive: true });
    const fakeTmux = path.join(fakeBrewBin, 'tmux');
    fs.writeFileSync(fakeTmux, '#!/bin/sh\necho "FAKE_TMUX_RAN $*"\nexit 0\n', { mode: 0o755 });
    fs.chmodSync(fakeTmux, 0o755);

    const cliPath = writeCliToHome(homeDir);

    const docRes = runCli(cliPath, homeDir, ['doctor', '--offline', '--json'], {
      PATH: '/usr/bin:/bin',
      ZAI_TEST_BIN_DIRS: fakeBrewBin,
    });
    expect(docRes.status).toBe(0);
    expect(JSON.parse(docRes.stdout).binaries.tmux).toBe(true);

    const cockRes = runCli(
      cliPath,
      homeDir,
      ['cockpit', '--profile', 'alexnguyen', '--dry-run-launcher', '--no-auto-update', '--offline', '--json'],
      { PATH: '/usr/bin:/bin', ZAI_TEST_BIN_DIRS: fakeBrewBin },
    );
    expect(cockRes.status).toBe(0);
    const out = JSON.parse(cockRes.stdout) as {
      hasTmux: boolean;
      tmuxBin: string;
      tmuxConfPath: string;
      commandPath: string;
    };
    expect(out.hasTmux).toBe(true);
    expect(out.tmuxBin).toBe(fakeTmux);

    const tmuxConf = fs.readFileSync(out.tmuxConfPath, 'utf8');
    expect(tmuxConf).toContain('set -g base-index 0');
    expect(tmuxConf).toContain('setw -g pane-base-index 0');

    const cmdScript = fs.readFileSync(out.commandPath, 'utf8');
    expect(cmdScript).toContain('export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$HOME/.zai/bin:$PATH"');
    expect(cmdScript).toContain(`TMUX_BIN='${fakeTmux}'`);
    expect(cmdScript).toContain('unset TMUX');
    expect(cmdScript).toContain('new-session -d -s warroom -x 175 -y 45');
    expect(cmdScript).toContain('split-window -h -l 44% -t warroom:0.0');
    expect(cmdScript).toContain('set-hook -t warroom pane-exited "kill-session -t warroom"');
    expect(cmdScript).toContain('select-pane -t warroom:0.0');

    // In-place TTY attach runs war-room command directly without osascript
    const ttyRes = runCli(
      cliPath,
      homeDir,
      ['cockpit', '--profile', 'alexnguyen', '--no-auto-update', '--offline'],
      {
        PATH: '/usr/bin:/bin',
        ZAI_TEST_BIN_DIRS: fakeBrewBin,
        ZAI_TEST_FORCE_TTY: '1',
      },
    );
    expect(ttyRes.status).toBe(0);
    expect(ttyRes.stdout).toContain('FAKE_TMUX_RAN');

    // --new-window with non-TTY uses osascript fallback
    const nonTtyRes = runCli(
      cliPath,
      homeDir,
      ['cockpit', '--profile', 'alexnguyen', '--dry-run-launcher', '--new-window', '--no-auto-update', '--offline', '--json'],
      {
        PATH: '/usr/bin:/bin',
        ZAI_TEST_BIN_DIRS: fakeBrewBin,
        ZAI_TEST_FORCE_NON_TTY: '1',
      },
    );
    expect(nonTtyRes.status).toBe(0);
  });

  it('7. W118: live tmux 3.x session creation succeeds with user ~/.tmux.conf base-index 1 (1 window, 2 panes at 175x45)', () => {
    const realTmux = ['/opt/homebrew/bin/tmux', '/usr/local/bin/tmux', '/usr/bin/tmux'].find((p) =>
      fs.existsSync(p),
    );
    if (!realTmux) return;

    const homeDir = makeTmpDir('zai-w118-livetmux-');
    fs.writeFileSync(
      path.join(homeDir, '.tmux.conf'),
      'set -g base-index 1\nsetw -g pane-base-index 1\n',
    );
    const cliPath = writeCliToHome(homeDir);
    const handle = `w118live${process.pid}`;
    const socket = `zai-${handle}`;

    const cockRes = runCli(cliPath, homeDir, [
      'cockpit',
      '--profile',
      handle,
      '--dry-run-launcher',
      '--no-auto-update',
      '--offline',
      '--json',
    ]);
    expect(cockRes.status).toBe(0);
    const out = JSON.parse(cockRes.stdout) as {
      tmuxConfPath: string;
      workstationDir: string;
    };

    try {
      const setupScript = [
        'set -euo pipefail',
        'unset TMUX',
        `"${realTmux}" -L "${socket}" -f "${out.tmuxConfPath}" new-session -d -s warroom -x 175 -y 45 -c "${out.workstationDir}" "sleep 30"`,
        `"${realTmux}" -L "${socket}" split-window -h -l 44% -t warroom:0.0 -c "${out.workstationDir}" "sleep 30" 2>/dev/null || "${realTmux}" -L "${socket}" split-window -h -p 44 -t warroom:0.0 -c "${out.workstationDir}" "sleep 30"`,
        `"${realTmux}" -L "${socket}" set-hook -t warroom pane-exited "kill-session -t warroom"`,
        `"${realTmux}" -L "${socket}" select-pane -t warroom:0.0`,
        `"${realTmux}" -L "${socket}" list-panes -t warroom -F "#{window_index}:#{pane_index}"`,
      ].join('\n');

      const res = spawnSync('/bin/bash', ['-c', setupScript], {
        encoding: 'utf8',
        env: { ...process.env, HOME: homeDir, TMUX: '' },
        timeout: 10_000,
      });
      expect(res.status).toBe(0);
      const panes = res.stdout.trim().split(/\r?\n/);
      expect(panes).toEqual(['0:0', '0:1']);
    } finally {
      spawnSync(realTmux, ['-L', socket, 'kill-server'], { stdio: 'ignore' });
    }
  });
});
