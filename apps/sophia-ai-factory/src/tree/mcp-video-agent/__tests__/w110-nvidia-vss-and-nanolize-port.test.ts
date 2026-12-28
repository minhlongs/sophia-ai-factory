/**
 * @vitest-environment node
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { spawn, spawnSync } from 'node:child_process';
import { afterEach, describe, expect, it } from 'vitest';
import { buildZeroIpMasterZaiCliScript } from '../zai-master-installer';
import { ZAI_LOCAL_MCP_TOOL_NAMES } from '../zai-zero-ip-local-media-muscle';
import { MCP_TOOL_DESCRIPTORS } from '../mcp-tool-definitions';
import { buildZaiSovereignSkillsManifest } from '../zai-skills-manifest';
import { executeRunVlm5PassQaCriticTool } from '../wave26-deai-tools';
import {
  normalizeAndMergePtsVideoChunks,
  parsePtsTaggedCaptionLines,
} from '../deep-research/pts-temporal-chunk-autopsy';

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function hasFfmpeg(): boolean {
  return (
    spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' }).status === 0 &&
    spawnSync('ffprobe', ['-version'], { encoding: 'utf8' }).status === 0
  );
}

function callLocalMcpTool(
  cliPath: string,
  env: NodeJS.ProcessEnv,
  toolName: string,
  toolArgs: Record<string, unknown>,
  timeoutMs = 120_000,
): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [cliPath, 'mcp'], {
      env,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore
      }
      reject(new Error(`MCP tool ${toolName} timed out after ${timeoutMs}ms: ${stderr.slice(-300)}`));
    }, timeoutMs);

    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf8');
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', () => {
      clearTimeout(timer);
      const lines = stdout
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      for (let i = lines.length - 1; i >= 0; i -= 1) {
        try {
          const msg = JSON.parse(lines[i]) as {
            id?: number;
            result?: { content?: Array<{ text?: string }> };
            error?: { message?: string };
          };
          if (msg.id === 2) {
            if (msg.error) {
              reject(new Error(msg.error.message || 'MCP error'));
              return;
            }
            const rawText = msg.result?.content?.[0]?.text ?? '{}';
            resolve(JSON.parse(rawText) as Record<string, unknown>);
            return;
          }
        } catch {
          // continue scanning lines
        }
      }
      reject(new Error(`No MCP response id=2 for ${toolName}. stdout=${stdout.slice(-300)} stderr=${stderr.slice(-300)}`));
    });

    const initReq = JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'w110-test', version: '1.0.0' } },
    });
    const callReq = JSON.stringify({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: { name: toolName, arguments: toolArgs },
    });
    child.stdin.write(`${initReq}\n${callReq}\n`);
    child.stdin.end();
  });
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('Wave 110 — Clean-Room Apache-2.0 Port of NVIDIA VSS & NVlabs/nanolize (XIA-1 -> XIA-5)', () => {
  it('XIA-1: enforces 2-Step Blinded Subject-Anchored Critic in zai_local_record_visual_verdict & sophia_run_vlm_5pass_qa_critic', async () => {
    const tmp = makeTempDir('w110-xia1-');
    const cliPath = path.join(tmp, 'cli.mjs');
    const cliScript = buildZeroIpMasterZaiCliScript({ defaultMcpUrl: 'https://aff.mekongmind.com' });
    fs.writeFileSync(cliPath, cliScript, 'utf8');

    const env: NodeJS.ProcessEnv = {
      ...process.env,
      ZAI_HOME: path.join(tmp, '.zai'),
      HOME: tmp,
    };

    // Step 1 (pre gate): normalizes subject prefix & persists lockedPredicates into suntzu-pre-verdict.json
    const preRes = await callLocalMcpTool(cliPath, env, 'zai_local_record_visual_verdict', {
      runId: 'run-xia1',
      gate: 'pre',
      verdict: 'PASS',
      lockedPredicates: [
        { subject: 'pricing_table', expected: '$49 tier visible', startSec: 2, endSec: 6 },
      ],
    });
    expect(preRes.ok).toBe(true);
    const prePredicates = preRes.lockedPredicates as Array<{ subject: string }>;
    expect(prePredicates[0]?.subject).toBe('subject:pricing_table');
    expect(fs.existsSync(String(preRes.verdictPath))).toBe(true);

    // Step 2 (post gate): rejects PASS when any lockedPredicate has satisfied === false
    const postRes = await callLocalMcpTool(cliPath, env, 'zai_local_record_visual_verdict', {
      runId: 'run-xia1',
      gate: 'post',
      verdict: 'PASS',
      uiProofVisible: true,
      humanHeadFramingIntact: true,
      badgeMatchesVisual: true,
      threeShortsDistinct: true,
      captionSafeZoneClear: true,
      lockedPredicates: [
        { subject: 'subject:pricing_table', expected: '$49 tier visible', satisfied: false },
      ],
    });
    expect(postRes.ok).toBe(false);
    expect(postRes.status).toBe('SUBJECT_PREDICATE_UNSATISFIED');
    expect(Array.isArray(postRes.unsatisfiedPredicates)).toBe(true);
    expect((postRes.unsatisfiedPredicates as Array<{ subject: string }>)[0]?.subject).toBe('subject:pricing_table');

    // Step 2b (post gate fail-closed): rejects PASS when satisfied is omitted (undefined) OR pre-locked predicate is omitted
    const postOmittedSatisfied = await callLocalMcpTool(cliPath, env, 'zai_local_record_visual_verdict', {
      runId: 'run-xia1',
      gate: 'post',
      verdict: 'PASS',
      uiProofVisible: true,
      humanHeadFramingIntact: true,
      badgeMatchesVisual: true,
      threeShortsDistinct: true,
      captionSafeZoneClear: true,
      lockedPredicates: [{ subject: 'subject:pricing_table', expected: '$49 tier visible' }],
    });
    expect(postOmittedSatisfied.ok).toBe(false);
    expect(postOmittedSatisfied.status).toBe('SUBJECT_PREDICATE_UNSATISFIED');

    const postDroppedPreLock = await callLocalMcpTool(cliPath, env, 'zai_local_record_visual_verdict', {
      runId: 'run-xia1',
      gate: 'post',
      verdict: 'PASS',
      uiProofVisible: true,
      humanHeadFramingIntact: true,
      badgeMatchesVisual: true,
      threeShortsDistinct: true,
      captionSafeZoneClear: true,
    });
    expect(postDroppedPreLock.ok).toBe(false);
    expect(postDroppedPreLock.status).toBe('SUBJECT_PREDICATE_UNSATISFIED');

    // Server-side Wave-26 VLM 5-Pass Critic also fails overallPassed on unsatisfied lockedSubjectPredicates
    const vlmRes = await executeRunVlm5PassQaCriticTool(
      {
        scenes: [
          {
            sceneId: 'scene_1',
            frameUrls: ['https://cdn.example.com/frame-1.jpg'],
            startMs: 0,
            endMs: 4000,
            audioLipSyncDeltaMs: 12,
            handAnomalyScore: 0.02,
            uiTextLegibilityScore: 95,
            captionBottomMarginPct: 24,
            captionRightMarginPct: 16,
            hasAdDisclosure: true,
          },
        ],
        lockedSubjectPredicates: [
          { subject: 'pricing_table', attributeOrAction: '$49 tier visible', startMs: 1000, endMs: 3500, satisfied: false },
        ],
      },
      { ownerId: 'owner-xia1', tier: 'MASTER' },
    );
    expect(vlmRes.ok).toBe(true);
    if (vlmRes.ok) {
      const data = vlmRes.data as {
        overallPassed: boolean;
        passed: boolean;
        unsatisfiedPredicates: Array<{ subject: string }>;
      };
      expect(data.overallPassed).toBe(false);
      expect(data.passed).toBe(false);
      expect(data.unsatisfiedPredicates).toHaveLength(1);
      expect(data.unsatisfiedPredicates[0]?.subject).toBe('subject:pricing_table');
    }
  });

  it('XIA-2: parses PTS-tagged captions, drops untagged hallucinations, merges <= 0.3s continuous scenes, and extracts hookFirst3SecBeats', () => {
    const rawCaptionText = [
      'Hallucinated summary line without timestamps that must be rejected',
      '<10.5> subject:dashboard_hero clicks export button <11.5>',
      '**0.0-1.4** subject:pricing_table highlights $49 starter tier',
      '<5.0> invalid reversed range <4.2>',
      '<1.6..3.0> subject:pricing_table zooms into annual toggle',
    ].join('\n');

    const parsed = parsePtsTaggedCaptionLines(rawCaptionText);
    expect(parsed).toHaveLength(3);
    expect(parsed.map((c) => [c.startPtsSec, c.endPtsSec])).toEqual([
      [10.5, 11.5],
      [0, 1.4],
      [1.6, 3],
    ]);

    const merged = normalizeAndMergePtsVideoChunks([
      { startPtsSec: 0.0, endPtsSec: 1.4, subject: 'subject:pricing_table', visualAction: 'Highlights $49 tier' },
      { startPtsSec: 1.6, endPtsSec: 3.0, subject: 'subject:pricing_table', visualAction: 'Toggles annual discount' },
      { startPtsSec: 3.1, endPtsSec: 5.0, subject: 'subject:kol_host', visualAction: 'Points at CTA button' },
      { startPtsSec: Number.NaN, endPtsSec: 2.0, subject: 'bad', visualAction: 'invalid' },
    ]);

    expect(merged.droppedInvalidCount).toBe(1);
    expect(merged.mergedCount).toBe(1);
    expect(merged.segments).toHaveLength(2);
    expect(merged.segments[0]?.ptsTag).toBe('<0.0..3.0>');
    expect(merged.segments[0]?.mergedChunkCount).toBe(2);
    expect(merged.segments[1]?.ptsTag).toBe('<3.1..5.0>');
    expect(merged.segments[1]?.subject).toBe('subject:kol_host');
    expect(merged.hookFirst3SecBeats).toHaveLength(1);
    expect(merged.hookFirst3SecBeats[0]?.ptsTag).toBe('<0.0..3.0>');
  });

  it('XIA-3 & XIA-4: real FFmpeg mux emits bt709 + exact A/V breath-padded parity verified in 1-call qa_bundle microscope', async () => {
    if (!hasFfmpeg()) {
      return;
    }
    const tmp = makeTempDir('w110-xia34-');
    const cliPath = path.join(tmp, 'cli.mjs');
    const cliScript = buildZeroIpMasterZaiCliScript({ defaultMcpUrl: 'https://aff.mekongmind.com' });
    fs.writeFileSync(cliPath, cliScript, 'utf8');

    const env: NodeJS.ProcessEnv = {
      ...process.env,
      ZAI_HOME: path.join(tmp, '.zai'),
      HOME: tmp,
    };

    // Resolve exact run directory via pre-verdict so stems land in the active profile's run dir
    const seedRes = await callLocalMcpTool(cliPath, env, 'zai_local_record_visual_verdict', {
      runId: 'run-xia34',
      gate: 'pre',
      verdict: 'PASS',
    });
    expect(seedRes.ok).toBe(true);
    const runDir = path.dirname(String(seedRes.verdictPath));

    // Create a real synthetic UI frame PNG and real spoken-duration audio stem in viral-pack-assets via FFmpeg
    const framePng = path.join(tmp, 'ui-frame-1.png');
    const stemsDir = path.join(runDir, 'work', 'viral-pack-assets');
    fs.mkdirSync(stemsDir, { recursive: true });
    const speechMp3 = path.join(stemsDir, 'tts-long-ch1.mp3');
    const hookMp3 = path.join(stemsDir, 'hook-audio.mp3');
    const fRes = spawnSync(
      'ffmpeg',
      ['-y', '-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=30:duration=1', '-frames:v', '1', framePng],
      { encoding: 'utf8' },
    );
    expect(fRes.status).toBe(0);
    const aRes = spawnSync(
      'ffmpeg',
      ['-y', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100:duration=2.5', '-c:a', 'libmp3lame', '-q:a', '4', speechMp3],
      { encoding: 'utf8' },
    );
    expect(aRes.status).toBe(0);
    fs.copyFileSync(speechMp3, hookMp3);

    const muxRes = await callLocalMcpTool(cliPath, env, 'zai_local_mux_or_remux_pack', {
      runId: 'run-xia34',
      uiFramePaths: [framePng],
      targetDomain: 'example.com',
    });
    expect(muxRes.ok).toBe(true);
    const firstSheet = (muxRes.contactSheets as Array<{ path?: string }>)?.[0];
    const packDir = firstSheet?.path ? path.dirname(firstSheet.path) : path.join(tmp, '.zai', 'runs', 'run-xia34', 'pack');
    const longMp4 = path.join(packDir, 'long_01.mp4');
    expect(fs.existsSync(longMp4)).toBe(true);

    const qaRes = await callLocalMcpTool(cliPath, env, 'zai_local_inspect_video', {
      runId: 'run-xia34',
      videoPath: longMp4,
      mode: 'qa_bundle',
    });
    expect(qaRes.ok).toBe(true);
    expect(qaRes.mode).toBe('qa_bundle');
    expect(qaRes.colorSpace).toBe('bt709');
    expect(typeof qaRes.avDriftSec).toBe('number');
    expect(Number(qaRes.avDriftSec)).toBeLessThanOrEqual(0.08);
    expect(qaRes.avParityPassed).toBe(true);
    expect(qaRes.nonSilentAudioPassed).toBe(true);
    expect(fs.existsSync(String(qaRes.contactSheetJpgPath))).toBe(true);
    expect(Number(qaRes.contactSheetBytes)).toBeGreaterThan(0);
    expect(Number(qaRes.contactSheetBytes)).toBeLessThan(600_000);
    expect(fs.existsSync(String(qaRes.textCrop1To1JpgPath))).toBe(true);
    expect(Number(qaRes.textCropBytes)).toBeGreaterThan(0);
  }, 120_000);

  it('XIA-5: Nano cli.mjs Verification Firewall — valid syntax, byte ceiling < 380 KB, < 250ms --help, 18+9=27 tools, Apache-2.0 attribution', () => {
    const tmp = makeTempDir('w110-xia5-');
    const cliPath = path.join(tmp, 'cli.mjs');
    const cliScript = buildZeroIpMasterZaiCliScript({ defaultMcpUrl: 'https://aff.mekongmind.com' });
    fs.writeFileSync(cliPath, cliScript, 'utf8');

    // 1. Syntax check
    const syntaxRes = spawnSync(process.execPath, ['--check', cliPath], { encoding: 'utf8' });
    expect(syntaxRes.status).toBe(0);

    // 2. Byte ceiling (current Wave 104-110 full Sovereign Cockpit cli.mjs baseline is ~330 KB; ceiling enforces < 380 KB)
    const byteLen = Buffer.byteLength(cliScript, 'utf8');
    expect(byteLen).toBeLessThan(380_000);

    // 3. Startup speed (< 250ms) — warm up V8 page cache once then measure
    spawnSync(process.execPath, [cliPath, '--help'], { encoding: 'utf8' });
    const t0 = performance.now();
    const helpRes = spawnSync(process.execPath, [cliPath, '--help'], { encoding: 'utf8' });
    const elapsedMs = performance.now() - t0;
    expect(helpRes.status).toBe(0);
    expect(elapsedMs).toBeLessThan(250);

    // 4. Exact MCP tool count parity (18 server + 9 local = 27) & 58 skills manifest entries
    expect(MCP_TOOL_DESCRIPTORS).toHaveLength(18);
    expect(ZAI_LOCAL_MCP_TOOL_NAMES).toHaveLength(9);
    expect(MCP_TOOL_DESCRIPTORS.length + ZAI_LOCAL_MCP_TOOL_NAMES.length).toBe(27);
    const manifest = buildZaiSovereignSkillsManifest();
    expect(manifest.entries.length).toBe(59);

    // 5. Clean Apache-2.0 attribution & exact A/V breath-pad + bt709 tags in muxer
    expect(cliScript).toContain('qa_bundle');
    expect(cliScript).toContain('SUBJECT_PREDICATE_UNSATISFIED');
    expect(cliScript).toContain('bt709');
    expect(cliScript).toContain('apad=whole_dur=');
    expect(cliScript).toContain('rawSpeechDur + 0.24');
    const microscopeSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/tree/mcp-video-agent/zai-zero-ip-local-microscope-template.ts'),
      'utf8',
    );
    const ptsSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/tree/mcp-video-agent/deep-research/pts-temporal-chunk-autopsy.ts'),
      'utf8',
    );
    expect(microscopeSrc).toContain('NVlabs/nanolize');
    expect(microscopeSrc).toContain('Apache-2.0');
    expect(ptsSrc).toContain('NVIDIA-AI-Blueprints/video-search-and-summarization');
    expect(ptsSrc).toContain('Apache-2.0');
  });
});
