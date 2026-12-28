/**
 * @vitest-environment node
 */
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { spawn, spawnSync } from 'node:child_process';
import { afterEach, describe, expect, it } from 'vitest';
import { buildZeroIpMasterZaiCliScript } from '../zai-master-installer';
import { ZAI_LOCAL_MCP_TOOL_NAMES } from '../zai-zero-ip-local-media-muscle';
import { buildZaiSovereignSkillsManifest } from '../zai-skills-manifest';

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function runCliAsync(
  args: string[],
  env: NodeJS.ProcessEnv,
  stdinText?: string,
  timeoutMs = 120_000,
): Promise<{ status: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { env, stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore
      }
      reject(new Error(`CLI timed out after ${timeoutMs}ms`));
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
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ status: code, stdout, stderr });
    });
    if (stdinText !== undefined) {
      child.stdin.write(stdinText);
    }
    child.stdin.end();
  });
}

function hasLocalChrome(): boolean {
  const candidates = [
    process.env.ZAI_CHROME_BIN,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Arc.app/Contents/MacOS/Arc',
  ].filter((p): p is string => Boolean(p));
  if (candidates.some((p) => fs.existsSync(p))) return true;
  return ['google-chrome', 'chromium', 'chromium-browser'].some(
    (b) => spawnSync('which', [b], { encoding: 'utf8' }).status === 0,
  );
}

function hasFfmpeg(): boolean {
  return spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' }).status === 0;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('Wave 107 — Zero-IP Live Website CDP Screencast Engine, Stem Hydration & Anti-Slide Gate', () => {
  it('preserves 9 local tools, zero drawtext/subtitles/ass filters, and Anti-Slide rules in skills manifest', () => {
    expect(ZAI_LOCAL_MCP_TOOL_NAMES).toHaveLength(9);
    const cliScript = buildZeroIpMasterZaiCliScript({ defaultMcpUrl: 'https://aff.mekongmind.com' });
    expect(cliScript).not.toContain('drawtext=');
    expect(cliScript).not.toContain('subtitles=');
    expect(cliScript).toContain('SLIDE_SLOP_REJECTED');
    expect(cliScript).toContain('BOT_WALL_ABORTED');
    expect(cliScript).toContain('hydrateViralPackStemsFromPayload');
    expect(cliScript).toContain('captureLiveCdpScreencastPack');

    const manifest = buildZaiSovereignSkillsManifest();
    expect(manifest.entries).toHaveLength(58);
    const cook = manifest.entries.find((e) => e.relativePath === '.claude/skills/zai-cook/SKILL.md');
    const review = manifest.entries.find((e) => e.relativePath === '.claude/skills/zai-review/SKILL.md');
    const rule = manifest.entries.find((e) => e.relativePath === '.claude/rules/zai-primary-workflow.md');
    const suntzu = manifest.entries.find((e) => e.relativePath === '.claude/agents/zai-suntzu.md');
    expect(cook?.content).toContain('#0F1016');
    expect(review?.content).toContain('SLIDE_SLOP_REJECTED');
    expect(rule?.content).toContain('SLIDE_SLOP_REJECTED');
    expect(suntzu?.content).toContain('SLIDE_SLOP_REJECTED');
  });

  it('W107-1: CDP live screencast discovers /pricing, skips 404 /product & /features, records 4 chapters + 3 spots, and aborts on bot-wall', async () => {
    if (!hasLocalChrome() || !hasFfmpeg()) return;

    const hits: Record<string, number> = {};
    const tallPageHtml = (heading: string, bodyExtra: string) => `<!doctype html>
<html>
<head><meta charset="utf-8"><title>${heading} — Refgrow Test SaaS</title>
<style>
  body { margin: 0; font-family: -apple-system, sans-serif; background: #0f172a; color: #f8fafc; }
  section { min-height: 760px; padding: 80px 64px; border-bottom: 1px solid #334155; }
  .card { background: #1e293b; border-radius: 16px; padding: 32px; margin-top: 24px; }
  a { color: #38bdf8; font-size: 20px; }
</style>
</head>
<body>
  <section id="hero"><h1>${heading}</h1><p>Real-time affiliate revenue tracking for SaaS founders.</p>${bodyExtra}</section>
  <section id="features"><h2>Automated Stripe Payouts</h2><div class="card">Zero spreadsheets, live MRR attribution.</div></section>
  <section id="pricing-preview"><h2>Transparent Pricing</h2><div class="card">$29/mo Starter · $79/mo Growth · $199/mo Scale</div></section>
  <section id="integrations"><h2>1-Click Integrations</h2><div class="card">Stripe, Paddle, LemonSqueezy, Webhooks</div></section>
</body>
</html>`;

    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0] || '/';
      hits[reqPath] = (hits[reqPath] || 0) + 1;
      if (reqPath === '/') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        res.end(tallPageHtml('Refgrow Affiliate OS', '<a href="/pricing">Pricing</a>'));
        return;
      }
      if (reqPath === '/pricing') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        res.end(tallPageHtml('Refgrow Pricing Plans', '<div class="card">Pro Plan $79/mo</div>'));
        return;
      }
      if (reqPath === '/bot-wall') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        res.end('<!doctype html><html><head><title>Just a moment...</title></head><body><div class="cf-turnstile">Verify you are human</div></body></html>');
        return;
      }
      res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><html><head><title>404 Page Not Found</title></head><body>Not found</body></html>');
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;
    const tmpHome = makeTempDir('sophia-w107-cdp-');
    const cliPath = path.join(tmpHome, 'cli.mjs');
    fs.writeFileSync(cliPath, buildZeroIpMasterZaiCliScript({ defaultMcpUrl: 'https://aff.mekongmind.com' }), { mode: 0o755 });

    try {
      // 1. Default fail-closed SSRF guard rejects localhost without test opt-in
      const ssrfRpc = JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'zai_local_capture_ui_proof', arguments: { url: `${baseUrl}/`, runId: 'ssrf-check' } },
      }) + '\n';
      const ssrfRes = await runCliAsync([cliPath, 'mcp', '--profile', 'alex'], { ...process.env, HOME: tmpHome }, ssrfRpc);
      expect(ssrfRes.status).toBe(0);
      const ssrfPayload = JSON.parse(JSON.parse(ssrfRes.stdout.trim()).result.content[0].text) as { ok: boolean; reason: string };
      expect(ssrfPayload.ok).toBe(false);
      expect(ssrfPayload.reason).toBe('INVALID_OR_UNSAFE_URL');

      // 2. Live CDP screencast capture with smart link discovery (never guesses /product or /features)
      const cdpEnv: NodeJS.ProcessEnv = {
        ...process.env,
        HOME: tmpHome,
        ZAI_ALLOW_LOCALHOST_CAPTURE_FOR_TEST: '1',
        ZAI_CDP_SETTLE_MS: '200',
        ZAI_CDP_CAPTURE_FPS: '6',
        ZAI_CDP_CLIP_SEC: '3.2',
      };
      const captureRpc = [
        JSON.stringify({
          jsonrpc: '2.0',
          id: 2,
          method: 'tools/call',
          params: { name: 'zai_local_capture_ui_proof', arguments: { url: `${baseUrl}/`, runId: 'live-cdp-1' } },
        }),
        JSON.stringify({
          jsonrpc: '2.0',
          id: 3,
          method: 'tools/call',
          params: { name: 'zai_local_capture_ui_proof', arguments: { url: `${baseUrl}/bot-wall`, runId: 'bot-wall-1' } },
        }),
      ].join('\n') + '\n';

      const capRes = await runCliAsync([cliPath, 'mcp', '--profile', 'alex'], cdpEnv, captureRpc, 120_000);
      expect(capRes.status).toBe(0);
      const lines = capRes.stdout.trim().split('\n').map((l) => JSON.parse(l) as { id: number; result: { content: Array<{ text: string }> } });
      const livePayload = JSON.parse(lines.find((l) => l.id === 2)!.result.content[0]!.text) as {
        ok: boolean;
        uiSource: string;
        hasLiveDomProof: boolean;
        capturedLiveScreencastCount: number;
        discoveredUrls: string[];
        chapterClips: Array<{ path: string }>;
        spotlightClips: Array<{ path: string }>;
      };
      expect(livePayload.ok, JSON.stringify(livePayload)).toBe(true);
      expect(livePayload.uiSource).toBe('live_dom_screencast');
      expect(livePayload.hasLiveDomProof).toBe(true);
      expect(livePayload.chapterClips).toHaveLength(4);
      expect(livePayload.spotlightClips).toHaveLength(3);
      expect(livePayload.capturedLiveScreencastCount).toBe(7);
      expect(livePayload.discoveredUrls).toContain(`${baseUrl}/pricing`);
      expect(hits['/product'] || 0).toBe(0);
      expect(hits['/features'] || 0).toBe(0);

      const uiDir = path.join(tmpHome, '.zai', 'profiles', 'alex', 'run', 'live-cdp-1', 'ui-proof');
      for (const n of [1, 2, 3, 4]) {
        expect(fs.existsSync(path.join(uiDir, `ui-chapter-${n}.mp4`))).toBe(true);
        expect(fs.existsSync(path.join(uiDir, `ui-view-${n}.png`))).toBe(true);
      }
      for (const n of [1, 2, 3]) {
        expect(fs.existsSync(path.join(uiDir, `ui-spot-${n}.mp4`))).toBe(true);
      }
      expect(fs.existsSync(path.join(uiDir, 'ui-proof-grid-2x2.png'))).toBe(true);

      // 3. Bot-wall aborts cleanly without bypassing CAPTCHA
      const botPayload = JSON.parse(lines.find((l) => l.id === 3)!.result.content[0]!.text) as {
        ok: boolean;
        status: string;
        reason: string;
      };
      expect(botPayload.ok).toBe(false);
      expect(botPayload.status).toBe('BOT_WALL_ABORTED');
      expect(botPayload.reason).toBe('ANTI_BOT_CHALLENGE_DETECTED');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }, 120_000);

  it('W107-2: runMcpProxy auto-hydrates allowlisted *.fal.media stems & word-timings.json, blocks non-fal hosts, and skips <7d cache', async () => {
    const fetchedPaths: string[] = [];
    const server = http.createServer((req, res) => {
      if (req.url === '/api/mcp' && req.method === 'POST') {
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => chunks.push(c));
        req.on('end', () => {
          const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) as { id?: number };
          const viralPackPayload = {
            ok: true,
            viralPack: {
              portraitUrl: 'https://v3.fal.media/files/w107/kol-portrait.png',
              ttsSegments: {
                hook: {
                  audioUrl: 'https://v3.fal.media/files/w107/hook.mp3',
                  durationSec: 3.2,
                  wordTimings: [{ word: 'Stop', startSec: 0, endSec: 0.4 }, { word: 'paying', startSec: 0.4, endSec: 0.9 }],
                },
                body: { audioUrl: 'https://v3.fal.media/files/w107/body.mp3', durationSec: 8.0 },
                cta: { audioUrl: 'https://evil.example.com/ssrf.mp3', durationSec: 2.0 },
                longChapters: [
                  {
                    audioUrl: 'https://fal.media/files/w107/ch1.mp3',
                    durationSec: 6.5,
                    wordTimings: [{ word: 'Welcome', startSec: 0, endSec: 0.6 }],
                  },
                ],
              },
              jobs: [
                { role: 'kol_hook', status: 'COMPLETED', mediaUrl: 'https://v3.fal.media/files/w107/kol-hook.mp4' },
                { role: 'foley', status: 'COMPLETED', mediaUrl: 'https://v3.fal.media/files/w107/foley.mp3' },
                { role: 'kol_trust', status: 'IN_PROGRESS', mediaUrl: 'https://v3.fal.media/files/w107/kol-trust.mp4' },
                { role: 'kol_cta', status: 'COMPLETED', mediaUrl: 'http://127.0.0.1/blocked.mp4' },
              ],
            },
          };
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(
            JSON.stringify({
              jsonrpc: '2.0',
              id: parsed.id ?? 1,
              result: { content: [{ type: 'text', text: JSON.stringify(viralPackPayload) }] },
            }),
          );
        });
        return;
      }
      fetchedPaths.push(req.url || '');
      res.writeHead(200, { 'content-type': 'application/octet-stream' });
      res.end(Buffer.from(`hydrated:${req.url}`));
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as AddressInfo).port;
    const tmpHome = makeTempDir('sophia-w107-hydrate-');
    const cliPath = path.join(tmpHome, 'cli.mjs');
    fs.writeFileSync(cliPath, buildZeroIpMasterZaiCliScript({ defaultMcpUrl: `http://127.0.0.1:${port}` }), { mode: 0o755 });

    const stemsDir = path.join(tmpHome, '.zai', 'profiles', 'alex', 'run', 'hydrate-run-1', 'work', 'viral-pack-assets');
    fs.mkdirSync(stemsDir, { recursive: true });
    // Pre-populate fresh (<7d) cached body-audio.mp3
    fs.writeFileSync(path.join(stemsDir, 'body-audio.mp3'), 'cached-body-sentinel');

    try {
      const rpc = JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'sophia_execute_marketing_campaign',
          arguments: { runId: 'hydrate-run-1', action: 'poll_viral_pack' },
        },
      }) + '\n';
      const env: NodeJS.ProcessEnv = {
        ...process.env,
        HOME: tmpHome,
        ZAI_SOPHIA_API_KEY: 'zai_master_test_key_107',
        ZAI_SOPHIA_MCP_URL: `http://127.0.0.1:${port}/api/mcp`,
        ZAI_ALLOW_LOCALHOST_CAPTURE_FOR_TEST: '1',
        ZAI_FAL_MEDIA_TEST_ORIGIN: `http://127.0.0.1:${port}`,
      };
      const res = await runCliAsync([cliPath, 'mcp', '--profile', 'alex'], env, rpc);
      expect(res.status).toBe(0);

      expect(fs.readFileSync(path.join(stemsDir, 'kol-portrait.png'), 'utf8')).toBe('hydrated:/files/w107/kol-portrait.png');
      expect(fs.readFileSync(path.join(stemsDir, 'hook-audio.mp3'), 'utf8')).toBe('hydrated:/files/w107/hook.mp3');
      expect(fs.readFileSync(path.join(stemsDir, 'tts-long-ch1.mp3'), 'utf8')).toBe('hydrated:/files/w107/ch1.mp3');
      expect(fs.readFileSync(path.join(stemsDir, 'kol-hook.mp4'), 'utf8')).toBe('hydrated:/files/w107/kol-hook.mp4');
      expect(fs.readFileSync(path.join(stemsDir, 'foley.mp3'), 'utf8')).toBe('hydrated:/files/w107/foley.mp3');

      // Fresh <7d cached stem was NOT re-downloaded
      expect(fs.readFileSync(path.join(stemsDir, 'body-audio.mp3'), 'utf8')).toBe('cached-body-sentinel');
      expect(fetchedPaths).not.toContain('/files/w107/body.mp3');

      // Non-fal.media URLs and IN_PROGRESS jobs were NOT downloaded
      expect(fs.existsSync(path.join(stemsDir, 'cta-audio.mp3'))).toBe(false);
      expect(fs.existsSync(path.join(stemsDir, 'kol-cta.mp4'))).toBe(false);
      expect(fs.existsSync(path.join(stemsDir, 'kol-trust.mp4'))).toBe(false);

      // word-timings.json was persisted
      const timings = JSON.parse(fs.readFileSync(path.join(stemsDir, 'word-timings.json'), 'utf8')) as Record<string, { durationSec?: number }>;
      expect(timings.hook?.durationSec).toBe(3.2);
      expect(timings.long_ch1?.durationSec).toBe(6.5);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('W107-3 & W107-4: muxes moving screencast MP4s into non-frozen 4K pack and enforces mechanical SLIDE_SLOP_REJECTED gate', async () => {
    if (!hasFfmpeg()) return;

    const tmpHome = makeTempDir('sophia-w107-mux-gate-');
    const cliPath = path.join(tmpHome, 'cli.mjs');
    fs.writeFileSync(cliPath, buildZeroIpMasterZaiCliScript({ defaultMcpUrl: 'https://aff.mekongmind.com' }), { mode: 0o755 });

    const runDir = path.join(tmpHome, '.zai', 'profiles', 'alex', 'run', 'moving-pack-1');
    const uiDir = path.join(runDir, 'ui-proof');
    const stemsDir = path.join(runDir, 'work', 'viral-pack-assets');
    fs.mkdirSync(uiDir, { recursive: true });
    fs.mkdirSync(stemsDir, { recursive: true });

    // Generate moving synthetic chapter & spotlight MP4s (testsrc2 guarantees continuous frame motion)
    for (const n of [1, 2, 3, 4]) {
      const chPath = path.join(uiDir, `ui-chapter-${n}.mp4`);
      const gen = spawnSync(
        'ffmpeg',
        ['-y', '-f', 'lavfi', '-i', `testsrc2=s=640x360:r=15:d=4`, '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', chPath],
        { encoding: 'utf8', timeout: 20_000 },
      );
      expect(gen.status).toBe(0);
    }
    for (const n of [1, 2, 3]) {
      const spPath = path.join(uiDir, `ui-spot-${n}.mp4`);
      const gen = spawnSync(
        'ffmpeg',
        ['-y', '-f', 'lavfi', '-i', `testsrc2=s=360x640:r=15:d=4`, '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', spPath],
        { encoding: 'utf8', timeout: 20_000 },
      );
      expect(gen.status).toBe(0);
    }
    // Moving KOL stem + 4s spoken audio stem
    spawnSync(
      'ffmpeg',
      ['-y', '-f', 'lavfi', '-i', 'testsrc2=s=360x640:r=15:d=4', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-an', path.join(stemsDir, 'kol-hook.mp4')],
      { encoding: 'utf8', timeout: 20_000 },
    );
    spawnSync(
      'ffmpeg',
      ['-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=4', '-c:a', 'libmp3lame', path.join(stemsDir, 'body-audio.mp3')],
      { encoding: 'utf8', timeout: 20_000 },
    );

    const muxRpc = JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: {
        name: 'zai_local_mux_or_remux_pack',
        arguments: {
          runId: 'moving-pack-1',
          targetDomain: 'refgrow.com',
          calloutBadges: ['Refgrow Live Pricing'],
          captions: [{ slot: 'long_ch1', startSec: 0.5, endSec: 2.5, text: 'Real scrolling Refgrow pricing' }],
        },
      },
    }) + '\n';

    const muxRes = await runCliAsync([cliPath, 'mcp', '--profile', 'alex'], { ...process.env, HOME: tmpHome }, muxRpc, 120_000);
    expect(muxRes.status).toBe(0);
    const muxPayload = JSON.parse(JSON.parse(muxRes.stdout.trim()).result.content[0].text) as {
      ok: boolean;
      uiSource: string;
      liveScreencastClipCount: number;
      spotlightScreencastClipCount: number;
      muxedSlots: string[];
    };
    expect(muxPayload.ok).toBe(true);
    expect(muxPayload.uiSource).toBe('live_dom_screencast');
    expect(muxPayload.liveScreencastClipCount).toBe(4);
    expect(muxPayload.spotlightScreencastClipCount).toBe(3);
    expect(muxPayload.muxedSlots).toEqual(['long_01', 'short_01', 'short_02', 'short_03']);

    // Verify long_01.mp4 has audio stream
    const longPath = path.join(runDir, 'pack', 'long_01.mp4');
    const audioProbe = spawnSync(
      'ffprobe',
      ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=codec_type', '-of', 'default=noprint_wrappers=1:nokey=1', longPath],
      { encoding: 'utf8', timeout: 10_000 },
    );
    expect(audioProbe.stdout.trim()).toContain('audio');

    // W107-4a: Moving pack PASSES zai_local_record_visual_verdict
    const passRpc = JSON.stringify({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: {
        name: 'zai_local_record_visual_verdict',
        arguments: {
          runId: 'moving-pack-1',
          gate: 'post',
          verdict: 'PASS',
          uiProofVisible: true,
          humanHeadFramingIntact: true,
          badgeMatchesVisual: true,
          threeShortsDistinct: true,
          captionSafeZoneClear: true,
        },
      },
    }) + '\n';
    const passRes = await runCliAsync([cliPath, 'mcp', '--profile', 'alex'], { ...process.env, HOME: tmpHome }, passRpc);
    expect(passRes.status).toBe(0);
    const passPayload = JSON.parse(JSON.parse(passRes.stdout.trim()).result.content[0].text) as { ok: boolean; status: string; verdict: string };
    expect(passPayload.ok).toBe(true);
    expect(passPayload.status).toBe('VISUAL_VERDICT_RECORDED');
    expect(passPayload.verdict).toBe('PASS');

    // W107-4b: Static 10s dark slide MP4 is mechanically REJECTED with SLIDE_SLOP_REJECTED
    const slopRunDir = path.join(tmpHome, '.zai', 'profiles', 'alex', 'run', 'slide-slop-1');
    const slopPackDir = path.join(slopRunDir, 'pack');
    fs.mkdirSync(slopPackDir, { recursive: true });
    for (const sheet of ['long-01-all-scenes-grid.png', 'short-01-all-scenes-grid.png', 'short-02-all-scenes-grid.png', 'short-03-all-scenes-grid.png']) {
      fs.writeFileSync(path.join(slopPackDir, sheet), Buffer.alloc(1024, 0x55));
    }
    const staticSlopMp4 = path.join(slopPackDir, 'long_01.mp4');
    const genStatic = spawnSync(
      'ffmpeg',
      ['-y', '-f', 'lavfi', '-i', 'color=c=#0F1016:s=640x360:r=15:d=10', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', staticSlopMp4],
      { encoding: 'utf8', timeout: 20_000 },
    );
    expect(genStatic.status).toBe(0);

    const slopRpc = JSON.stringify({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'zai_local_record_visual_verdict',
        arguments: {
          runId: 'slide-slop-1',
          gate: 'post',
          verdict: 'PASS',
          uiProofVisible: true,
          humanHeadFramingIntact: true,
          badgeMatchesVisual: true,
          threeShortsDistinct: true,
          captionSafeZoneClear: true,
        },
      },
    }) + '\n';
    const slopRes = await runCliAsync([cliPath, 'mcp', '--profile', 'alex'], { ...process.env, HOME: tmpHome }, slopRpc);
    expect(slopRes.status).toBe(0);
    const slopPayload = JSON.parse(JSON.parse(slopRes.stdout.trim()).result.content[0].text) as {
      ok: boolean;
      status: string;
      slot: string;
      frozenRatio: number;
    };
    expect(slopPayload.ok).toBe(false);
    expect(slopPayload.status).toBe('SLIDE_SLOP_REJECTED');
    expect(slopPayload.slot).toBe('long_01.mp4');
    expect(slopPayload.frozenRatio).toBeGreaterThan(0.35);
  }, 120_000);
});
