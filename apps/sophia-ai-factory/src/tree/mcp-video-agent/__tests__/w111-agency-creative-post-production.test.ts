/**
 * @vitest-environment node
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { afterEach, describe, expect, it } from 'vitest';
import {
  AGENCY_EDL_SCHEMA_VERSION,
  AgencyEdlV1Schema,
  buildOneCheckpointPreviewHtml,
  compileDefaultAgencyEdlFromBrief,
  compileTenTagCinematographyPrompt,
  evaluateAgencyCopyAndTemplateGate,
  evaluateFiveDimensionTasteRubric,
  lintAndCompileAgencyCinematographyPrompt,
} from '../agency-director';
import { SOPHIA_SELF_SELLING_STRATEGY_BRIEF } from '../marketing-execution/global-marketing-strategy-brief';
import { buildZeroIpMasterZaiCliScript } from '../zai-master-installer';
import { ZAI_LOCAL_MCP_TOOL_NAMES } from '../zai-zero-ip-local-media-muscle';
import { MCP_TOOL_DESCRIPTORS } from '../mcp-tool-definitions';
import { buildZaiSovereignSkillsManifest } from '../zai-skills-manifest';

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
          // continue scanning
        }
      }
      reject(new Error(`No MCP response id=2 for ${toolName}. stdout=${stdout.slice(-300)} stderr=${stderr.slice(-300)}`));
    });

    const initReq = JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'w111-test', version: '1.0.0' } },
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

describe('Wave 111 — Agency Creative Post-Production Engine', () => {
  describe('1. Zero AGPL / Zero Remotion / Zero muapi Guard & Firewall', () => {
    it('package.json has 0 remotion/muapi deps and cli.mjs stays < 380_000 bytes with 27 MCP tools & 58 skills', () => {
      const pkgPath = path.resolve(process.cwd(), 'package.json');
      const pkgRaw = fs.readFileSync(pkgPath, 'utf8');
      expect(pkgRaw).not.toMatch(/remotion/i);
      expect(pkgRaw).not.toMatch(/muapi/i);

      const cliScript = buildZeroIpMasterZaiCliScript({
        defaultMcpUrl: 'https://aff.mekongmind.com',
      });
      expect(Buffer.byteLength(cliScript, 'utf8')).toBeLessThan(380_000);
      expect(cliScript).not.toContain('sine=frequency=220');
      expect(cliScript).toContain('ensureLocalArithmeticSfxBank');
      expect(cliScript).toContain('measureUnplannedFrameDiffJerks');
      expect(cliScript).toContain('renderDomFocalCardMotionClip');

      const tmpDir = makeTempDir('w111-syntax-');
      const cliPath = path.join(tmpDir, 'cli.mjs');
      fs.writeFileSync(cliPath, cliScript, 'utf8');
      const syntax = spawnSync(process.execPath, ['--check', cliPath], { encoding: 'utf8' });
      expect(syntax.status).toBe(0);

      expect(MCP_TOOL_DESCRIPTORS.length).toBe(18);
      expect(ZAI_LOCAL_MCP_TOOL_NAMES.length).toBe(9);
      expect(MCP_TOOL_DESCRIPTORS.length + ZAI_LOCAL_MCP_TOOL_NAMES.length).toBe(27);
      expect(buildZaiSovereignSkillsManifest().entries.length).toBe(59);
    });
  });

  describe('2. Non-Linear Agency EDL & Dual-Clock Coherence', () => {
    it('adapts beat order dynamically by SchwartzAwarenessStage and locks Dual-Clock rules', () => {
      const problemEdl = compileDefaultAgencyEdlFromBrief({
        productDomain: 'aff.mekongmind.com',
        productName: 'Sophia AI Factory',
        presentationMode: 'kol_and_screen',
        targetSchwartzStage: 'problem_aware',
        brief: SOPHIA_SELF_SELLING_STRATEGY_BRIEF,
      });

      expect(problemEdl.schemaVersion).toBe(AGENCY_EDL_SCHEMA_VERSION);
      expect(problemEdl.clockMode).toBe('narrative_word_timings');
      expect(problemEdl.beats.map((b) => b.role)).toEqual([
        'pattern_interrupt',
        'pain_visualization',
        'product_focal_reveal',
        'verifiable_proof',
        'transparent_offer_cta',
      ]);
      expect(problemEdl.beats.every((b) => b.cutFramePrePopulated === true)).toBe(true);

      const productAwareEdl = compileDefaultAgencyEdlFromBrief({
        productDomain: 'aff.mekongmind.com',
        productName: 'Sophia AI Factory',
        presentationMode: 'screen_only',
        targetSchwartzStage: 'product_aware',
        brief: SOPHIA_SELF_SELLING_STRATEGY_BRIEF,
      });

      expect(productAwareEdl.clockMode).toBe('soundtrack_backbeat');
      expect(productAwareEdl.minShotDurationSec).toBeGreaterThanOrEqual(3.5);
      expect(productAwareEdl.beats.every((b) => b.durationSec >= 3.5)).toBe(true);
      expect(productAwareEdl.beats.map((b) => b.role)).toEqual([
        'pattern_interrupt',
        'verifiable_proof',
        'value_roi_delta',
        'product_focal_reveal',
        'transparent_offer_cta',
      ]);

      const subIds = productAwareEdl.controlledVariantMatrix.variants.map((v) => v.subIdSuffix);
      expect(new Set(subIds).size).toBe(3);
      expect(productAwareEdl.controlledVariantMatrix.unchangedControls).toContain('product_ui_proof');
      expect(productAwareEdl.controlledVariantMatrix.unchangedControls).toContain('verified_claims');
    });

    it('rejects vague buzzword visualArgument, Dual-Clock conflicts, and tick spam', () => {
      const valid = compileDefaultAgencyEdlFromBrief({
        productDomain: 'example.com',
        presentationMode: 'kol_and_screen',
      });

      const buzzwordFail = AgencyEdlV1Schema.safeParse({
        ...valid,
        visualArgument: 'A cinematic Apple-like premium video showcase',
      });
      expect(buzzwordFail.success).toBe(false);

      const dualClockFail = AgencyEdlV1Schema.safeParse({
        ...valid,
        presentationMode: 'kol_and_screen',
        clockMode: 'soundtrack_backbeat',
        cutsPerMinute: 12,
        minShotDurationSec: 3.5,
      });
      expect(dualClockFail.success).toBe(false);

      const tickSpamFail = AgencyEdlV1Schema.safeParse({
        ...valid,
        beats: valid.beats.map((b, idx) =>
          idx === 0
            ? {
                ...b,
                sfxCues: [
                  { kind: 'tick', atOffsetSec: 0.1 },
                  { kind: 'tick', atOffsetSec: 0.4 },
                  { kind: 'tick', atOffsetSec: 0.8 },
                ],
              }
            : b,
        ),
      });
      expect(tickSpamFail.success).toBe(false);
    });
  });

  describe('3. Copy-Budget & Anti-Template Gate (check-copy MIT port)', () => {
    it('passes crisp real SaaS product copy within word-budget limits', () => {
      const edl = compileDefaultAgencyEdlFromBrief({
        productDomain: 'aff.mekongmind.com',
        productName: 'Sophia AI Factory',
        presentationMode: 'kol_and_screen',
      });
      const res = evaluateAgencyCopyAndTemplateGate({
        edl,
        accentHexesInFrame: ['#6366F1'],
      });
      expect(res.passed).toBe(true);
      expect(res.wordsPerSecond).toBeLessThanOrEqual(4.5);
      expect(res.headlineViolations).toHaveLength(0);
      expect(res.cardViolations).toHaveLength(0);
      expect(res.templateSlopTells).toHaveLength(0);
    });

    it('fails closed on > 4.5 wps, > 12-word headlines, > 30-word cards, and AI-slop phrases', () => {
      const res = evaluateAgencyCopyAndTemplateGate({
        runtimeSec: 4,
        headlines: [
          'Unlock the power of Acme Corp to revolutionize your entire B2B workflow today without limits',
        ],
        cards: [
          'This game-changer is not just a tool but a massive paragraph with way more than thirty words repeated over and over again so the viewer cannot possibly read it during a short SaaS product demo beat on mobile screens anywhere.',
        ],
        accentHexesInFrame: ['#6366F1', '#F59E0B'],
      });
      expect(res.passed).toBe(false);
      expect(res.wordsPerSecond).toBeGreaterThan(4.5);
      expect(res.headlineViolations.length).toBeGreaterThan(0);
      expect(res.cardViolations.length).toBeGreaterThan(0);
      expect(res.templateSlopTells).toContain('unlock the power of');
      expect(res.templateSlopTells).toContain('acme corp');
      expect(res.templateSlopTells.some((t) => t.startsWith('multiple_competing_accents'))).toBe(
        true,
      );
    });

    it('evaluates 5-Dimension Blind Taste Rubric and emits XSS-safe 1-Checkpoint Preview HTML', () => {
      const logoSwapFail = evaluateFiveDimensionTasteRubric({
        specificity: true,
        clarity: true,
        continuity: true,
        contrast: true,
        finish: true,
        couldSwapLogoToUnrelatedSaas: true,
      });
      expect(logoSwapFail.passed).toBe(false);
      expect(logoSwapFail.verdict).toBe('TASTE_REJECTED');

      const tastePass = evaluateFiveDimensionTasteRubric({
        specificity: true,
        clarity: true,
        continuity: true,
        contrast: true,
        finish: true,
        couldSwapLogoToUnrelatedSaas: false,
      });
      expect(tastePass.passed).toBe(true);
      expect(tastePass.verdict).toBe('TASTE_PASS');

      const html = buildOneCheckpointPreviewHtml({
        campaignTitle: 'Sophia <script>alert(1)</script> Demo',
        previewVideoSrc: 'checkpoint-preview.mp4',
        beatScripts: [
          {
            beatId: 'beat_01',
            role: 'pattern_interrupt',
            spokenOrCardText: 'Cut manual edits <img src=x onerror=alert(1)>',
          },
        ],
        metrics: {
          wordsPerSecond: 3.1,
          avDriftSec: 0.02,
          sfxCueCount: 4,
          unplannedJerkCount: 0,
        },
      });
      expect(html).not.toContain('<script>alert(1)</script>');
      expect(html).not.toContain('<img src=x onerror=alert(1)>');
      expect(html).toContain('Candidate_Alpha');
      expect(html).toContain('Candidate_Beta');
      expect(html).toContain('checkpoint-preview.mp4');
    });
  });

  describe('4. 10-Tag Cinematography & Product Preservation Linter', () => {
    it('strips buzzwords, flags contradictory camera vectors, and injects anti-fake-dashboard preservation tags', () => {
      const res = lintAndCompileAgencyCinematographyPrompt(
        'Epic 8K unreal engine 5 studio desk shot, dolly in while dolly out slowly, pan left and pan right across laptop',
        {
          productDomain: 'aff.mekongmind.com',
          mustPreserveBrandTokens: ['Sophia AI Factory'],
          approvedClaims: ['$2.17 BYOK pack'],
          prohibitedClaims: ['guaranteed income'],
          forbidInventedDashboard: true,
        },
      );

      expect(res.strippedBuzzwords).toContain('8k');
      expect(res.strippedBuzzwords).toContain('epic');
      expect(res.strippedBuzzwords).toContain('unreal engine 5');
      expect(res.hasContradictions).toBe(true);
      expect(res.contradictoryCameraVectors).toContain('dolly in vs dolly out');
      expect(res.contradictoryCameraVectors).toContain('pan left vs pan right');
      expect(res.preserveGuardrailsAppended).toBe(true);
      expect(res.compiledPrompt).toContain('[PRESERVE]');
      expect(res.compiledPrompt).toContain('strictly NO fake dashboard UI text');
      expect(res.compiledPrompt).not.toMatch(/\b8k\b/i);
      expect(res.compiledPrompt).not.toMatch(/\bunreal engine\b/i);

      const tagged = compileTenTagCinematographyPrompt({
        scene: 'Sunlit creator studio desk',
        subject: 'Founder reviewing workflow notes',
        composition: 'Medium-wide 9:16 waist-up',
        camera: 'Steady subtle micro-parallax',
        lens: '35mm f/2.0',
        light: '5400K window key light from camera left',
        style: 'Natural documentary realism',
        sound: 'Ambient room tone only',
        timing: '4 seconds continuous shot',
        preserve: 'Clean desk without invented screens',
      });
      expect(tagged.compiledPrompt).toContain('[SCENE]');
      expect(tagged.compiledPrompt).toContain('[PRESERVE]');
      expect(tagged.hasContradictions).toBe(false);
    });
  });

  describe('5. Real FFmpeg Arithmetic Foley SFX + 1-Checkpoint Preview + jerk Microscope + MCP Multiplex', () => {
    it.skipIf(!hasFfmpeg())(
      'synthesizes 48kHz SFX bank, renders checkpoint-preview.mp4 + XSS-safe checkpoint.html, verifies bt709 + avDrift <= 0.08 + jerk stats, and enforces COPY_BUDGET_OR_TEMPLATE_SLOP_REJECTED',
      async () => {
        const tmpRoot = makeTempDir('w111-e2e-');
        const zaiHome = path.join(tmpRoot, 'zai-home');
        const cliPath = path.join(tmpRoot, 'cli.mjs');
        fs.writeFileSync(
          cliPath,
          buildZeroIpMasterZaiCliScript({ defaultMcpUrl: 'https://aff.mekongmind.com' }),
          'utf8',
        );
        const env: NodeJS.ProcessEnv = {
          ...process.env,
          ZAI_HOME: zaiHome,
          ZAI_CHROME_BIN: '/nonexistent-chrome-for-fast-test',
        };
        const runId = 'w111-sfx-test';

        // 1) Multiplexed compile_agency_edl & blind_taste_ballot
        const edlRes = await callLocalMcpTool(cliPath, env, 'zai_local_marketing_playbook', {
          action: 'compile_agency_edl',
          runId,
          targetDomain: 'aff.mekongmind.com',
          brandName: 'Sophia AI Factory',
          presentationMode: 'screen_only',
          targetSchwartzStage: 'product_aware',
        });
        expect(edlRes.ok).toBe(true);
        const edlObj = edlRes.edl as { clockMode?: string; schemaVersion?: string };
        expect(edlObj.schemaVersion).toBe('zai.agency_edl.v1');
        expect(edlObj.clockMode).toBe('soundtrack_backbeat');

        const ballotFail = await callLocalMcpTool(cliPath, env, 'zai_local_marketing_playbook', {
          action: 'blind_taste_ballot',
          blindTasteDimensions: {
            specificity: true,
            clarity: true,
            continuity: true,
            contrast: true,
            finish: true,
            couldSwapLogoToUnrelatedSaas: true,
          },
        });
        expect(ballotFail.ok).toBe(false);
        expect(ballotFail.verdict).toBe('TASTE_REJECTED');

        // 2) Run 1-Checkpoint Preview with Arithmetic Foley SFX enabled
        const cpRes = await callLocalMcpTool(cliPath, env, 'zai_local_mux_or_remux_pack', {
          runId,
          brandName: 'Sophia <script>alert(1)</script>',
          targetDomain: 'aff.mekongmind.com',
          presentationMode: 'screen_only',
          sfxEnabled: true,
          tonalArc: true,
          checkpointOnly: true,
        });
        expect(cpRes.ok).toBe(true);
        expect(cpRes.status).toBe('CHECKPOINT_PREVIEW_READY');
        expect(cpRes.audioBedKind).toBe('warm_fifth_ambient_pad');
        expect(Number(cpRes.sfxCuesPlaced)).toBeGreaterThan(0);

        // Verify 5 arithmetic 48kHz WAVs exist in work/sfx-bank/
        const cpMp4Path = String(cpRes.checkpointPreviewMp4);
        const runDir = path.resolve(path.dirname(cpMp4Path), '..');
        const sfxDir = path.join(runDir, 'work', 'sfx-bank');
        for (const wav of ['thump.wav', 'swell.wav', 'ping.wav', 'click.wav', 'tick.wav']) {
          const wavPath = path.join(sfxDir, wav);
          expect(fs.existsSync(wavPath)).toBe(true);
          const sr = spawnSync(
            'ffprobe',
            ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=sample_rate', '-of', 'default=noprint_wrappers=1:nokey=1', wavPath],
            { encoding: 'utf8' },
          );
          expect(sr.stdout.trim()).toBe('48000');
        }

        // Verify checkpoint.html is XSS-escaped and blinded
        const cpHtmlPath = String(cpRes.checkpointHtmlPath);
        expect(fs.existsSync(cpMp4Path)).toBe(true);
        expect(fs.existsSync(cpHtmlPath)).toBe(true);
        const cpHtml = fs.readFileSync(cpHtmlPath, 'utf8');
        expect(cpHtml).not.toContain('<script>alert(1)</script>');
        expect(cpHtml).toContain('Candidate_Alpha');
        expect(cpHtml).toContain('Candidate_Beta');

        // 3) Inspect checkpoint-preview.mp4 with qa_bundle & pops -> verify bt709, avDrift <= 0.08, jerk metrics
        const qaRes = await callLocalMcpTool(cliPath, env, 'zai_local_inspect_video', {
          videoPath: cpMp4Path,
          mode: 'qa_bundle',
          runId,
          expectedCutTimesSec: [3.0],
        });
        expect(qaRes.ok).toBe(true);
        expect(qaRes.colorSpace).toBe('bt709');
        expect(Number(qaRes.avDriftSec)).toBeLessThanOrEqual(0.08);
        expect(typeof qaRes.unplannedJerkCount).toBe('number');
        expect(typeof qaRes.maxUnplannedFrameDiff).toBe('number');

        const popsRes = await callLocalMcpTool(cliPath, env, 'zai_local_inspect_video', {
          videoPath: cpMp4Path,
          mode: 'pops',
          runId,
          expectedCutTimesSec: [3.0],
        });
        expect(popsRes.ok).toBe(true);
        expect(typeof popsRes.unplannedJerkCount).toBe('number');
        expect(typeof popsRes.maxUnplannedFrameDiff).toBe('number');

        // 4) Run full pack remux with sfxEnabled: true and verify COPY_BUDGET_OR_TEMPLATE_SLOP_REJECTED gate
        const packRes = await callLocalMcpTool(cliPath, env, 'zai_local_mux_or_remux_pack', {
          runId,
          brandName: 'Sophia AI Factory',
          targetDomain: 'aff.mekongmind.com',
          presentationMode: 'screen_only',
          sfxEnabled: true,
        });
        expect(packRes.ok).toBe(true);
        expect(packRes.status).toBe('REMUX_PACK_READY');
        expect(Number(packRes.sfxCuesPlaced)).toBeGreaterThan(0);

        const verdictFail = await callLocalMcpTool(cliPath, env, 'zai_local_record_visual_verdict', {
          runId,
          gate: 'post',
          verdict: 'PASS',
          uiProofVisible: true,
          humanHeadFramingIntact: true,
          badgeMatchesVisual: true,
          threeShortsDistinct: true,
          captionSafeZoneClear: true,
          allowEditorialFallback: true,
          copyBudgetCheck: {
            wordsPerSecond: 6.2,
            maxWordsPerSecond: 99,
            maxHeadlineWordCount: 16,
            templateSlopTells: ['unlock the power of'],
          },
        });
        expect(verdictFail.ok).toBe(false);
        expect(verdictFail.status).toBe('COPY_BUDGET_OR_TEMPLATE_SLOP_REJECTED');

        const partialTasteFail = await callLocalMcpTool(cliPath, env, 'zai_local_record_visual_verdict', {
          runId,
          gate: 'post',
          verdict: 'PASS',
          uiProofVisible: true,
          humanHeadFramingIntact: true,
          badgeMatchesVisual: true,
          threeShortsDistinct: true,
          captionSafeZoneClear: true,
          allowEditorialFallback: true,
          blindTasteDimensions: {
            specificity: true,
            clarity: true,
          },
        });
        expect(partialTasteFail.ok).toBe(false);
        expect(partialTasteFail.status).toBe('COPY_BUDGET_OR_TEMPLATE_SLOP_REJECTED');
      },
      120_000,
    );
  });
});
