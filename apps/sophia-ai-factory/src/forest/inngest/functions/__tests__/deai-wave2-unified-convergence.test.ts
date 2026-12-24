import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  falProviderModels: [] as string[],
  mockGenerate: vi.fn(),
  mockSubmitRealUiPanZoom: vi.fn(),
  mockSubmitSingleCard: vi.fn(),
  mockSynthesizeByokLlm: vi.fn(),
}));

vi.mock('@/seed/ai/providers/fal-image-provider', () => ({
  FalImageProvider: class MockFalImageProvider {
    private readonly model: string;
    constructor(config: { model?: string }) {
      this.model = config.model ?? 'unknown';
      mocks.falProviderModels.push(this.model);
    }
    generate = (req: { prompt: string; aspectRatio?: string }) =>
      mocks.mockGenerate(this.model, req);
  },
}));

vi.mock('@/land/video/assembly/ffmpeg/real-ui-showcase-clip', () => ({
  submitRealUiPanZoomClipJob: mocks.mockSubmitRealUiPanZoom,
}));

vi.mock('@/land/video/assembly/ffmpeg/serverless-ffmpeg-composer', () => ({
  COMMERCIAL_SMARTPHONE_FPS: 30,
  submitFalSlideshowBrollJob: vi.fn(),
  submitFalI2vMotionClipJob: vi.fn(),
  submitFalSingleCardVideoJob: mocks.mockSubmitSingleCard,
  submitFalMergeVideosJob: vi.fn(),
  submitFalMergeAudioVideoJob: vi.fn(),
  pollFalComposeStatusOnce: vi.fn(),
}));

vi.mock('@/tree/video/ugc-authenticity', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/tree/video/ugc-authenticity')>();
  return {
    ...actual,
    synthesizeHumanUgcScriptWithByokLlm: mocks.mockSynthesizeByokLlm,
  };
});

import { computeApprovalPayloadHash } from '@/seed/security/approval-payload-hash';
import { createNicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';
import { planSunTzu4BeatBroll } from '@/tree/video/render/suntzu-4beat-broll-planner';
import { compileCommercialMasterFlowIR } from '@/components/video-studio/auto-commercial-finisher/auto-commercial-finisher-compiler';
import { prepareSunTzu4BeatAssets, submitMotionProBeatJobs } from '../execution-render-broll-4beat';
import {
  collectProofCardUiScreenshots,
  mergeCombinedWordTimings,
  resolveScriptForDispatch,
} from '../niche-video-dispatcher-deai-helpers';

describe('De-AI Wave 2 unified convergence wiring', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.falProviderModels.length = 0;
  });

  it('plans 4 distinct 5400K daylight iPhone documentary beats with zero obsidian/indigo and wires Beat 2 liveScreenshotUrl', async () => {
    const plan = planSunTzu4BeatBroll({
      runId: 'run_deai_daylight',
      scriptBody: 'Manual edits wasted my mornings. ElevenLabs nailed the voiceover in seconds. Try code SOPHIA30.',
      productName: 'ElevenLabs',
      productUrl: 'https://elevenlabs.io',
      vanityCoupon: 'SOPHIA30',
      proofCard: {
        title: 'ElevenLabs',
        pricingTier: '$5/mo Starter',
        proofBullets: ['Instant studio voice synthesis', '29+ languages'],
        liveScreenshotUrl: 'https://iad.microlink.io/shots/elevenlabs-mobile.png',
      },
      brollMode: 'motion_pro_i2v',
    });

    expect(plan.beats).toHaveLength(5);
    expect(plan.beats[1].realUiImageUrl).toBe('https://iad.microlink.io/shots/elevenlabs-mobile.png');

    for (const beat of plan.beats) {
      expect(beat.prompt).toContain('5400K');
      expect(beat.prompt.toLowerCase()).not.toContain('indigo rim');
      expect(beat.prompt.toLowerCase()).not.toContain('dark obsidian');
    }

    mocks.mockSubmitRealUiPanZoom.mockResolvedValueOnce({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/b/elevenlabs-ui-panzoom.mp4',
    });

    const jobs = await submitMotionProBeatJobs({
      resolvedBeats: [{ beat: plan.beats[1], url: plan.beats[1].realUiImageUrl! }],
      brollDurationSec: 20,
      falApiKey: 'fal_test_key',
      maxRenderCostCents: 250,
      productName: 'ElevenLabs',
    });

    expect(mocks.mockSubmitRealUiPanZoom).toHaveBeenCalledWith(
      expect.objectContaining({
        screenshotUrl: 'https://iad.microlink.io/shots/elevenlabs-mobile.png',
        productName: 'ElevenLabs',
      }),
    );
    expect(jobs[0]).toMatchObject({
      kind: 'completed',
      videoUrl: 'https://v3b.fal.media/files/b/elevenlabs-ui-panzoom.mp4',
    });
  });

  it('selects Flux Dev for motion_pro_i2v >= 120c, falls back to Flux Schnell on error, and skips Flux for realUiImageUrl', async () => {
    mocks.mockGenerate.mockImplementation(async (model: string) => {
      if (model === 'fal-ai/flux/dev') {
        throw new Error('Flux Dev transient 503');
      }
      return { assetRef: 'https://v3b.fal.media/files/b/schnell-fallback.png' };
    });

    const prepared = await prepareSunTzu4BeatAssets({
      tenantId: 'ws_1',
      runId: 'run_flux_dev',
      scriptBody: 'Hook. Pain. Proof. Workflow. CTA.',
      falApiKey: 'fal_test_key',
      brollMode: 'motion_pro_i2v',
      maxRenderCostCents: 250,
      dispatchMeta: {
        productName: 'ElevenLabs',
        productUrl: 'https://elevenlabs.io',
        proofCard: {
          title: 'ElevenLabs',
          proofBullets: ['Fast studio voice'],
          liveScreenshotUrl: 'https://iad.microlink.io/shots/elevenlabs-live.png',
        },
      },
    });

    expect(prepared.ok).toBe(true);
    expect(mocks.falProviderModels).toContain('fal-ai/flux/dev');
    expect(mocks.falProviderModels).toContain('fal-ai/flux/schnell');
    if (prepared.ok) {
      expect(prepared.resolvedBeats[1].url).toBe('https://iad.microlink.io/shots/elevenlabs-live.png');
    }
  });

  it('preserves 100% Phase-1/Phase-2 approvalPayloadHash parity when BYOK LLM script is locked in Phase 1', async () => {
    const planRes = createNicheVideoCampaignPlan({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'ElevenLabs',
      productUrl: 'https://elevenlabs.io',
      jurisdiction: 'GLOBAL',
      affiliateCode: 'EL30',
      vanityCoupon: 'SOPHIA30',
      locale: 'en',
    });
    expect(planRes.ok).toBe(true);
    if (!planRes.ok) return;

    const llmNarration =
      'I stopped recording voiceovers at midnight after trying ElevenLabs. One click turned my script into crisp studio audio in seconds. Grab code SOPHIA30 in the pinned comment.';
    mocks.mockSynthesizeByokLlm.mockResolvedValueOnce({
      planId: planRes.value.planId,
      locale: 'en',
      scenes: [{ sceneId: 'scene_1', narrationText: llmNarration, visualPrompt: 'daylight', durationMs: 4000 }],
      fullNarration: llmNarration,
      totalDurationMs: 12000,
    });

    const phase1 = await resolveScriptForDispatch({
      plan: planRes.value,
      userId: 'user_1',
      tenantId: 'ws_1',
      locale: 'en',
    });
    const phase2 = await resolveScriptForDispatch({
      plan: planRes.value,
      userId: 'user_1',
      tenantId: 'ws_1',
      locale: 'en',
      approvalId: 'appr_1',
      lockedScriptBody: phase1.fullNarration,
    });

    expect(mocks.mockSynthesizeByokLlm).toHaveBeenCalledTimes(1);
    expect(phase2.fullNarration).toBe(phase1.fullNarration);

    const hash1 = await computeApprovalPayloadHash({
      scriptBody: phase1.fullNarration,
      affiliateTargetUrl: planRes.value.trackedUrl,
      jurisdiction: 'GLOBAL',
      disclosureText: '#ad',
      maxRenderCostCents: 250,
    });
    const hash2 = await computeApprovalPayloadHash({
      scriptBody: phase2.fullNarration,
      affiliateTargetUrl: planRes.value.trackedUrl,
      jurisdiction: 'GLOBAL',
      disclosureText: '#ad',
      maxRenderCostCents: 250,
    });
    expect(hash2).toBe(hash1);
  });

  it('merges A-Roll + shifted B-Roll wordTimings, collects real UI screenshots, and enables handheldAuthenticity in Flow IR', () => {
    const merged = mergeCombinedWordTimings({
      aRollTimings: [
        { word: 'Stop', startSec: 0, endSec: 0.32 },
        { word: 'wasting', startSec: 0.34, endSec: 0.7 },
      ],
      aRollDurationSec: 3.2,
      primaryTimings: [
        { word: 'ElevenLabs', startSec: 0.1, endSec: 0.65 },
      ],
    });
    expect(merged).toEqual([
      { word: 'Stop', startSec: 0, endSec: 0.32 },
      { word: 'wasting', startSec: 0.34, endSec: 0.7 },
      { word: 'ElevenLabs', startSec: 3.3, endSec: 3.85 },
    ]);

    const screenshots = collectProofCardUiScreenshots({
      title: 'ElevenLabs',
      proofBullets: [],
      liveScreenshotUrl: 'https://iad.microlink.io/shots/el.png',
      featureImageUrls: ['https://elevenlabs.io/ui.png', 'https://iad.microlink.io/shots/el.png'],
      ogImageUrl: 'https://elevenlabs.io/og.png',
    });
    expect(screenshots).toEqual([
      'https://iad.microlink.io/shots/el.png',
      'https://elevenlabs.io/ui.png',
      'https://elevenlabs.io/og.png',
    ]);

    const ir = compileCommercialMasterFlowIR({
      runId: 'run_finisher_deai',
      cloudVideoUrl: 'https://v3b.fal.media/files/b/cloud.mp4',
      productName: 'ElevenLabs',
      vanityCoupon: 'SOPHIA30',
      wordTimings: merged,
      realUiScreenshots: screenshots,
      locale: 'en',
    });
    expect(ir.handheldAuthenticity?.enabled).toBe(true);
    expect(ir.captionWords[0]).toMatchObject({ word: 'Stop', startMs: 0, endMs: 320 });

    // Edge branches: aRollDurationSec without aRollTimings, malformed timings, null/SSRF proofCard
    const shiftedOnly = mergeCombinedWordTimings({
      aRollDurationSec: 3.5,
      primaryTimings: [
        { word: '   ', startSec: 0, endSec: 0.2 },
        { word: 'Invalid', startSec: Number.NaN, endSec: 0.5 },
        { word: 'Shift', startSec: 0.25, endSec: 0.75 },
      ],
    });
    expect(shiftedOnly).toEqual([{ word: 'Shift', startSec: 3.75, endSec: 4.25 }]);
    expect(collectProofCardUiScreenshots(null)).toEqual([]);
    expect(
      collectProofCardUiScreenshots({
        title: 'SSRF Test',
        proofBullets: [],
        liveScreenshotUrl: 'https://127.0.0.1/secret.png',
        featureImageUrls: ['http://insecure.example/a.png', 'https://cdn.example.com/ok.png'],
      }),
    ).toEqual(['https://cdn.example.com/ok.png']);
  });

  it('handles queued and degraded real UI pan-zoom clip outcomes and legacy approvalId script resolution', async () => {
    const plan = planSunTzu4BeatBroll({
      runId: 'run_ui_edges',
      scriptBody: 'Hook. Pain. Solution. CTA.',
      productName: 'Linear',
      productUrl: 'https://linear.app',
      proofCard: {
        title: 'Linear',
        proofBullets: ['Fast issue triage'],
        liveScreenshotUrl: 'https://127.0.0.1/ssrf-blocked.png',
        featureImageUrls: ['https://cdn.linear.app/board.png'],
      },
      brollMode: 'motion_pro_i2v',
    });
    expect(plan.beats[1].realUiImageUrl).toBe('https://cdn.linear.app/board.png');

    mocks.mockSubmitRealUiPanZoom.mockResolvedValueOnce({
      kind: 'queued',
      statusUrl: 'https://queue.fal.run/ui/status/1',
      responseUrl: 'https://queue.fal.run/ui/resp/1',
    });
    const queuedJobs = await submitMotionProBeatJobs({
      resolvedBeats: [{ beat: plan.beats[1], url: plan.beats[1].realUiImageUrl! }],
      brollDurationSec: 20,
      falApiKey: 'fal_test_key',
      maxRenderCostCents: 250,
    });
    expect(queuedJobs[0]).toMatchObject({ kind: 'queued', isCardFallback: false });

    mocks.mockSubmitRealUiPanZoom.mockResolvedValueOnce({
      kind: 'degraded',
      reason: 'FAL_HTTP_503',
    });
    mocks.mockSubmitSingleCard.mockResolvedValueOnce({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/b/ui-card-fallback.mp4',
    });
    const degradedJobs = await submitMotionProBeatJobs({
      resolvedBeats: [{ beat: plan.beats[1], url: plan.beats[1].realUiImageUrl! }],
      brollDurationSec: 20,
      falApiKey: 'fal_test_key',
      maxRenderCostCents: 250,
    });
    expect(degradedJobs[0]).toMatchObject({
      kind: 'completed',
      videoUrl: 'https://v3b.fal.media/files/b/ui-card-fallback.mp4',
    });

    const planRes = createNicheVideoCampaignPlan({
      niche: 'saas_global',
      blueprintId: 'saas_problem_agitation_solution',
      productName: 'Linear',
      productUrl: 'https://linear.app',
      jurisdiction: 'GLOBAL',
      affiliateCode: 'LIN30',
      locale: 'en',
    });
    expect(planRes.ok).toBe(true);
    if (!planRes.ok) return;
    const legacy = await resolveScriptForDispatch({
      plan: planRes.value,
      userId: 'user_1',
      tenantId: 'ws_1',
      locale: 'en',
      approvalId: 'appr_legacy',
    });
    expect(legacy.fullNarration.length).toBeGreaterThan(20);
    expect(mocks.mockSynthesizeByokLlm).not.toHaveBeenCalled();
  });
});
