/**
 * @vitest-environment node
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { PUBLIC_PRODUCT_TRUTH } from '@/seed/config/public-product-truth';
import {
  DEFAULT_FILAMENT_COLOR_PIPELINE,
  FILAMENT_PROVENANCE_COMMIT,
  applyFilamentCinemaKolGradeSrgb,
  applyFilamentPbrNeutralLinear,
  auditPhysicalCameraEv100AndShutter,
  buildAdobeCube3dLut,
  compileTenTagCinematographyPrompt,
  computeCameraEv100,
  computeEv100FromIlluminanceLux,
  computeEv100FromLuminanceNit,
  linearToSrgbChannel,
  lintAndCompileAgencyCinematographyPrompt,
  recommend180DegreeShutterSec,
  srgbToLinearChannel,
} from '../agency-director';
import { MCP_TOOL_DESCRIPTORS } from '../mcp-tool-definitions';
import { executeSophiaMcpTool } from '../mcp-tool-handlers';
import { buildZeroIpMasterZaiCliScript } from '../zai-master-installer';
import { buildZaiSovereignSkillsManifest } from '../zai-skills-manifest';
import { ZAI_LOCAL_MCP_TOOL_NAMES } from '../zai-zero-ip-local-media-muscle';

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function hasFfmpegWithLut3d(): boolean {
  const res = spawnSync('ffmpeg', ['-hide_banner', '-filters'], { encoding: 'utf8', timeout: 5000 });
  return res.status === 0 && /\blut3d\b/.test(res.stdout ?? '');
}

function probeRgb24ThroughCubeLut(
  rgb: readonly [number, number, number],
  cubePath: string,
): readonly [number, number, number] {
  const escaped = cubePath.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "'\\\\\\''");
  const inputFrame = Buffer.alloc(4 * 4 * 3);
  for (let i = 0; i < inputFrame.length; i += 3) {
    inputFrame[i] = rgb[0];
    inputFrame[i + 1] = rgb[1];
    inputFrame[i + 2] = rgb[2];
  }
  const res = spawnSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgb24',
      '-s',
      '4x4',
      '-r',
      '1',
      '-i',
      'pipe:0',
      '-vf',
      `lut3d=file='${escaped}':interp=tetrahedral`,
      '-frames:v',
      '1',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgb24',
      'pipe:1',
    ],
    { input: inputFrame, encoding: 'buffer', timeout: 15000 },
  );
  expect(res.status, `ffmpeg lut3d failed: ${res.stderr?.toString('utf8')}`).toBe(0);
  const buf = res.stdout;
  expect(buf.length).toBeGreaterThanOrEqual(3);
  return [buf[0]!, buf[1]!, buf[2]!];
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('Wave 120 — Clean-Room Filament Split-Stream 3D LUT Color Science, EV100 Linter & Binding Parity', () => {
  it('preserves brand hex colors (#6366F1 Indigo & #10B981 Emerald) with delta < 0.002 while compressing HDR glare below 0.98', () => {
    const brandColors: ReadonlyArray<readonly [number, number, number]> = [
      [99 / 255, 102 / 255, 241 / 255], // #6366F1 Indigo
      [16 / 255, 185 / 255, 129 / 255], // #10B981 Emerald
    ];

    for (const [sr, sg, sb] of brandColors) {
      const lin = applyFilamentPbrNeutralLinear(
        [srgbToLinearChannel(sr), srgbToLinearChannel(sg), srgbToLinearChannel(sb)],
        { pedestalOffset: false, startCompression: 1.0, desaturation: 0.15 },
      );
      const out = [linearToSrgbChannel(lin[0]), linearToSrgbChannel(lin[1]), linearToSrgbChannel(lin[2])];
      expect(Math.abs(out[0]! - sr)).toBeLessThan(0.002);
      expect(Math.abs(out[1]! - sg)).toBeLessThan(0.002);
      expect(Math.abs(out[2]! - sb)).toBeLessThan(0.002);
    }

    // Open-domain HDR glare [1.6, 1.5, 1.4] compresses monotonically below 0.98 without hard clipping
    const glareA = applyFilamentPbrNeutralLinear([1.2, 1.1, 1.0]);
    const glareB = applyFilamentPbrNeutralLinear([1.6, 1.5, 1.4]);
    expect(glareB[0]).toBeLessThan(0.98);
    expect(glareB[1]).toBeLessThan(0.98);
    expect(glareB[2]).toBeLessThan(0.98);
    expect(glareB[0]).toBeGreaterThan(glareA[0]);

    // Canonical 3D Khronos IBL pedestalOffset subtracts ambient fog offset
    const withPedestal = applyFilamentPbrNeutralLinear([0.2, 0.2, 0.2], { pedestalOffset: true });
    expect(withPedestal[0]).toBeCloseTo(0.16, 4);
  });

  it('applies cinema KOL highlight roll-off below 0.985 while keeping midtone skin warmth within 4%', () => {
    const harshSkin = applyFilamentCinemaKolGradeSrgb([1.0, 0.96, 0.93]);
    expect(harshSkin[0]).toBeLessThan(0.985);
    expect(harshSkin[1]).toBeLessThan(0.985);
    expect(harshSkin[2]).toBeLessThan(0.985);
    expect(harshSkin[0]).toBeGreaterThan(harshSkin[1]);
    expect(harshSkin[1]).toBeGreaterThan(harshSkin[2]);

    const midtoneIn = [0.65, 0.48, 0.4] as const;
    const midtoneOut = applyFilamentCinemaKolGradeSrgb(midtoneIn);
    expect(midtoneOut[0]).toBeGreaterThan(midtoneIn[0] * 0.96);
    expect(midtoneOut[1]).toBeGreaterThan(midtoneIn[1] * 0.96);
    expect(midtoneOut[2]).toBeGreaterThan(midtoneIn[2] * 0.96);
    expect(midtoneOut[0]).toBeGreaterThan(midtoneOut[1]);
  });

  it('runs real FFmpeg lut3d=interp=tetrahedral with zero R<->B swap and executes split-stream local muxer', () => {
    const tmp = makeTempDir('sophia-w120-lut3d-');
    const uiCubePath = path.join(tmp, 'ui-pbr-neutral.cube');
    const kolCubePath = path.join(tmp, 'kol-cinema.cube');

    const uiCube = buildAdobeCube3dLut({ preset: 'saas_ui_pbr_neutral', size: 17 });
    const kolCube = buildAdobeCube3dLut({ preset: 'kol_cinema_rolloff', size: 17 });
    const khronosCube = buildAdobeCube3dLut({ preset: 'khronos_pbr_neutral_3d', size: 9 });

    expect(uiCube).toContain('LUT_3D_SIZE 17');
    expect(uiCube).toContain(FILAMENT_PROVENANCE_COMMIT);
    expect(khronosCube).toContain('LUT_3D_SIZE 9');

    fs.writeFileSync(uiCubePath, uiCube, 'utf8');
    fs.writeFileSync(kolCubePath, kolCube, 'utf8');

    const cliScript = buildZeroIpMasterZaiCliScript({ defaultMcpUrl: 'https://aff.mekongmind.com' });
    const cliPath = path.join(tmp, 'cli.mjs');
    fs.writeFileSync(cliPath, cliScript, { mode: 0o755 });
    const syntaxCheck = spawnSync(process.execPath, ['--check', cliPath], { encoding: 'utf8' });
    expect(syntaxCheck.status, syntaxCheck.stderr).toBe(0);

    if (!hasFfmpegWithLut3d()) return;

    // Pure Red #FF0000 -> Red stays Red (zero R<->B channel swap!)
    const [rr, rg, rb] = probeRgb24ThroughCubeLut([255, 0, 0], uiCubePath);
    expect(rr).toBeGreaterThanOrEqual(253);
    expect(rg).toBeLessThanOrEqual(2);
    expect(rb).toBeLessThanOrEqual(2);

    // Pure Green #00FF00 -> Green stays Green
    const [gr, gg, gb] = probeRgb24ThroughCubeLut([0, 255, 0], uiCubePath);
    expect(gr).toBeLessThanOrEqual(2);
    expect(gg).toBeGreaterThanOrEqual(253);
    expect(gb).toBeLessThanOrEqual(2);

    // Pure Blue #0000FF -> Blue stays Blue
    const [br, bg, bb] = probeRgb24ThroughCubeLut([0, 0, 255], uiCubePath);
    expect(br).toBeLessThanOrEqual(2);
    expect(bg).toBeLessThanOrEqual(2);
    expect(bb).toBeGreaterThanOrEqual(253);

    // Brand Indigo #6366F1 -> [99, 102, 241] within +-2/255 8-bit quantization
    const [ir, ig, ib] = probeRgb24ThroughCubeLut([99, 102, 241], uiCubePath);
    expect(Math.abs(ir - 99)).toBeLessThanOrEqual(2);
    expect(Math.abs(ig - 102)).toBeLessThanOrEqual(2);
    expect(Math.abs(ib - 241)).toBeLessThanOrEqual(2);

    // Apostrophe path safety: FFmpeg level-2 single-quote escaping handles paths like O'Connor
    const apostropheDir = path.join(tmp, "O'Connor");
    fs.mkdirSync(apostropheDir, { recursive: true });
    const apostropheCube = path.join(apostropheDir, 'ui-pbr-neutral.cube');
    fs.writeFileSync(apostropheCube, uiCube, 'utf8');
    const [ar, ag, ab] = probeRgb24ThroughCubeLut([99, 102, 241], apostropheCube);
    expect(Math.abs(ar - 99)).toBeLessThanOrEqual(2);
    expect(Math.abs(ag - 102)).toBeLessThanOrEqual(2);
    expect(Math.abs(ab - 241)).toBeLessThanOrEqual(2);

    // KOL Cinema LUT rolls off harsh skin highlight #FFF5ED below 250
    const [kr, kg, kb] = probeRgb24ThroughCubeLut([255, 245, 237], kolCubePath);
    expect(kr).toBeLessThan(250);
    expect(kr).toBeGreaterThan(kg);
    expect(kg).toBeGreaterThan(kb);

    // Execute real Zero-IP local muxer via generated cli.mjs (checkpoint_only for fast 4K proof)
    const tmpHome = makeTempDir('sophia-w120-home-');
    const runDir = path.join(tmpHome, '.zai', 'profiles', 'alex', 'run', 'w120-lut-proof');
    const stemsDir = path.join(runDir, 'work', 'viral-pack-assets');
    fs.mkdirSync(stemsDir, { recursive: true });
    const kolHookPath = path.join(stemsDir, 'kol-hook.mp4');
    spawnSync(
      'ffmpeg',
      ['-y', '-f', 'lavfi', '-i', 'color=c=#E0AC69:s=360x640:r=30:d=2', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-an', kolHookPath],
      { encoding: 'utf8', timeout: 15000 },
    );

    const rpcFrames =
      [
        JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
        JSON.stringify({
          jsonrpc: '2.0',
          id: 2,
          method: 'tools/call',
          params: {
            name: 'zai_local_mux_or_remux_pack',
            arguments: { runId: 'w120-lut-proof', hasLiveDomProof: false, checkpointOnly: true },
          },
        }),
      ].join('\n') + '\n';

    const muxRes = spawnSync(process.execPath, [cliPath, 'mcp', '--profile', 'alex'], {
      input: rpcFrames,
      encoding: 'utf8',
      env: { ...process.env, HOME: tmpHome },
      timeout: 120000,
    });
    expect(muxRes.status, muxRes.stderr).toBe(0);
    const lines = muxRes.stdout
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l) as { id?: number; result?: { content?: Array<{ text: string }> } });
    const muxPayload = JSON.parse(lines.find((l) => l.id === 2)!.result!.content![0]!.text) as {
      ok: boolean;
      colorScience: string;
      checkpointPreviewMp4: string;
    };
    expect(muxPayload.ok).toBe(true);
    expect(muxPayload.colorScience).toBe('filament_split_stream_lut3d_v1');
    expect(fs.existsSync(muxPayload.checkpointPreviewMp4)).toBe(true);
    expect(fs.statSync(muxPayload.checkpointPreviewMp4).size).toBeGreaterThan(1024);
  }, 120_000);

  it('audits physical camera EV100 & 180-degree shutter and wires outputs into linter + Cloud MCP handlers', async () => {
    expect(computeCameraEv100(1.4, 1 / 50, 800)).toBeLessThan(4.5);
    expect(computeEv100FromLuminanceNit(100)).toBeCloseTo(Math.log2(800), 5);
    expect(computeEv100FromIlluminanceLux(500)).toBeCloseTo(Math.log2(200), 5);
    expect(recommend180DegreeShutterSec(30)).toBeCloseTo(1 / 60, 6);

    const blown = auditPhysicalCameraEv100AndShutter({
      aperture: 1.4,
      shutterSpeedSec: 1 / 50,
      iso: 800,
      fps: 30,
      sceneLighting: 'daylight_exterior',
    });
    expect(blown.exposureVerdict).toBe('OVEREXPOSED_BLOWN_HIGHLIGHTS');
    expect(blown.exposureMismatchStops).toBeLessThan(-2.0);
    expect(blown.warnings.length).toBeGreaterThan(0);

    const optimal = auditPhysicalCameraEv100AndShutter({
      aperture: 2.8,
      shutterSpeedSec: 1 / 60,
      iso: 200,
      fps: 30,
      sceneLighting: 'office_desk',
    });
    expect(optimal.exposureVerdict).toBe('OPTIMAL');
    expect(optimal.shutterAngleDeg).toBe(180);
    expect(optimal.shutterRule180Compliant).toBe(true);
    expect(optimal.warnings).toHaveLength(0);

    const linted = lintAndCompileAgencyCinematographyPrompt(
      'Bright sunlight daylight exterior interview shot at f/1.4, 1/50s, ISO 800, 30fps.',
    );
    expect(linted.physicalExposureAudit.parsedFromPrompt).toBe(true);
    expect(linted.physicalExposureAudit.exposureVerdict).toBe('OVEREXPOSED_BLOWN_HIGHLIGHTS');

    // Non-camera SaaS marketing copy must not false-trigger shutter or ISO parsing
    const saasCopyAudit = auditPhysicalCameraEv100AndShutter({
      promptText: '1/3 of agencies save at Step 1/4 with SOC 2 and ISO 27001 certified tracking (and ignore 1/0s).',
    });
    expect(saasCopyAudit.parsedFromPrompt).toBe(false);
    expect(saasCopyAudit.exposureVerdict).toBe('OPTIMAL');
    expect(saasCopyAudit.shutterRule180Compliant).toBe(true);

    // Invalid numeric inputs sanitize cleanly without NaN shutterAngleDeg
    const sanitizedAudit = auditPhysicalCameraEv100AndShutter({
      aperture: Number.NaN,
      shutterSpeedSec: 0,
      iso: -10,
      fps: 30,
    });
    expect(Number.isFinite(sanitizedAudit.shutterAngleDeg)).toBe(true);
    expect(sanitizedAudit.shutterAngleDeg).toBe(180);

    const tenTag = compileTenTagCinematographyPrompt({
      scene: 'Modern founder desk office',
      subject: 'SaaS operator demonstrating live dashboard',
      composition: 'Rule of thirds medium close-up',
      camera: 'Locked-off tripod 30fps 1/60s ISO 200',
      lens: '50mm prime f/2.8',
      light: 'Soft studio key light softbox',
      style: 'Documentary natural color',
      sound: 'Clean lavalier speech',
      timing: '4 seconds',
      preserve: 'Exact dashboard metrics',
    });
    expect(tenTag.physicalExposureAudit.exposureVerdict).toBe('OPTIMAL');
    expect(tenTag.physicalExposureAudit.shutterRule180Compliant).toBe(true);

    const ctx = { ownerId: 'usr_w120_test', tier: 'MASTER' as const };
    const planRes = await executeSophiaMcpTool(
      'sophia_plan_1long_3short_funnel',
      {
        productName: 'Cometly',
        productUrl: 'https://www.cometly.com',
        locale: 'en',
      },
      ctx,
    );
    expect(planRes.ok).toBe(true);
    if (planRes.ok) {
      const data = planRes.data as {
        physicalExposureAudit: { exposureVerdict: string; shutterRule180Compliant: boolean };
        filamentColorPipeline: typeof DEFAULT_FILAMENT_COLOR_PIPELINE;
      };
      expect(data.physicalExposureAudit.exposureVerdict).toBe('OPTIMAL');
      expect(data.filamentColorPipeline.uiLutPreset).toBe('saas_ui_pbr_neutral');
      expect(data.filamentColorPipeline.kolLutPreset).toBe('kol_cinema_rolloff');
      expect(data.filamentColorPipeline.lutSize).toBe(17);
    }

    const scoreRes = await executeSophiaMcpTool(
      'sophia_score_video_conversion',
      {
        hookText: 'Stop wasting $199/mo on broken attribution dashboards.',
        fullTranscript:
          'Stop wasting $199/mo on broken attribution dashboards. Watch this live screen demo of Cometly shot at f/2.8, 1/60s, ISO 200, 30fps. Not ideal for offline-only shops, but SaaS teams save $100/mo vs $199. Click the pinned link with PARTNER20.',
        durationSec: 38,
        vanityCoupon: 'PARTNER20',
        hasLiveUiProof: true,
        locale: 'en',
      },
      ctx,
    );
    expect(scoreRes.ok).toBe(true);
    if (scoreRes.ok) {
      const data = scoreRes.data as {
        physicalExposureAudit: { parsedFromPrompt: boolean; shutterAngleDeg: number };
        filamentColorPipeline: typeof DEFAULT_FILAMENT_COLOR_PIPELINE;
      };
      expect(data.physicalExposureAudit.parsedFromPrompt).toBe(true);
      expect(data.physicalExposureAudit.shutterAngleDeg).toBe(180);
      expect(data.filamentColorPipeline.uiLutPreset).toBe('saas_ui_pbr_neutral');
    }
  });

  it('enforces Cross-Layer Binding Synchronization Parity Gate (18 Cloud MCP, 9 Local MCP, 59 manifest entries, cli.mjs < 380KB)', () => {
    expect(PUBLIC_PRODUCT_TRUTH.counts.sophiaCloudMcpTools).toBe(18);
    expect(MCP_TOOL_DESCRIPTORS).toHaveLength(PUBLIC_PRODUCT_TRUTH.counts.sophiaCloudMcpTools);

    expect(PUBLIC_PRODUCT_TRUTH.counts.zaiZeroIpLocalMcpTools).toBe(9);
    expect(ZAI_LOCAL_MCP_TOOL_NAMES).toHaveLength(PUBLIC_PRODUCT_TRUTH.counts.zaiZeroIpLocalMcpTools);

    const manifest = buildZaiSovereignSkillsManifest();
    expect(PUBLIC_PRODUCT_TRUTH.counts.zaikitManifestEntries).toBe(59);
    expect(manifest.entries).toHaveLength(PUBLIC_PRODUCT_TRUTH.counts.zaikitManifestEntries);

    const cliScript = buildZeroIpMasterZaiCliScript({ defaultMcpUrl: 'https://aff.mekongmind.com' });
    const cliBytes = Buffer.byteLength(cliScript, 'utf8');
    expect(cliBytes).toBeLessThan(380_000);
  });
});
