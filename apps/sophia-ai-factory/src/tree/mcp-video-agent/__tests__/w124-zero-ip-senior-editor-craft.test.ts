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

describe('Wave 124 — Zero-IP cli.mjs Senior Human Editor V4 & 4-Check Craft Gate', () => {
  const cliSource = buildZeroIpMasterZaiCliScript({
    defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
  });

  it('passes node --check, stays < 380KB, removes .slice(0,10)/lowpass=f=320/vstack loops, and ships ffconcat + SM7B + 4-check craft gate', () => {
    const dir = makeTmpDir('w124-cli-syntax-');
    const cliPath = path.join(dir, 'cli.mjs');
    fs.writeFileSync(cliPath, cliSource, 'utf8');

    const check = spawnSync(process.execPath, ['--check', cliPath], { encoding: 'utf8' });
    expect(check.status).toBe(0);

    const bytes = Buffer.byteLength(cliSource, 'utf8');
    expect(bytes).toBeLessThan(380_000);

    // Mid-video caption cutoff, muddy lowpass=320 drone, and looped vstack split-screen are gone
    expect(cliSource).not.toContain('explicit.slice(0,10)');
    expect(cliSource).not.toContain('groupWordTimingsIntoCues(wt.wordTimings).slice(0,10)');
    expect(cliSource).toContain('.slice(0,120)');
    expect(cliSource).toContain('captions.ffconcat');
    expect(cliSource).not.toContain('lowpass=f=320');
    expect(cliSource).toContain('harmonic_pocket_135hz');
    expect(cliSource).toContain('highpass=f=135');
    expect(cliSource).toContain('sidechaincompress');
    expect(cliSource).toContain('highpass=f=90');
    expect(cliSource).toContain('acompressor=threshold=-18dB');
    expect(cliSource).not.toContain('[top][bot]vstack=inputs=2[vbase]');
    expect(cliSource).not.toContain('[top2][bot2]vstack=inputs=2[act2]');
    expect(cliSource).toContain('iw/1.12');
    expect(cliSource).toContain('CAPTION_TRUNCATION_REJECTED');
    expect(cliSource).toContain('SHOT_MONOTONY_REJECTED');
    expect(cliSource).toContain('MUDDY_LOW_END_AUDIO_REJECTED');
    expect(cliSource).toContain('UNMOTIVATED_SFX_REJECTED');
  });

  it('mechanically rejects all 4 Human Editorial Craft Gate failures in isolated cli.mjs and passes clean craft metrics', () => {
    const dir = makeTmpDir('w124-cli-craft-gate-');
    const cliPath = path.join(dir, 'cli.mjs');
    fs.writeFileSync(cliPath, cliSource, 'utf8');

    const zaiHome = path.join(dir, 'zai-home');
    const runId = 'cometly-w124-zeroip';
    const runDir = path.join(zaiHome, 'profiles', 'default', 'run', runId);
    const packDir = path.join(runDir, 'pack');
    fs.mkdirSync(packDir, { recursive: true });

    const longMp4 = path.join(packDir, 'long_01.mp4');
    if (hasFfmpeg()) {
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

    for (const s of [
      'long-01-all-scenes-grid.png',
      'short-01-all-scenes-grid.png',
      'short-02-all-scenes-grid.png',
      'short-03-all-scenes-grid.png',
    ]) {
      fs.writeFileSync(path.join(packDir, s), Buffer.alloc(2048, 0x89));
    }

    fs.writeFileSync(
      path.join(runDir, 'video-production-receipt.json'),
      JSON.stringify({ runId, uiSource: 'live_dom_screencast' }, null, 2),
      'utf8',
    );

    const callVerdict = (): Record<string, unknown> => {
      const req = JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'zai_local_record_visual_verdict',
          arguments: {
            runId,
            gate: 'post',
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
      });
      const res = spawnSync(process.execPath, [cliPath, 'mcp'], {
        input: `${req}\n`,
        encoding: 'utf8',
        env: { ...process.env, ZAI_HOME: zaiHome, ZAI_OPERATOR_HANDLE: 'default' },
        timeout: 30_000,
      });
      expect(res.status).toBe(0);
      const line = (res.stdout || '').trim().split('\n').find((l) => l.startsWith('{')) ?? '{}';
      const rpc = JSON.parse(line) as { result?: { content?: Array<{ text?: string }> } };
      return JSON.parse(rpc.result?.content?.[0]?.text ?? '{}') as Record<string, unknown>;
    };

    const writeCraft = (metrics: Record<string, unknown>): void => {
      fs.writeFileSync(
        path.join(packDir, 'scene-beat-proof.json'),
        JSON.stringify({ schema: 'zai.scene_beat_proof.v1', runId, generatedAt: new Date().toISOString(), beats: [], editorialCraftMetrics: metrics }),
      );
    };

    writeCraft({ slotId: 'short_01', spokenDurationSec: 36, captionCoverageRatio: 0.45 });
    expect(callVerdict().status).toBe('CAPTION_TRUNCATION_REJECTED');

    writeCraft({ slotId: 'long_01', maxUnbrokenStaticShotSec: 14.2 });
    expect(callVerdict().status).toBe('SHOT_MONOTONY_REJECTED');

    writeCraft({ slotId: 'long_01', lowEndBgmEnergyRatio: 0.62 });
    expect(callVerdict().status).toBe('MUDDY_LOW_END_AUDIO_REJECTED');

    writeCraft({ slotId: 'short_02', maxSfxDriftMs: 420 });
    expect(callVerdict().status).toBe('UNMOTIVATED_SFX_REJECTED');

    writeCraft({
      slotId: 'short_01',
      spokenDurationSec: 36,
      captionCoverageRatio: 0.98,
      maxUnbrokenStaticShotSec: 5.2,
      lowEndBgmEnergyRatio: 0.09,
      audioBedKind: 'harmonic_pocket_135hz',
      maxSfxDriftMs: 0,
    });
    const passed = callVerdict();
    expect(passed.ok).toBe(true);
    expect(passed.status).toBe('VISUAL_VERDICT_RECORDED');
  }, 60_000);

  it('renders a 16-second Short with 24 caption cues via cli.mjs with >= 88% caption coverage and zero vstack/lowpass=320', () => {
    if (!hasFfmpeg()) return;

    const dir = makeTmpDir('w124-cli-short-mux-');
    const cliPath = path.join(dir, 'cli.mjs');
    fs.writeFileSync(cliPath, cliSource, 'utf8');

    const zaiHome = path.join(dir, 'zai-home');
    const runId = 'cometly-w124-short-mux';
    const runDir = path.join(zaiHome, 'profiles', 'default', 'run', runId);
    const uiDir = path.join(runDir, 'ui-proof');
    const assetsDir = path.join(runDir, 'work', 'viral-pack-assets');
    fs.mkdirSync(uiDir, { recursive: true });
    fs.mkdirSync(assetsDir, { recursive: true });

    // Create 1 spot clip + 1 KOL clip + 16s spoken audio + 24 caption cues covering 0..15.8s
    const makeClip = (outPath: string, dur: number, size: string): void => {
      execFileSync(
        'ffmpeg',
        [
          '-y',
          '-f',
          'lavfi',
          '-i',
          `testsrc2=size=${size}:rate=30:duration=${dur}`,
          '-f',
          'lavfi',
          '-i',
          `sine=frequency=440:sample_rate=48000:duration=${dur}`,
          '-c:v',
          'libx264',
          '-preset',
          'ultrafast',
          '-pix_fmt',
          'yuv420p',
          '-c:a',
          'aac',
          '-ar',
          '48000',
          '-ac',
          '2',
          '-shortest',
          outPath,
        ],
        { stdio: 'ignore' },
      );
    };
    makeClip(path.join(uiDir, 'ui-spot-1.mp4'), 8, '360x640');
    makeClip(path.join(uiDir, 'ui-chapter-1.mp4'), 5, '640x360');
    makeClip(path.join(assetsDir, 'kol-hook.mp4'), 4, '360x640');
    makeClip(path.join(assetsDir, 'kol-cta.mp4'), 3, '360x640');
    execFileSync(
      'ffmpeg',
      ['-y', '-f', 'lavfi', '-i', 'sine=frequency=520:sample_rate=48000:duration=16', '-c:a', 'libmp3lame', '-b:a', '96k', path.join(assetsDir, 'body-audio.mp3')],
      { stdio: 'ignore' },
    );

    const captions24 = Array.from({ length: 24 }, (_, idx) => ({
      slot: 'short_01',
      startSec: Number((idx * 0.65).toFixed(2)),
      endSec: Number(((idx + 1) * 0.65).toFixed(2)),
      text: `Cue ${idx + 1} verified attribution proof`,
    }));

    // Fast deterministic Chrome screenshot shim so 24-cue ffconcat + real FFmpeg mux runs fast on macOS & headless CI
    const fakeChrome = path.join(dir, 'fake-chrome.sh');
    const stubPng = path.join(dir, 'stub-overlay.png');
    execFileSync(
      'ffmpeg',
      ['-y', '-f', 'lavfi', '-i', 'color=c=0x10B981@0.4:s=2160x3840:d=0.04', '-frames:v', '1', '-pix_fmt', 'rgba', stubPng],
      { stdio: 'ignore' },
    );
    fs.writeFileSync(
      fakeChrome,
      `#!/bin/sh\nfor a in "$@"; do case "$a" in --screenshot=*) cp "${stubPng}" "\${a#--screenshot=}" ;; esac; done\nexit 0\n`,
      { mode: 0o755 },
    );

    const req = JSON.stringify({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: {
        name: 'zai_local_mux_or_remux_pack',
        arguments: {
          runId,
          brandName: 'Cometly',
          targetDomain: 'cometly.com',
          captions: captions24,
          forceReencode: true,
        },
      },
    });
    const res = spawnSync(process.execPath, [cliPath, 'mcp'], {
      input: `${req}\n`,
      encoding: 'utf8',
      env: { ...process.env, ZAI_HOME: zaiHome, ZAI_OPERATOR_HANDLE: 'default', ZAI_CHROME_BIN: fakeChrome, ZAI_FORCE_VIDEO_ENCODER: 'libx264' },
      timeout: 120_000,
    });
    expect(res.status).toBe(0);
    const line = (res.stdout || '').trim().split('\n').find((l) => l.startsWith('{')) ?? '{}';
    const rpc = JSON.parse(line) as { result?: { content?: Array<{ text?: string }> } };
    const out = JSON.parse(rpc.result?.content?.[0]?.text ?? '{}') as {
      ok?: boolean;
      audioBedKind?: string;
      captionsBurnedIn?: number;
      editorialCraftMetrics?: Array<{
        slotId?: string;
        captionCoverageRatio?: number;
        maxUnbrokenStaticShotSec?: number;
        maxSfxDriftMs?: number;
        lCutLeadSec?: number;
      }>;
    };

    expect(out.ok).toBe(true);
    expect(out.audioBedKind).toBe('harmonic_pocket_135hz');
    expect(Number(out.captionsBurnedIn)).toBeGreaterThanOrEqual(24);
    const ffconcatPath = path.join(runDir, 'work', 'rgba-overlays', 'short-01-captions.ffconcat');
    expect(fs.existsSync(ffconcatPath)).toBe(true);
    const ffconcatBody = fs.readFileSync(ffconcatPath, 'utf8');
    expect(ffconcatBody).toContain('short-01-cap-23.png');
    const short1 = (out.editorialCraftMetrics ?? []).find((m) => m.slotId === 'short_01');
    expect(short1).toBeDefined();
    expect(short1!.captionCoverageRatio).toBeGreaterThanOrEqual(0.88);
    expect(short1!.maxUnbrokenStaticShotSec).toBeLessThanOrEqual(7.0);
    expect(short1!.maxSfxDriftMs).toBe(0);
    expect(short1!.lCutLeadSec).toBeGreaterThanOrEqual(0.35);
  }, 180_000);
});
