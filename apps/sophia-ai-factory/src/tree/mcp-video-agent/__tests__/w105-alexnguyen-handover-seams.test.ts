import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { NextRequest } from 'next/server';
import { enforceVnGeoBlock, isGeoBlockBypassedPath } from '@/seed/security/geo-block-guard';
import { isPublicApiRoute } from '@/forest/middleware/guard/public-routes';
import { handlePublicPipeline } from '@/middleware/public-pipeline';
import {
  buildMasterZaiInstallShellScript,
  buildZeroIpMasterZaiCliScript,
} from '../zai-master-installer';
import { MARKETING_EXECUTION_TOOL_DESCRIPTORS } from '../marketing-execution/marketing-execution-schemas';
import { SYNC_MASTER_347_POLICY_LEDGER_TOOL_DESCRIPTOR } from '../master-347-policy-sync-mcp-tool';
import { evaluateSovereignMcpAccessGate } from '../sovereign-moat/sovereign-mcp-access-guard';
import { ZAI_HERMETIC_HOOK_SCRIPTS } from '../zai-zero-ip-hermetic-hooks-template';

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('Wave 105: AlexNguyen 15:00 OPC Handover Seam Closer (SC-1 to SC-12)', () => {
  it('SC-1: allows VN Bearer requests on /api/zai/* while keeping anonymous VN blocked (403) and bypasses public partner/unsubscribe routes', async () => {
    const vnConfig = {
      enabled: true,
      blockAffiliateRedirects: false,
      seedAllowlist: [],
      allowlist: [],
      effectiveAllowlist: [],
      passes: [],
      source: 'env' as const,
      dbError: null,
    };

    for (const p of ['/api/zai/install', '/api/zai/cli.mjs', '/api/zai/skills']) {
      const authedReq = new NextRequest(`https://aff.mekongmind.com${p}`, {
        method: 'GET',
        headers: {
          'cf-ipcountry': 'VN',
          authorization: 'Bearer zai_test_token_12345',
        },
      });
      const authedRes = await enforceVnGeoBlock(authedReq, vnConfig);
      expect(authedRes).toBeNull();

      const anonReq = new NextRequest(`https://aff.mekongmind.com${p}`, {
        method: 'GET',
        headers: { 'cf-ipcountry': 'VN' },
      });
      const anonRes = await enforceVnGeoBlock(anonReq, vnConfig);
      expect(anonRes?.status).toBe(403);
    }

    expect(isGeoBlockBypassedPath('/api/geo/b2b-vault/unsubscribe', true)).toBe(true);
    expect(isGeoBlockBypassedPath('/ref/ALEX2026', false)).toBe(true);
    expect(isGeoBlockBypassedPath('/vi/ref/ALEX2026', false)).toBe(true);
    expect(isGeoBlockBypassedPath('/api/geo/b2b-vault/out/cometly-review', false)).toBe(true);
  });

  it('SC-2: registers /api/zai/skills in isPublicApiRoute()', () => {
    expect(isPublicApiRoute('/api/zai/install')).toBe(true);
    expect(isPublicApiRoute('/api/zai/cli.mjs')).toBe(true);
    expect(isPublicApiRoute('/api/zai/skills')).toBe(true);
  });

  it('SC-3: install.sh and cli.mjs use structural founder-wrapper detection so customer CLI never self-skips update', () => {
    const installSh = buildMasterZaiInstallShellScript({
      originUrl: 'https://aff.mekongmind.com',
      operatorHandle: 'alex.nguyen',
    });
    expect(installSh).not.toContain('grep -q "zai-workstation-minhlong"');
    expect(installSh).toContain('CLI_VERSION');
    expect(installSh).toContain('$HOME/.bashrc');

    const cliScript = buildZeroIpMasterZaiCliScript({
      defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
    });
    expect(cliScript).not.toContain('includes("zai-workstation-minhlong")');
    expect(cliScript).toContain('existingBin.startsWith("#!/usr/bin/env bash")');
    expect(cliScript).toContain('!existingBin.includes("CLI_VERSION")');
  });

  it('SC-4 & Day-0 clean-room boot: alex.nguyen ZAI_HOME boots cleanly, watzup/patrol are idle, and Exit-7 [A] unblocks wait_exit7_approval', () => {
    const zaiHome = makeTempDir('w105-alex-day0-');
    const cliPath = path.join(zaiHome, 'bin', 'zai');
    fs.mkdirSync(path.dirname(cliPath), { recursive: true });
    const cliScript = buildZeroIpMasterZaiCliScript({
      defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
    });
    fs.writeFileSync(cliPath, cliScript, { mode: 0o755 });
    fs.writeFileSync(path.join(zaiHome, 'package.json'), '{"type":"module"}\n', 'utf8');

    const env = { ...process.env, ZAI_HOME: zaiHome, ZAI_OPERATOR_HANDLE: 'alex.nguyen' };

    const docRes = spawnSync(
      process.execPath,
      [cliPath, 'doctor', '--profile', 'alex.nguyen', '--verify-runtime', '--json'],
      { env, encoding: 'utf8', timeout: 15000 },
    );
    expect(docRes.status).toBe(0);
    const docJson = JSON.parse(docRes.stdout);
    expect(docJson.profile).toBe('alex.nguyen');

    const watzupRes = spawnSync(
      process.execPath,
      [cliPath, 'watzup', '--profile', 'alex.nguyen', '--json'],
      { env, encoding: 'utf8', timeout: 15000 },
    );
    expect(watzupRes.status).toBe(0);
    const watzupJson = JSON.parse(watzupRes.stdout);
    expect(watzupJson.runsCount).toBe(0);
    expect(watzupJson.nextActions.join(' ')).not.toContain('Pending Exit-7 approval');
    expect(watzupJson.nextActions.join(' ')).toContain('Ready for a new campaign');

    const patrolRes = spawnSync(
      process.execPath,
      [cliPath, 'opc', 'patrol', '--profile', 'alex.nguyen', '--json'],
      { env, encoding: 'utf8', timeout: 15000 },
    );
    expect(patrolRes.status).toBe(0);
    const patrolJson = JSON.parse(patrolRes.stdout);
    expect(patrolJson.status).toBe('IDLE_NO_PUBLISHED_CAMPAIGNS');
    expect(patrolJson.report.domain).toBeNull();

    const cockpitRes = spawnSync(
      process.execPath,
      [cliPath, 'cockpit', '--profile', 'alex.nguyen', '--dry-run-launcher', '--offline', '--json'],
      { env, encoding: 'utf8', timeout: 15000 },
    );
    expect(cockpitRes.status).toBe(0);
    const cockpitJson = JSON.parse(cockpitRes.stdout);
    expect(cockpitJson.profile).toBe('alex.nguyen');
    expect(cockpitJson.sandbox).toBe('SANDBOX:HERMETIC');

    // Simulate [A] Radar approval (runId: "latest") and verify zai_local_wait_exit7_approval unblocks
    const stateFile = path.join(zaiHome, 'profiles', 'alex.nguyen', 'telemetry', 'atoz-state.json');
    fs.mkdirSync(path.dirname(stateFile), { recursive: true });
    fs.writeFileSync(
      stateFile,
      JSON.stringify({
        profile: 'alex.nguyen',
        runId: 'latest',
        gate: 'APPROVED',
        approved: true,
        approvedAt: new Date().toISOString(),
      }),
      'utf8',
    );

    const waitPayload = JSON.stringify({
      jsonrpc: '2.0',
      id: 42,
      method: 'tools/call',
      params: {
        name: 'zai_local_wait_exit7_approval',
        arguments: { runId: 'run-cometly-01', waitSec: 0 },
      },
    }) + '\n';
    const mcpWait = spawnSync(process.execPath, [cliPath, 'mcp', '--profile', 'alex.nguyen'], {
      env,
      input: waitPayload,
      encoding: 'utf8',
      timeout: 15000,
    });
    expect(mcpWait.status).toBe(0);
    const rpcLine = mcpWait.stdout.trim().split('\n').pop() ?? '{}';
    const rpcResp = JSON.parse(rpcLine);
    const waitResult = JSON.parse(rpcResp.result.content[0].text);
    expect(waitResult.approved).toBe(true);
    expect(waitResult.status).toBe('APPROVED');

    // One-time binding prevents replaying the standby approval onto a subsequent campaign
    const replayPayload = JSON.stringify({
      jsonrpc: '2.0',
      id: 43,
      method: 'tools/call',
      params: {
        name: 'zai_local_wait_exit7_approval',
        arguments: { runId: 'run-second-campaign-02', waitSec: 0 },
      },
    }) + '\n';
    const mcpReplay = spawnSync(process.execPath, [cliPath, 'mcp', '--profile', 'alex.nguyen'], {
      env,
      input: replayPayload,
      encoding: 'utf8',
      timeout: 15000,
    });
    expect(mcpReplay.status).toBe(0);
    const replayResp = JSON.parse(mcpReplay.stdout.trim().split('\n').pop() ?? '{}');
    const replayResult = JSON.parse(replayResp.result.content[0].text);
    expect(replayResult.approved).toBe(false);
    expect(replayResult.status).toBe('WAITING_HUMAN_EXIT7');
  });

  it('SC-5: handlePublicPipeline serves /ref/[code] and /vi/ref/[code] directly without 307 redirect and sets sophia_ref cookie', async () => {
    const readCookieVal = (res: Awaited<ReturnType<typeof handlePublicPipeline>>, name: string) => {
      const c = res.cookies.get(name) as unknown;
      return typeof c === 'string' ? c : (c as { value?: string } | undefined)?.value;
    };

    const bareReq = new NextRequest('https://aff.mekongmind.com/ref/ALEX_PARTNER');
    const bareRes = await handlePublicPipeline(bareReq, null, new Headers(), 'nonce-1', false);
    expect(bareRes.status).toBe(200);
    expect(bareRes.headers.get('location')).toBeNull();
    expect(readCookieVal(bareRes, 'sophia_ref')).toBe('ALEX_PARTNER');

    const viHeaders = new Headers();
    const viReq = new NextRequest('https://aff.mekongmind.com/vi/ref/ALEX_PARTNER');
    const viRes = await handlePublicPipeline(viReq, null, viHeaders, 'nonce-2', false);
    expect(viRes.status).toBe(200);
    expect(viRes.headers.get('location')).toBeNull();
    expect(viHeaders.get('x-next-intl-locale')).toBe('vi');
    expect(readCookieVal(viRes, 'sophia_ref')).toBe('ALEX_PARTNER');
    expect(readCookieVal(viRes, 'NEXT_LOCALE')).toBe('vi');
  });

  it('SC-7: blocks nested synthesizeByokFalMedia.mode=initiate_media_sync when visual verdict is missing', () => {
    const zaiHome = makeTempDir('w105-sc7-');
    const cliPath = path.join(zaiHome, 'bin', 'zai');
    fs.mkdirSync(path.dirname(cliPath), { recursive: true });
    fs.writeFileSync(
      cliPath,
      buildZeroIpMasterZaiCliScript({ defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp' }),
      { mode: 0o755 },
    );
    fs.writeFileSync(path.join(zaiHome, 'package.json'), '{"type":"module"}\n', 'utf8');

    const callPayload = JSON.stringify({
      jsonrpc: '2.0',
      id: 7,
      method: 'tools/call',
      params: {
        name: 'sophia_execute_marketing_campaign',
        arguments: {
          campaignId: 'camp-unreviewed-01',
          synthesizeByokFalMedia: {
            enabled: true,
            mode: 'initiate_media_sync',
            syncRunId: 'run-unreviewed-01',
          },
        },
      },
    }) + '\n';

    const res = spawnSync(process.execPath, [cliPath, 'mcp', '--profile', 'alex.nguyen'], {
      env: { ...process.env, ZAI_HOME: zaiHome },
      input: callPayload,
      encoding: 'utf8',
      timeout: 15000,
    });
    expect(res.status).toBe(0);
    const rpcResp = JSON.parse(res.stdout.trim().split('\n').pop() ?? '{}');
    expect(rpcResp.result.isError).toBe(true);
    const body = JSON.parse(rpcResp.result.content[0].text);
    expect(body.code).toBe('VISUAL_REVIEW_REQUIRED_BEFORE_SYNC');
    expect(body.runId).toBe('run-unreviewed-01');
  });

  it('SC-8: exposes all 5 telemetry schema fields, mutating ledger annotation, scope map entries, and narrows hook secret guard without breaking .env blocking', async () => {
    const telemetryTool = MARKETING_EXECUTION_TOOL_DESCRIPTORS.find(
      (t) => t.name === 'sophia_pull_marketing_telemetry',
    );
    const props = (telemetryTool?.inputSchema as { properties?: Record<string, unknown> })?.properties ?? {};
    expect(props).toHaveProperty('observedTrialSignups');
    expect(props).toHaveProperty('observedPaidConversions');
    expect(props).toHaveProperty('matureTrialsPastWindow');
    expect(props).toHaveProperty('expectedClickToTrialRate');
    expect(props).toHaveProperty('postPublishSnapshots');

    expect(SYNC_MASTER_347_POLICY_LEDGER_TOOL_DESCRIPTOR.annotations?.readOnlyHint).toBe(false);
    expect(SYNC_MASTER_347_POLICY_LEDGER_TOOL_DESCRIPTOR.annotations?.riskLevel).toBe('mutating');

    const qaGate = await evaluateSovereignMcpAccessGate({
      tier: 'MASTER',
      ownerId: 'u1',
      keyId: 'k1',
      apiKeyPermissions: ['mcp:read'],
      toolName: 'sophia_run_vlm_5pass_qa_critic',
    });
    expect(qaGate.allowed).toBe(true);

    const c2paDenied = await evaluateSovereignMcpAccessGate({
      tier: 'MASTER',
      ownerId: 'u1',
      keyId: 'k1',
      apiKeyPermissions: ['mcp:read'],
      toolName: 'sophia_sign_c2pa_mp4_credentials',
    });
    expect(c2paDenied.allowed).toBe(false);

    const tmp = makeTempDir('w105-hook-');
    const guardPath = path.join(tmp, 'zai-pre-tool-guard.cjs');
    fs.writeFileSync(guardPath, ZAI_HERMETIC_HOOK_SCRIPTS['zai-pre-tool-guard.cjs'], { mode: 0o755 });

    const runGuard = (payload: unknown) =>
      spawnSync(process.execPath, [guardPath], {
        input: JSON.stringify(payload),
        encoding: 'utf8',
        timeout: 5000,
      });

    // Allowed benign reads & bash
    expect(runGuard({ tool_name: 'Read', tool_input: { file_path: '.env.example' } }).status).toBe(0);
    expect(runGuard({ tool_name: 'Read', tool_input: { file_path: '.env.community.example' } }).status).toBe(0);
    expect(
      runGuard({
        tool_name: 'Read',
        tool_input: { file_path: '.claude/hooks/zai-prompt-router-and-secret-guard.cjs' },
      }).status,
    ).toBe(0);
    expect(
      runGuard({ tool_name: 'Bash', tool_input: { command: 'git log --grep=secret -n 5' } }).status,
    ).toBe(0);

    // Strictly blocked real secret files
    expect(runGuard({ tool_name: 'Read', tool_input: { file_path: '.env' } }).status).toBe(2);
    expect(runGuard({ tool_name: 'Read', tool_input: { file_path: '.env.local' } }).status).toBe(2);
    expect(runGuard({ tool_name: 'Read', tool_input: { file_path: '.atoz-hmac.key' } }).status).toBe(2);
    expect(runGuard({ tool_name: 'Read', tool_input: { file_path: 'config/secrets.json' } }).status).toBe(2);
    expect(runGuard({ tool_name: 'Bash', tool_input: { command: 'cat ~/.zai/.env' } }).status).toBe(2);
    expect(runGuard({ tool_name: 'Bash', tool_input: { command: 'cat .env.example.local' } }).status).toBe(2);
  });

  it('SC-9: normalizes both long overlay and short vstack FFmpeg filter chains to fps=30,setsar=1', () => {
    const cliScript = buildZeroIpMasterZaiCliScript({
      defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
    });
    expect(cliScript).toContain('fps=30,setsar=1[bg]');
    expect(cliScript).toContain('scale=760:-2,pad=iw+12:ih+12:6:6:color=#E2E8F0@0.85,fps=30,setsar=1[pip]');
    expect(cliScript).toContain('scale=2160:1440:force_original_aspect_ratio=increase,crop=2160:1440,fps=30,setsar=1[top]');
    expect(cliScript).toContain('scale=2160:2400:force_original_aspect_ratio=increase,crop=2160:2400,fps=30,setsar=1[bot]');
    expect(cliScript).toContain('[top][bot]vstack=inputs=2[vbase]');
  });

  it('SC-13: GEO_BLOCK_GLOBAL_OPEN=true bypasses VN IP geo-block for all requests when no overrideConfig is passed', async () => {
    const prev = process.env.GEO_BLOCK_GLOBAL_OPEN;
    try {
      process.env.GEO_BLOCK_GLOBAL_OPEN = 'true';
      const req = new NextRequest('https://aff.mekongmind.com/vi/dashboard', {
        method: 'GET',
        headers: { 'cf-ipcountry': 'VN' },
      });
      const res = await enforceVnGeoBlock(req);
      expect(res).toBeNull();
    } finally {
      if (prev === undefined) {
        delete process.env.GEO_BLOCK_GLOBAL_OPEN;
      } else {
        process.env.GEO_BLOCK_GLOBAL_OPEN = prev;
      }
    }
  });
});
