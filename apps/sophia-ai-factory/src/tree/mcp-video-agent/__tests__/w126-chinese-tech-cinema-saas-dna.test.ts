import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AgencyTransitionVerbSchema,
  CHINESE_TECH_CINEMA_TRANSITION_VERBS,
  SPLIT_DOMAIN_KOL_MICRO_GRAIN_VF,
  alignIncomingShotToMatchCutCentroid,
  buildSplitDomainOpticalSpec,
  computeCentroidMatchCutDelta,
  deriveBrandAmbientBacklightHex,
  evaluateJianyingVelocityCurve,
  evaluateKeynoteHeroMetricSlamScale,
  lintPhysicalTechCinemaBrollPrompt,
  planLiubaiSilenceDropWindows,
  selectWinningCinemaCandidate,
  warpProgressWithJianyingVelocityCurve,
} from '../agency-director';
import {
  FAL_VEO31_FAST_FLF2V_MODEL,
  submitFlf2vPortalBridgeJob,
} from '@/tree/video/realism/flf2v-portal-bridge-client';
import {
  pollViralPackInWorkerRam,
  submitViralPackInWorkerRam,
} from '../marketing-execution/byok-fal-viral-pack-queue';
import { SynthesizeByokFalMediaInputSchema } from '../marketing-execution/marketing-execution-schemas';
import { buildZeroIpMasterZaiCliScript } from '../zai-master-installer';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Wave 126 — Chinese Industrial Tech-Cinema Director × SaaS DNA', () => {
  it('supports all 8+ Chinese Tech-Cinema transition verbs alongside legacy Wave 111 verbs', () => {
    for (const verb of CHINESE_TECH_CINEMA_TRANSITION_VERBS) {
      expect(AgencyTransitionVerbSchema.safeParse(verb).success).toBe(true);
    }
    expect(CHINESE_TECH_CINEMA_TRANSITION_VERBS).toContain('centroid_match_cut');
    expect(CHINESE_TECH_CINEMA_TRANSITION_VERBS).toContain('flf2v_screen_portal_push');
    expect(CHINESE_TECH_CINEMA_TRANSITION_VERBS).toContain('jianying_velocity_whip');
    expect(CHINESE_TECH_CINEMA_TRANSITION_VERBS).toContain('liubai_silence_drop_cut');
  });

  it('aligns incoming SaaS UI shot centroid within <= 0.18 normalized foveal delta', () => {
    const exitFocal = { x: 0.66, y: 0.36, label: 'kol_gaze_hand' };
    const matched = alignIncomingShotToMatchCutCentroid(exitFocal, [
      { x: 0.18, y: 0.82, label: 'footer_cta' },
      { x: 0.61, y: 0.42, label: 'pricing_hero_card' },
    ]);
    expect(matched.aligned).toBe(true);
    expect(matched.verb).toBe('centroid_match_cut');
    expect(matched.delta).toBeLessThanOrEqual(0.18);
    expect(matched.matchedLandmarkIndex).toBe(1);
    expect(matched.synthesizedCropAnchor).toBe(false);

    // When all landmarks are far, synthesizes a crop anchor pulled inside <= 0.18
    const pulled = alignIncomingShotToMatchCutCentroid(exitFocal, [
      { x: 0.12, y: 0.88, label: 'far_corner' },
    ]);
    expect(pulled.aligned).toBe(true);
    expect(pulled.synthesizedCropAnchor).toBe(true);
    expect(pulled.delta).toBeLessThanOrEqual(0.18);
    expect(computeCentroidMatchCutDelta(exitFocal, pulled.incomingFocal)).toBeLessThanOrEqual(0.18);
  });

  it('strips sci-fi slop from B-roll prompts and rewrites into physical MediaStorm tech cinema', () => {
    const res = lintPhysicalTechCinemaBrollPrompt(
      'Cinematic floating hologram and glowing brain above a cyberpunk grid with sci-fi hud and matrix code',
    );
    expect(res.wasRewritten).toBe(true);
    expect(res.strippedSlopTokens.length).toBeGreaterThanOrEqual(5);
    expect(res.unstrippedSciFiSlopCount).toBe(0);
    expect(res.cleanedPrompt).toContain('brushed anodized aluminum');
    expect(res.cleanedPrompt).toContain('5400K');
  });

  it('selects deterministic ViMax K=3 DOP candidate winner', () => {
    const res = selectWinningCinemaCandidate([
      {
        candidateId: 'cand_a',
        eyeLineVectorScore: 0.72,
        negativeSpaceCalloutScore: 0.65,
        colorTempContinuityScore: 0.7,
        focalSharpnessScore: 0.75,
      },
      {
        candidateId: 'cand_b',
        eyeLineVectorScore: 0.94,
        negativeSpaceCalloutScore: 0.91,
        colorTempContinuityScore: 0.89,
        focalSharpnessScore: 0.95,
      },
      {
        candidateId: 'cand_c',
        eyeLineVectorScore: 0.81,
        negativeSpaceCalloutScore: 0.8,
        colorTempContinuityScore: 0.78,
        focalSharpnessScore: 0.82,
      },
    ]);
    expect(res.winner.candidateId).toBe('cand_b');
    expect(res.winnerIndex).toBe(1);
    expect(res.candidateCount).toBe(3);
    expect(res.rejectedCount).toBe(2);
    expect(res.ranked[0]!.compositeScore).toBeGreaterThan(res.ranked[1]!.compositeScore);
  });

  it('evaluates Jianying Cubic-Bezier velocity curve, 0.28s liubai windows, and Keynote Slam scale', () => {
    expect(evaluateJianyingVelocityCurve(0.22, 'montage_snap')).toBeGreaterThanOrEqual(2.0);
    expect(evaluateJianyingVelocityCurve(0.88, 'montage_snap')).toBeCloseTo(0.94, 2);
    expect(warpProgressWithJianyingVelocityCurve(0, 'montage_snap')).toBe(0);
    expect(warpProgressWithJianyingVelocityCurve(1, 'montage_snap')).toBe(1);
    expect(warpProgressWithJianyingVelocityCurve(0.35, 'montage_snap')).toBeGreaterThan(0.42);

    const windows = planLiubaiSilenceDropWindows([8.4], 15);
    expect(windows).toHaveLength(1);
    expect(windows[0]!.preRiserDurationSec).toBeCloseTo(0.42, 2);
    expect(windows[0]!.silenceDropDurationSec).toBeCloseTo(0.28, 2);
    expect(windows[0]!.floorDb).toBe(-54);

    expect(evaluateKeynoteHeroMetricSlamScale(0, 6)).toBeCloseTo(1.16, 2);
    expect(evaluateKeynoteHeroMetricSlamScale(6, 6)).toBe(1.0);
  });

  it('builds Split-Domain Optical V2 spec with 12% brand ambient backlight and strictly 0 UI grain', () => {
    const matte = deriveBrandAmbientBacklightHex('#6366F1', '#0B1120', 0.12);
    expect(matte).toMatch(/^#[0-9A-F]{6}$/);
    expect(matte).not.toBe('#0B1120');

    const spec = buildSplitDomainOpticalSpec({ brandHex: '#10B981' });
    expect(spec.kolAndBrollDomain.lumaOnlyMicroGrainVf).toBe(SPLIT_DOMAIN_KOL_MICRO_GRAIN_VF);
    expect(spec.kolAndBrollDomain.chromaGrainStrength).toBe(0);
    expect(spec.saasUiDomain.uiDomainGrainStrength).toBe(0);
    expect(spec.saasUiDomain.brandHexMaxDeltaE).toBe(1.5);
    expect(spec.saasUiDomain.ambientBacklightHex).toBe(
      deriveBrandAmbientBacklightHex('#10B981', '#0B1120', 0.12),
    );
  });
});

describe('Wave 126 — FLF2V Portal Client, Phase-2 MMAudio-v2, & ViMax Partial Re-Shoot', () => {
  it('validates SSRF URLs and submits fal-ai/veo3.1/fast/first-last-frame-to-video with catalog pricing', async () => {
    const blocked = await submitFlf2vPortalBridgeJob({
      apiKey: 'fal-test-key',
      firstFrameUrl: 'http://127.0.0.1/kol.png',
      lastFrameUrl: 'https://v3.fal.media/files/ui-frame0.png',
    });
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.error.code).toBe('INVALID_MEDIA_URL');

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          request_id: 'req_flf2v_01',
          status: 'IN_QUEUE',
          status_url: 'https://queue.fal.run/fal-ai/veo3.1/fast/first-last-frame-to-video/requests/req_flf2v_01/status',
          response_url: 'https://queue.fal.run/fal-ai/veo3.1/fast/first-last-frame-to-video/requests/req_flf2v_01',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const okRes = await submitFlf2vPortalBridgeJob({
      apiKey: 'fal-test-key',
      firstFrameUrl: 'https://v3.fal.media/files/kol-last-frame.png',
      lastFrameUrl: 'https://v3.fal.media/files/ui-frame-0.png',
      durationSec: 4,
    });
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.value.modelId).toBe(FAL_VEO31_FAST_FLF2V_MODEL);
      expect(okRes.value.estimatedCostUsd).toBe(0.4);
      expect(okRes.value.estimatedCostCents).toBe(40);
    }
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [calledUrl, init] = fetchSpy.mock.calls[0]!;
    expect(String(calledUrl)).toContain(FAL_VEO31_FAST_FLF2V_MODEL);
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    expect(body.first_frame_url).toBe('https://v3.fal.media/files/kol-last-frame.png');
    expect(body.last_frame_url).toBe('https://v3.fal.media/files/ui-frame-0.png');
    expect(body.generate_audio).toBe(false);
  });

  it('executes ViMax single-stem partial re-shoot (reshootOnlyJobKey) billing ONLY 1 stem', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          request_id: 'req_broll1_reshoot',
          status: 'IN_QUEUE',
          status_url: 'https://queue.fal.run/fal-ai/veo3.1/fast/requests/req_broll1_reshoot/status',
          response_url: 'https://queue.fal.run/fal-ai/veo3.1/fast/requests/req_broll1_reshoot',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const parsed = SynthesizeByokFalMediaInputSchema.parse({
      mode: 'submit_viral_pack',
      reshootOnlyJobKey: 'broll_1',
      brollPrompt1: 'Floating hologram over glowing brain in a SaaS studio desk',
    });

    const result = await submitViralPackInWorkerRam({
      falKey: 'fal-test-key',
      maskedKey: 'fal-***',
      ownerId: 'user_w126',
      brandName: 'AcmeSaaS',
      defaultVoiceoverText: 'See live metrics in seconds.',
      request: parsed,
      fetchImpl: fetchSpy,
    });

    expect(result.status).toBe('VIRAL_PACK_QUEUED');
    expect(result.jobs).toHaveLength(1);
    expect(result.jobs[0]!.jobKey).toBe('broll_1');
    // Only 1 external fal.ai call made (zero TTS / portrait / other stems billed)
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String(fetchSpy.mock.calls[0]![1]?.body)) as Record<string, unknown>;
    expect(String(body.prompt)).toContain('anodized aluminum');
  });

  it('dispatches Phase-2 video-to-audio MMAudio-v2 when broll_1 completes with upgradeFoleyToVideoSynced=true', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/status')) {
        return new Response(
          JSON.stringify({
            status: 'COMPLETED',
            response_url: 'https://queue.fal.run/fal-ai/veo3.1/fast/requests/req_b1',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('fal-ai/mmaudio-v2')) {
        return new Response(
          JSON.stringify({
            request_id: 'req_mmaudio_v2a',
            status: 'IN_QUEUE',
            status_url: 'https://queue.fal.run/fal-ai/mmaudio-v2/requests/req_mmaudio_v2a/status',
            response_url: 'https://queue.fal.run/fal-ai/mmaudio-v2/requests/req_mmaudio_v2a',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify({ video: { url: 'https://v3.fal.media/files/broll-1-done.mp4' } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    const parsed = SynthesizeByokFalMediaInputSchema.parse({
      mode: 'poll_viral_pack',
      upgradeFoleyToVideoSynced: true,
      pollJobs: [
        {
          jobKey: 'broll_1',
          modelId: 'fal-ai/veo3.1/fast',
          statusUrl: 'https://queue.fal.run/fal-ai/veo3.1/fast/requests/req_b1/status',
          responseUrl: 'https://queue.fal.run/fal-ai/veo3.1/fast/requests/req_b1',
        },
      ],
    });

    const pollRes = await pollViralPackInWorkerRam({
      falKey: 'fal-test-key',
      maskedKey: 'fal-***',
      ownerId: 'user_w126',
      request: parsed,
    });

    const foleyJob = pollRes.jobs.find((j) => j.jobKey === 'foley');
    expect(foleyJob).toBeDefined();
    expect(foleyJob!.modelId).toBe('fal-ai/mmaudio-v2');
    expect(foleyJob!.status).toBe('PENDING');
    expect(pollRes.status).toBe('VIRAL_PACK_PENDING');

    const mmaudioCall = fetchSpy.mock.calls.find(([u]) => String(u).includes('fal-ai/mmaudio-v2'));
    expect(mmaudioCall).toBeDefined();
    const payload = JSON.parse(String(mmaudioCall![1]?.body)) as Record<string, unknown>;
    expect(payload.video_url).toBe('https://v3.fal.media/files/broll-1-done.mp4');
  });
});

describe('Wave 126 — Zero-IP cli.mjs Byte Cap, Syntax, Optical V2 & Suntzu V5', () => {
  it('keeps rendered cli.mjs < 380,000 bytes, passes node --check, and contains Wave 126 contracts', () => {
    const script = buildZeroIpMasterZaiCliScript({
      defaultMcpUrl: 'https://aff.mekongmind.com/api/mcp',
    });
    const byteLen = Buffer.byteLength(script, 'utf8');
    expect(byteLen).toBeLessThan(380_000);
    expect(script).toContain('noise=c0s=3:c0f=t+u');
    expect(script).toContain('volume=0.002:enable=');
    expect(script).toContain('UI_GRAIN_CONTAMINATION_REJECTED');
    expect(script).toContain('SCIFI_SLOP_BROLL_REJECTED');
    expect(script).toContain('FOCAL_WHIPLASH_OR_MISSING_LIUBAI_REJECTED');

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'w126-cli-check-'));
    try {
      const cliPath = path.join(tmpDir, 'cli.mjs');
      fs.writeFileSync(cliPath, script, 'utf8');
      const check = spawnSync(process.execPath, ['--check', cliPath], { encoding: 'utf8' });
      expect(check.status).toBe(0);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
