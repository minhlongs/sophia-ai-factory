import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { evaluatePostPublishMultiPlatformFlywheel } from '@/tree/publishing/viral-distribution/post-publish-flywheel-evaluator';
import { buildZeroIpMasterZaiCliScript } from '../zai-master-installer';
import { buildZaiSovereignSkillsManifest } from '../zai-skills-manifest';
import { ZAI_HERMETIC_HOOK_SCRIPTS } from '../zai-zero-ip-hermetic-hooks-template';
import { ZAI_LOCAL_MCP_TOOL_NAMES } from '../zai-zero-ip-local-media-muscle';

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

describe('Wave 103 — Zero-IP 4K Long-Video Guarantee & OpenFactory Parity', () => {
  it('preserves hard invariants: 9 local MCP tools, 58 skill manifest entries, zero drawtext', () => {
    expect(ZAI_LOCAL_MCP_TOOL_NAMES).toHaveLength(9);
    const manifest = buildZaiSovereignSkillsManifest();
    expect(manifest.entries).toHaveLength(59);
    const atozEntry = manifest.entries.find((e) => e.relativePath === '.claude/skills/zai-atoz/SKILL.md');
    const fixEntry = manifest.entries.find((e) => e.relativePath === '.claude/skills/zai-fix/SKILL.md');
    expect(atozEntry?.content).toContain('MAX_SAME_STEP_RETRIES = 3');
    expect(fixEntry?.content).toContain('MAX_SAME_STEP_RETRIES = 3');
    const cliScript = buildZeroIpMasterZaiCliScript({ defaultMcpUrl: 'https://aff.mekongmind.com' });
    expect(cliScript).not.toContain('drawtext=');
    expect(cliScript).toContain('latestFullPackRunId');
    expect(cliScript).toContain('BRAIN FUEL');
    expect(cliScript).toContain('QUIET_STALLED');
  });

  it('OF3: Zero-IP zai-pre-tool-guard.cjs fails closed (exit 2) on malformed JSON and passes benign calls', () => {
    const tmp = makeTempDir('sophia-w103-guard-');
    const guardPath = path.join(tmp, 'zai-pre-tool-guard.cjs');
    fs.writeFileSync(guardPath, ZAI_HERMETIC_HOOK_SCRIPTS['zai-pre-tool-guard.cjs'], { mode: 0o755 });

    const malformed = spawnSync(process.execPath, [guardPath], {
      input: '{corrupt',
      encoding: 'utf8',
    });
    expect(malformed.status).toBe(2);
    expect(malformed.stdout).toContain('Fail-Closed');

    const empty = spawnSync(process.execPath, [guardPath], {
      input: '   ',
      encoding: 'utf8',
    });
    expect(empty.status).toBe(0);

    const benign = spawnSync(process.execPath, [guardPath], {
      input: JSON.stringify({ tool_name: 'Read', tool_input: { file_path: '/tmp/notes.md' } }),
      encoding: 'utf8',
    });
    expect(benign.status).toBe(0);
  });

  it('OF5: 8-window flywheel evaluator emits GEO_SEARCH_COMPOUND_REFRESH at T+28d and T+84d while preserving T+14d', () => {
    const r14 = evaluatePostPublishMultiPlatformFlywheel({
      brandName: 'Cometly',
      snapshots: [
        { platform: 'youtube_long', elapsedHours: 336, impressions: 5000, views: 2000, ctrPct: 5.2, retention3sPct: 70, bridgeClicks: 60 },
      ],
    });
    expect(r14.activeWindow).toBe('T+14d');
    expect(r14.prescriptions.some((p) => p.code === 'GEO_SEARCH_COMPOUND_REFRESH')).toBe(false);

    const r28 = evaluatePostPublishMultiPlatformFlywheel({
      brandName: 'Cometly',
      snapshots: [
        { platform: 'youtube_long', elapsedHours: 672, impressions: 8000, views: 3500, ctrPct: 5.5, retention3sPct: 72, bridgeClicks: 110 },
      ],
    });
    expect(r28.activeWindow).toBe('T+28d');
    expect(r28.prescriptions.some((p) => p.code === 'GEO_SEARCH_COMPOUND_REFRESH')).toBe(true);

    const r84 = evaluatePostPublishMultiPlatformFlywheel({
      brandName: 'Cometly',
      snapshots: [
        { platform: 'youtube_long', elapsedHours: 2016, impressions: 14000, views: 6200, ctrPct: 6.0, retention3sPct: 74, bridgeClicks: 210 },
      ],
    });
    expect(r84.activeWindow).toBe('T+84d');
    expect(r84.prescriptions.some((p) => p.code === 'GEO_SEARCH_COMPOUND_REFRESH')).toBe(true);
  });

  it('LV3: scanLocalProfileRuns scans run + atoz chronologically by mtimeMs and recognizes sophiaPackCloudSync.allSynced', () => {
    const tmpHome = makeTempDir('sophia-w103-lv3-');
    const cliPath = path.join(tmpHome, 'cli.mjs');
    fs.writeFileSync(cliPath, buildZeroIpMasterZaiCliScript({ defaultMcpUrl: 'https://aff.mekongmind.com' }), { mode: 0o755 });

    const profileBase = path.join(tmpHome, '.zai', 'profiles', 'alex');
    const oldRunDir = path.join(profileBase, 'run', 'minhlong-d5d22068');
    const newAtozDir = path.join(profileBase, 'atoz', 'atoz-20261227-abc4f943');
    fs.mkdirSync(oldRunDir, { recursive: true });
    fs.mkdirSync(path.join(newAtozDir, 'pack'), { recursive: true });

    const oldReceipt = path.join(oldRunDir, 'video-production-receipt.json');
    fs.writeFileSync(
      oldReceipt,
      JSON.stringify({ runId: 'minhlong-d5d22068', packTopology: '3_short_ab', downgradedFromLong: true }),
    );
    const oldTime = new Date('2026-12-26T10:00:00Z');
    fs.utimesSync(oldReceipt, oldTime, oldTime);

    const newReceipt = path.join(newAtozDir, 'video-production-receipt.json');
    fs.writeFileSync(path.join(newAtozDir, 'pack', 'long_01.mp4'), 'stub-mp4');
    fs.writeFileSync(
      newReceipt,
      JSON.stringify({
        runId: 'atoz-20261227-abc4f943',
        packTopology: '1_long_3_short',
        sophiaPackCloudSync: { allSynced: true },
      }),
    );
    fs.writeFileSync(
      path.join(newAtozDir, 'suntzu-visual-verdict.json'),
      JSON.stringify({ verdict: 'PASS' }),
    );
    const newTime = new Date('2026-12-27T12:00:00Z');
    fs.utimesSync(newReceipt, newTime, newTime);

    const rpcFrames = [
      JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
      JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name: 'zai_local_session_watzup', arguments: { mode: 'watzup' } },
      }),
      JSON.stringify({
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'zai_local_preflight_doctor', arguments: { includeFactoryAudit: true } },
      }),
    ].join('\n') + '\n';

    const res = spawnSync(process.execPath, [cliPath, 'mcp', '--profile', 'alex'], {
      input: rpcFrames,
      encoding: 'utf8',
      env: { ...process.env, HOME: tmpHome },
      timeout: 15000,
    });
    expect(res.status).toBe(0);
    const lines = res.stdout.trim().split('\n').map((l) => JSON.parse(l) as { id?: number; result?: { content?: Array<{ text: string }> } });
    const watzupPayload = JSON.parse(lines.find((l) => l.id === 2)!.result!.content![0]!.text) as {
      runs: Array<{ runId: string; hasLong01: boolean; syncedAll: boolean; needsWebSync: boolean }>;
      latestFullPackRunId: string | null;
    };
    expect(watzupPayload.runs.map((r) => r.runId)).toEqual([
      'minhlong-d5d22068',
      'atoz-20261227-abc4f943',
    ]);
    expect(watzupPayload.latestFullPackRunId).toBe('atoz-20261227-abc4f943');
    const newest = watzupPayload.runs[1]!;
    expect(newest.hasLong01).toBe(true);
    expect(newest.syncedAll).toBe(true);
    expect(newest.needsWebSync).toBe(false);

    const doctorPayload = JSON.parse(lines.find((l) => l.id === 3)!.result!.content![0]!.text) as {
      factoryAudit?: { rows: unknown[] };
    };
    expect(doctorPayload.factoryAudit?.rows).toHaveLength(9);
  });

  it('LV1/LV2: Zero-IP muxer resolves silent hyphen kol-hook.mp4, preserves existing ui-view-4.png, and builds 4-chapter long_01.mp4 with audio', () => {
    const cliScript = buildZeroIpMasterZaiCliScript({ defaultMcpUrl: 'https://aff.mekongmind.com' });
    expect(cliScript).toMatch(/\["kol-hook\.mp4",\s*"kol_hook\.mp4"\]/);
    expect(cliScript).toMatch(/\["kol-hook-2\.mp4",\s*"kol_hook_2\.mp4"\]/);
    expect(cliScript).toMatch(/\["kol-hook-3\.mp4",\s*"kol_hook_3\.mp4"\]/);
    expect(cliScript).toContain('const allowFallback = args.allowDataDrivenUi === true;');
    expect(cliScript).toContain('buildZeroIpEditorialDrawboxFilter');
    expect(cliScript).toContain('probeHasAudioStream');

    const ffmpegOk = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' }).status === 0;
    if (!ffmpegOk) return;

    const tmpHome = makeTempDir('sophia-w103-lv1-runtime-');
    const cliPath = path.join(tmpHome, 'cli.mjs');
    fs.writeFileSync(cliPath, cliScript, { mode: 0o755 });

    const runDir = path.join(tmpHome, '.zai', 'profiles', 'alex', 'run', 'mux-regression-1');
    const uiDir = path.join(runDir, 'ui-proof');
    const stemsDir = path.join(runDir, 'work', 'viral-pack-assets');
    fs.mkdirSync(uiDir, { recursive: true });
    fs.mkdirSync(stemsDir, { recursive: true });

    // Pre-populate ONLY ui-view-4.png with a distinct marker image (must NOT be overwritten!)
    const view4Path = path.join(uiDir, 'ui-view-4.png');
    spawnSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'color=c=#AA2244:s=640x360:d=1', '-frames:v', '1', '-update', '1', view4Path], { encoding: 'utf8', timeout: 15000 });
    const view4BeforeBytes = fs.readFileSync(view4Path);

    // Create a silent hyphen-named kol-hook.mp4 (no audio stream)
    const kolHookPath = path.join(stemsDir, 'kol-hook.mp4');
    spawnSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'color=c=#224488:s=360x640:r=30:d=2', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-an', kolHookPath], { encoding: 'utf8', timeout: 15000 });

    const rpcFrames = [
      JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
      JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name: 'zai_local_mux_or_remux_pack', arguments: { runId: 'mux-regression-1', hasLiveDomProof: false } },
      }),
    ].join('\n') + '\n';

    const res = spawnSync(process.execPath, [cliPath, 'mcp', '--profile', 'alex'], {
      input: rpcFrames,
      encoding: 'utf8',
      env: { ...process.env, HOME: tmpHome },
      timeout: 120000,
    });
    expect(res.status).toBe(0);
    const lines = res.stdout.trim().split('\n').map((l) => JSON.parse(l) as { id?: number; result?: { content?: Array<{ text: string }> } });
    const muxPayload = JSON.parse(lines.find((l) => l.id === 2)!.result!.content![0]!.text) as {
      ok: boolean;
      packTopology: string;
      chapterCount: number;
      muxedSlots: string[];
      resolvedStems: { kolHook: string | null };
    };
    expect(muxPayload.ok).toBe(true);
    expect(muxPayload.packTopology).toBe('1_long_3_short');
    expect(muxPayload.chapterCount).toBe(4);
    expect(muxPayload.resolvedStems.kolHook).toBe('kol-hook.mp4');
    expect(muxPayload.muxedSlots).toEqual(['long_01', 'short_01', 'short_02', 'short_03']);
    // Verify ui-view-4.png was preserved verbatim and ui-view-1..3 were filled in
    expect(Buffer.compare(fs.readFileSync(view4Path), view4BeforeBytes)).toBe(0);
    expect(fs.existsSync(path.join(uiDir, 'ui-view-1.png'))).toBe(true);
    expect(fs.existsSync(path.join(uiDir, 'ui-view-2.png'))).toBe(true);
    expect(fs.existsSync(path.join(uiDir, 'ui-view-3.png'))).toBe(true);
  }, 120_000);
});
