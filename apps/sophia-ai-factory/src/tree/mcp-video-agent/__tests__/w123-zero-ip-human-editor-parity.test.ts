import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { buildZeroIpMasterZaiCliScript } from '../zai-master-installer';

const tmpDirs: string[] = [];

function hasFfmpeg(): boolean {
  return spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0;
}

function makeTmpDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tmpDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tmpDirs.length > 0) {
    const dir = tmpDirs.pop()!;
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      // ignore cleanup error
    }
  }
});

describe('Wave 123 — Zero-IP cli.mjs Human-Editor & Suntzu Semantic Beat-Proof Parity', () => {
  const cliSource = buildZeroIpMasterZaiCliScript({
    defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
  });

  it('passes node --check, stays under byte budget, upgrades contact sheets to 960px 4x3, and removes mute-lip PiP looping', () => {
    const dir = makeTmpDir('w123-cli-syntax-');
    const cliPath = path.join(dir, 'cli.mjs');
    fs.writeFileSync(cliPath, cliSource, 'utf8');

    const check = spawnSync(process.execPath, ['--check', cliPath], { encoding: 'utf8' });
    expect(check.status).toBe(0);

    const bytes = Buffer.byteLength(cliSource, 'utf8');
    expect(bytes).toBeLessThan(380_000);

    expect(cliSource).toContain('scale=960:-2:flags=lanczos');
    expect(cliSource).not.toContain('scale=300:-2');
    expect(cliSource).toContain('clampAboveFooter');
    expect(cliSource).toContain('visibleDomTextSample');
    expect(cliSource).toContain('scene-beat-proof.json');
    expect(cliSource).toMatch(/chKolDur\s*>=\s*chDur\s*\*\s*0\.95/);
    expect(cliSource).toContain('STALE_CONTACT_SHEET_REJECTED');
    expect(cliSource).toContain('NON_MONOTONIC_STEP_ORDER_REJECTED');
    expect(cliSource).toContain('BLUEPRINT_COMPLIANCE_VIOLATION');
    expect(cliSource).toContain('SEMANTIC_BEAT_DOM_MISMATCH');
  });

  it('executes zai_local_record_visual_verdict in isolated cli.mjs and mechanically rejects stale sheets, reversed steps, zero-trial lies, and pricing DOM mismatches', () => {
    const dir = makeTmpDir('w123-cli-verdict-');
    const cliPath = path.join(dir, 'cli.mjs');
    fs.writeFileSync(cliPath, cliSource, 'utf8');

    const zaiHome = path.join(dir, 'zai-home');
    const runId = 'cometly-w123-zeroip';
    const runDir = path.join(zaiHome, 'profiles', 'default', 'run', runId);
    const packDir = path.join(runDir, 'pack');
    fs.mkdirSync(packDir, { recursive: true });

    // Create real 3s synthetic MP4 when ffmpeg is available (macOS); fall back to >1KB dummy MP4 on headless CI
    const longMp4 = path.join(packDir, 'long_01.mp4');
    const ffmpegAvailable = hasFfmpeg();
    if (ffmpegAvailable) {
      execFileSync(
        'ffmpeg',
        [
          '-y',
          '-f',
          'lavfi',
          '-i',
          'testsrc2=size=640x360:rate=30:duration=3',
          '-f',
          'lavfi',
          '-i',
          'sine=frequency=440:sample_rate=48000:duration=3',
          '-c:v',
          'libx264',
          '-pix_fmt',
          'yuv420p',
          '-preset',
          'ultrafast',
          '-c:a',
          'aac',
          '-ar',
          '48000',
          '-ac',
          '2',
          '-shortest',
          longMp4,
        ],
        { stdio: 'ignore' },
      );
    } else {
      fs.writeFileSync(longMp4, Buffer.alloc(4096, 0x41));
    }
    const sheetNames = [
      'long-01-all-scenes-grid.png',
      'short-01-all-scenes-grid.png',
      'short-02-all-scenes-grid.png',
      'short-03-all-scenes-grid.png',
    ];
    for (const s of sheetNames) {
      fs.writeFileSync(path.join(packDir, s), Buffer.alloc(2048, 0x89));
    }

    fs.writeFileSync(
      path.join(runDir, 'video-production-receipt.json'),
      JSON.stringify({ runId, uiSource: 'live_dom_screencast' }, null, 2),
      'utf8',
    );
    fs.writeFileSync(
      path.join(runDir, 'campaign-blueprint.json'),
      JSON.stringify(
        {
          freeTrialDays: 0,
          complianceGuardrails: {
            bannedClaims: ['C19: Henry autonomous multi-agent orchestration'],
          },
        },
        null,
        2,
      ),
      'utf8',
    );

    const callVerdict = (): Record<string, unknown> => {
      const reqs = [
        JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
        JSON.stringify({
          jsonrpc: '2.0',
          id: 2,
          method: 'tools/call',
          params: {
            name: 'zai_local_record_visual_verdict',
            arguments: {
              runId,
              verdict: 'PASS',
              rubric: {
                uiProofVisible: true,
                humanHeadFramingIntact: true,
                badgeMatchesVisual: true,
                threeShortsDistinct: true,
                captionSafeZoneClear: true,
              },
            },
          },
        }),
      ].join('\n');

      const out = execFileSync(process.execPath, [cliPath, 'mcp', '--profile', 'default'], {
        input: `${reqs}\n`,
        encoding: 'utf8',
        env: { ...process.env, ZAI_HOME: zaiHome },
        timeout: 15_000,
      });
      const lines = out.trim().split('\n').filter(Boolean);
      const last = JSON.parse(lines[lines.length - 1]!) as {
        result?: { content?: Array<{ text?: string }> };
      };
      return JSON.parse(last.result?.content?.[0]?.text ?? '{}') as Record<string, unknown>;
    };

    const writeBeats = (beats: unknown[]) =>
      fs.writeFileSync(
        path.join(packDir, 'scene-beat-proof.json'),
        JSON.stringify({ schema: 'zai.scene_beat_proof.v1', runId, beats }, null, 2),
        'utf8',
      );

    // 1. Stale contact sheet -> STALE_CONTACT_SHEET_REJECTED
    const mp4Mtime = fs.statSync(longMp4).mtimeMs / 1000;
    const longSheet = path.join(packDir, 'long-01-all-scenes-grid.png');
    fs.utimesSync(longSheet, mp4Mtime - 15, mp4Mtime - 15);
    expect(callVerdict().status).toBe('STALE_CONTACT_SHEET_REJECTED');

    // Refresh sheet mtime
    fs.utimesSync(longSheet, mp4Mtime + 2, mp4Mtime + 2);

    // 2. Reversed STEP 02 -> STEP 01 -> NON_MONOTONIC_STEP_ORDER_REJECTED
    writeBeats([
      { slotId: 'short_02', beatIndex: 0, badgeText: 'STEP 02 · SYNC', spokenTranscript: 'First step', sourceUrl: 'https://www.cometly.com/platform', visibleDomTextSample: 'Platform' },
      { slotId: 'short_02', beatIndex: 1, badgeText: 'STEP 01 · HERO', spokenTranscript: 'Second step', sourceUrl: 'https://www.cometly.com/', visibleDomTextSample: 'Hero' },
    ]);
    expect(callVerdict().status).toBe('NON_MONOTONIC_STEP_ORDER_REJECTED');

    // 3. Zero-trial lie -> BLUEPRINT_COMPLIANCE_VIOLATION
    writeBeats([
      { slotId: 'long_01', beatIndex: 0, badgeText: 'STEP 01 · INTRO', spokenTranscript: 'Track every click straight to trials.', sourceUrl: 'https://www.cometly.com/platform', visibleDomTextSample: 'Platform' },
    ]);
    expect(callVerdict().status).toBe('BLUEPRINT_COMPLIANCE_VIOLATION');

    // 4. Pricing beat on '/' blank footer -> SEMANTIC_BEAT_DOM_MISMATCH
    writeBeats([
      { slotId: 'long_01', beatIndex: 3, badgeText: '04 · PRICING', spokenTranscript: 'Cometly Core pricing starts at $750/mo.', sourceUrl: 'https://www.cometly.com/', visibleDomTextSample: 'Privacy Policy Terms Copyright' },
    ]);
    expect(callVerdict().status).toBe('SEMANTIC_BEAT_DOM_MISMATCH');

    // 5. Clean compliant beats -> VISUAL_VERDICT_RECORDED (remove dummy mp4 when ffmpeg unavailable so temporal QA skips)
    if (!ffmpegAvailable) {
      fs.unlinkSync(longMp4);
    }
    writeBeats([
      { slotId: 'long_01', beatIndex: 0, badgeText: 'STEP 01 · PLATFORM', spokenTranscript: 'Server-side tracking connects ad clicks to revenue.', sourceUrl: 'https://www.cometly.com/platform', visibleDomTextSample: 'Server-side tracking' },
      { slotId: 'long_01', beatIndex: 1, badgeText: 'STEP 02 · PRICING', spokenTranscript: 'Cometly Core pricing starts at $750/mo plus setup.', sourceUrl: 'https://www.cometly.com/pricing', visibleDomTextSample: 'Core Plan $750/mo Enterprise Custom' },
    ]);
    const okRes = callVerdict();
    expect(okRes.ok).toBe(true);
    expect(okRes.status).toBe('VISUAL_VERDICT_RECORDED');
  });
});
