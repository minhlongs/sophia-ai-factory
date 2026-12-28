import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { buildZeroIpMasterZaiCliScript } from '../zai-master-installer';
import {
  DEFAULT_IMMUTABLE_SAAS_UI_TERMS,
  LOCALE_REGISTER_SPECS,
  auditSaasTermAndRegisterConsistency,
  buildSaasGlossaryAndRegisterPromptLock,
} from '../agency-director';
import { executeSophiaMcpTool } from '../mcp-tool-handlers';
import { GLOBAL_VIDEO_LOCALES } from '@/seed/i18n/global-video-languages';

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const d = tempDirs.pop();
    if (d && fs.existsSync(d)) {
      fs.rmSync(d, { recursive: true, force: true });
    }
  }
});

function hasFfmpeg(): boolean {
  const res = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8', timeout: 5000 });
  return res.status === 0;
}

function writeCliToTempDir(): { tmpDir: string; cliPath: string; cliSource: string } {
  const tmpDir = makeTempDir('sophia-w121-cli-');
  const cliSource = buildZeroIpMasterZaiCliScript({
    defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
  });
  const cliPath = path.join(tmpDir, 'cli.mjs');
  fs.writeFileSync(cliPath, cliSource, { mode: 0o755 });
  return { tmpDir, cliPath, cliSource };
}

function callLocalMcpTool<T>(
  cliPath: string,
  homeDir: string,
  toolName: string,
  args: Record<string, unknown>,
  extraEnv: Record<string, string> = {},
): T {
  const rpcFrames =
    [
      JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
      JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name: toolName, arguments: args },
      }),
    ].join('\n') + '\n';

  const res = spawnSync(process.execPath, [cliPath, 'mcp', '--profile', 'alex'], {
    input: rpcFrames,
    encoding: 'utf8',
    env: { ...process.env, HOME: homeDir, ...extraEnv },
    timeout: 120_000,
  });
  expect(res.status, `cli mcp stderr: ${res.stderr}`).toBe(0);
  const lines = res.stdout
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l) as { id?: number; result?: { content?: Array<{ text: string }> } });
  const callLine = lines.find((l) => l.id === 2);
  expect(callLine?.result?.content?.[0]?.text).toBeTruthy();
  return JSON.parse(callLine!.result!.content![0]!.text) as T;
}

describe('Wave 121: Clean-Room VideoToolbox Auto-Probe, SHA-256 Checkpoints, 12-Locale Register Lock & Support Bundle', () => {
  it('keeps generated cli.mjs under 380,000 bytes with valid Node syntax', () => {
    const { cliPath, cliSource } = writeCliToTempDir();
    expect(Buffer.byteLength(cliSource, 'utf8')).toBeLessThan(380_000);
    const check = spawnSync(process.execPath, ['--check', cliPath], { encoding: 'utf8' });
    expect(check.status, check.stderr).toBe(0);
  });

  it('auto-probes Apple Silicon VideoToolbox on darwin and falls back safely to libx264 on bogus encoder override', () => {
    if (!hasFfmpeg()) return;
    const { cliPath } = writeCliToTempDir();
    const tmpHome = makeTempDir('sophia-w121-hw-');

    const defaultDoctor = spawnSync(process.execPath, [cliPath, 'doctor', '--offline', '--json'], {
      encoding: 'utf8',
      env: { ...process.env, HOME: tmpHome, ZAI_FORCE_VIDEO_ENCODER: '' },
      timeout: 30_000,
    });
    expect(defaultDoctor.status, defaultDoctor.stderr).toBe(0);
    const defaultReport = JSON.parse(defaultDoctor.stdout) as {
      videoHardware: { preferredEncoder: string; hardwareAccelerated: boolean; lut3dSupported: boolean };
    };
    if (process.platform === 'darwin') {
      expect(defaultReport.videoHardware.preferredEncoder).toBe('h264_videotoolbox');
      expect(defaultReport.videoHardware.hardwareAccelerated).toBe(true);
    }

    const fallbackDoctor = spawnSync(process.execPath, [cliPath, 'doctor', '--offline', '--json'], {
      encoding: 'utf8',
      env: { ...process.env, HOME: tmpHome, ZAI_FORCE_VIDEO_ENCODER: 'bogus_gpu_encoder_xyz' },
      timeout: 30_000,
    });
    expect(fallbackDoctor.status, fallbackDoctor.stderr).toBe(0);
    const fallbackReport = JSON.parse(fallbackDoctor.stdout) as {
      videoHardware: { preferredEncoder: string; hardwareAccelerated: boolean };
    };
    expect(fallbackReport.videoHardware.preferredEncoder).toBe('libx264');
    expect(fallbackReport.videoHardware.hardwareAccelerated).toBe(false);
  });

  it('executes 3-pass real FFmpeg mux with SHA-256 per-segment checkpoints (0 hits -> 100% hits -> 1 selective re-encode)', () => {
    if (!hasFfmpeg()) return;
    const { cliPath } = writeCliToTempDir();
    const tmpHome = makeTempDir('sophia-w121-ckpt-');
    const runId = 'w121-ckpt-proof';
    const runDir = path.join(tmpHome, '.zai', 'profiles', 'alex', 'run', runId);
    const uiDir = path.join(runDir, 'ui-proof');
    fs.mkdirSync(uiDir, { recursive: true });

    // Create 2 compact moving screencasts so the full 1-Long (2 chapters) + 3-Short pack renders fast
    for (let idx = 1; idx <= 2; idx += 1) {
      const clipPath = path.join(uiDir, `ui-chapter-${idx}.mp4`);
      const color = idx === 1 ? '#1E293B' : '#0F172A';
      const gen = spawnSync(
        'ffmpeg',
        [
          '-y',
          '-f',
          'lavfi',
          '-i',
          `color=c=${color}:s=640x360:r=30:d=2`,
          '-c:v',
          'libx264',
          '-preset',
          'ultrafast',
          '-pix_fmt',
          'yuv420p',
          '-an',
          clipPath,
        ],
        { encoding: 'utf8', timeout: 15_000 },
      );
      expect(gen.status, gen.stderr).toBe(0);
    }

    type MuxReceipt = {
      ok: boolean;
      videoEncoder: string;
      hardwareAccelerated: boolean;
      compressionProfile: string;
      checkpointHits: number;
      segmentsEncoded: number;
      sfxCuesPlaced: number;
      muxedSlots: string[];
    };

    const baseArgs = {
      runId,
      hasLiveDomProof: true,
      presentationMode: 'screen_only',
      compressionProfile: 'compact_social',
      targetDomain: 'acme.dev',
    };

    // Pass 1: fresh encode of all segments (2 long chapters + 3 shorts = 5 segments)
    const pass1 = callLocalMcpTool<MuxReceipt>(cliPath, tmpHome, 'zai_local_mux_or_remux_pack', baseArgs);
    expect(pass1.ok).toBe(true);
    expect(pass1.compressionProfile).toBe('compact_social');
    expect(pass1.checkpointHits).toBe(0);
    expect(pass1.segmentsEncoded).toBeGreaterThanOrEqual(5);
    if (process.platform === 'darwin') {
      expect(pass1.videoEncoder).toBe('h264_videotoolbox');
      expect(pass1.hardwareAccelerated).toBe(true);
    }
    const ckptDir = path.join(runDir, 'checkpoints');
    expect(fs.existsSync(ckptDir)).toBe(true);
    const ckptFiles = fs.readdirSync(ckptDir).filter((f) => f.endsWith('.mp4'));
    expect(ckptFiles.length).toBeGreaterThanOrEqual(pass1.segmentsEncoded);

    // Pass 2: identical inputs -> 100% checkpoint hit, 0 re-encodes, telemetry preserved
    const pass2 = callLocalMcpTool<MuxReceipt>(cliPath, tmpHome, 'zai_local_mux_or_remux_pack', baseArgs);
    expect(pass2.ok).toBe(true);
    expect(pass2.segmentsEncoded).toBe(0);
    expect(pass2.checkpointHits).toBe(pass1.segmentsEncoded);
    expect(pass2.sfxCuesPlaced).toBe(pass1.sfxCuesPlaced);

    // Pass 3: modify ONLY short_02 cues -> re-encodes ONLY 1 segment
    const pass3 = callLocalMcpTool<MuxReceipt>(cliPath, tmpHome, 'zai_local_mux_or_remux_pack', {
      ...baseArgs,
      captions: [{ slot: 'short_02', startSec: 0, endSec: 1.5, text: 'Updated short 02 hook' }],
    });
    expect(pass3.ok).toBe(true);
    expect(pass3.segmentsEncoded).toBe(1);
    expect(pass3.checkpointHits).toBe(pass1.segmentsEncoded - 1);
  }, 180_000);

  it('enforces 12-locale B2B SaaS pronoun-register & immutable UI-term lock and wires into Cloud MCP handlers', async () => {
    // Every GlobalVideoLocale has a deterministic register spec
    for (const loc of GLOBAL_VIDEO_LOCALES) {
      expect(LOCALE_REGISTER_SPECS[loc]).toBeDefined();
      const lock = buildSaasGlossaryAndRegisterPromptLock({ locale: loc, brandName: 'Linear' });
      expect(lock).toContain(`[SaaS Register & UI-Term Lock (${loc})]`);
      expect(lock).toContain('Linear');
      expect(lock).toContain('Webhook');
    }
    expect(DEFAULT_IMMUTABLE_SAAS_UI_TERMS).toContain('Webhook');
    expect(DEFAULT_IMMUTABLE_SAAS_UI_TERMS).toContain('API Key');

    // Vietnamese register drift + literal mistranslation "móc web"
    const viBad = auditSaasTermAndRegisterConsistency({
      locale: 'vi',
      brandName: 'Make.com',
      slotTranscripts: [
        { slotId: 'long_01', text: 'Mình chỉ bạn cách kết nối Webhook và API Key trong Dashboard Make.com.' },
        { slotId: 'short_02', text: 'Tôi khuyên quý khách bật móc web để nhận dữ liệu.' },
      ],
    });
    expect(viBad.passed).toBe(false);
    expect(viBad.registerDriftDetected).toBe(true);
    expect(viBad.conflictingSlots).toContain('short_02');
    expect(viBad.mistranslatedUiTerms).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ slotId: 'short_02', expectedTerm: 'Webhook' }),
      ]),
    );

    // Vietnamese clean creator-consistent script passes
    const viClean = auditSaasTermAndRegisterConsistency({
      locale: 'vi',
      brandName: 'Make.com',
      slotTranscripts: [
        { slotId: 'long_01', text: 'Mình mở Dashboard Make.com cho bạn xem Webhook chạy thực tế.' },
        { slotId: 'short_02', text: 'Bạn chỉ cần dán API Key vào Workspace là xong.' },
      ],
    });
    expect(viClean.passed).toBe(true);
    expect(viClean.registerDriftDetected).toBe(false);
    expect(viClean.mistranslatedUiTerms).toHaveLength(0);
    expect(viClean.preservedUiTerms).toEqual(expect.arrayContaining(['Dashboard', 'Webhook', 'API Key', 'Workspace']));

    // NFD-decomposed Vietnamese text is normalized to NFC before regex checks
    const viNfd = auditSaasTermAndRegisterConsistency({
      locale: 'vi',
      brandName: 'Make.com',
      slotTranscripts: [
        { slotId: 'long_01', text: 'Mình chỉ bạn dùng Webhook.'.normalize('NFD') },
        { slotId: 'short_02', text: 'Tôi khuyên quý khách bật móc web.'.normalize('NFD') },
      ],
    });
    expect(viNfd.passed).toBe(false);
    expect(viNfd.registerDriftDetected).toBe(true);
    expect(viNfd.mistranslatedUiTerms).toHaveLength(1);

    // German informal du vs formal Sie drift
    const deDrift = auditSaasTermAndRegisterConsistency({
      locale: 'de',
      brandName: 'n8n',
      slotTranscripts: [
        { slotId: 'long_01', text: 'Hier siehst du dein Webhook Dashboard in n8n.' },
        { slotId: 'short_01', text: 'Richten Sie Ihren API Key jetzt ein.' },
      ],
    });
    expect(deDrift.passed).toBe(false);
    expect(deDrift.registerDriftDetected).toBe(true);
    expect(deDrift.conflictingSlots).toContain('short_01');

    // Thai mixed polite particles (ครับ vs ค่ะ)
    const thDrift = auditSaasTermAndRegisterConsistency({
      locale: 'th',
      brandName: 'Stripe',
      slotTranscripts: [
        { slotId: 'long_01', text: 'เปิด Dashboard แล้วตั้งค่า Webhook ได้เลยครับ' },
        { slotId: 'short_03', text: 'คัดลอก API Key จากตรงนี้ค่ะ' },
      ],
    });
    expect(thDrift.passed).toBe(false);
    expect(thDrift.registerDriftDetected).toBe(true);

    // Live Cloud MCP handler wiring: sophia_plan_1long_3short_funnel & sophia_score_video_conversion
    const ctx = {
      ownerId: 'owner_w121',
      tier: 'MASTER' as const,
      source: 'test',
    };
    const planRes = await executeSophiaMcpTool(
      'sophia_plan_1long_3short_funnel',
      {
        productName: 'Make.com',
        productUrl: 'https://www.make.com',
        locale: 'vi',
      },
      ctx,
    );
    expect(planRes.ok).toBe(true);
    if (planRes.ok) {
      const data = planRes.data as { saasRegisterPromptLock?: string };
      expect(data.saasRegisterPromptLock).toContain('[SaaS Register & UI-Term Lock (vi)]');
      expect(data.saasRegisterPromptLock).toContain('Make.com');
    }

    const scoreRes = await executeSophiaMcpTool(
      'sophia_score_video_conversion',
      {
        hookText: 'Mình mở Dashboard Make.com cho bạn xem Webhook trong 30 giây.',
        fullTranscript:
          'Mình mở Dashboard Make.com cho bạn xem Webhook. Tôi khuyên quý khách bật móc web ngay hôm nay.',
        durationSec: 45,
        hasLiveUiProof: true,
        locale: 'vi',
      },
      ctx,
    );
    expect(scoreRes.ok).toBe(true);
    if (scoreRes.ok) {
      const data = scoreRes.data as {
        saasTermAndRegisterAudit?: {
          passed: boolean;
          registerDriftDetected: boolean;
          mistranslatedUiTerms: Array<{ expectedTerm: string }>;
        };
      };
      expect(data.saasTermAndRegisterAudit?.passed).toBe(false);
      expect(data.saasTermAndRegisterAudit?.registerDriftDetected).toBe(true);
      expect(data.saasTermAndRegisterAudit?.mistranslatedUiTerms[0]?.expectedTerm).toBe('Webhook');
    }
  });

  it('generates 0600 secret-redacted zai doctor --support-bundle with 0 leaked secrets', () => {
    const { cliPath } = writeCliToTempDir();
    const tmpHome = makeTempDir('sophia-w121-bundle-');
    const zaiDir = path.join(tmpHome, '.zai');
    fs.mkdirSync(zaiDir, { recursive: true });

    const secrets = [
      'sk_live_secret123456789',
      'fal_secret_token_987654',
      'sk-or-v1-secretabcdef123456',
    ];
    fs.writeFileSync(
      path.join(zaiDir, '.env'),
      [
        `ZAI_SOPHIA_API_KEY=${secrets[0]}`,
        `FAL_KEY=${secrets[1]}`,
        `OPENROUTER_API_KEY=${secrets[2]}`,
        '',
      ].join('\n'),
      { mode: 0o600 },
    );

    const docRes = spawnSync(
      process.execPath,
      [cliPath, 'doctor', '--support-bundle', '--offline', '--json'],
      {
        encoding: 'utf8',
        env: { ...process.env, HOME: tmpHome },
        timeout: 30_000,
      },
    );
    expect(docRes.status, docRes.stderr).toBe(0);
    const report = JSON.parse(docRes.stdout) as {
      supportBundlePath?: string;
      supportBundle?: {
        schema: string;
        videoHardware: { preferredEncoder: string; hardwareAccelerated: boolean; lut3dSupported: boolean };
        byokConfiguredBooleans: { sophiaApiKey: boolean; fal: boolean; openrouter: boolean };
      };
    };
    expect(report.supportBundlePath).toBeTruthy();
    expect(fs.existsSync(report.supportBundlePath!)).toBe(true);
    const stat = fs.statSync(report.supportBundlePath!);
    expect(stat.mode & 0o777).toBe(0o600);

    const rawFile = fs.readFileSync(report.supportBundlePath!, 'utf8');
    const parsedFile = JSON.parse(rawFile) as {
      schema: string;
      videoHardware: { preferredEncoder: string; hardwareAccelerated: boolean; lut3dSupported: boolean };
      byokConfiguredBooleans: { sophiaApiKey: boolean; fal: boolean; openrouter: boolean };
    };
    expect(parsedFile.schema).toBe('zai.support_bundle.v1');
    expect(parsedFile.videoHardware).toBeDefined();
    expect(parsedFile.byokConfiguredBooleans.sophiaApiKey).toBe(true);
    expect(parsedFile.byokConfiguredBooleans.fal).toBe(true);
    expect(parsedFile.byokConfiguredBooleans.openrouter).toBe(true);

    // Zero secret leakage in both disk bundle and stdout JSON
    for (const secret of secrets) {
      expect(rawFile).not.toContain(secret);
      expect(docRes.stdout).not.toContain(secret);
    }
  });
});
