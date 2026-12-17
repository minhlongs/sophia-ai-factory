import { describe, it, expect, afterEach, vi } from 'vitest';

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import type { VideoBlueprint } from '@/seed/config/video-blueprints/blueprint-types';
import { buildSaasScriptPrompt } from '@/tree/video/prompts/saas-script-prompt-builder';
import { buildHybridSceneGraph } from '@/tree/video/prompts/storyboard-generator';
import {
  computeSpringZoomFrames,
  sampleCameraTransformAt,
} from '@/tree/video/render/spring-zoom-camera';
import {
  alignWordsToSegment,
  getActiveKaraokeWindow,
} from '@/tree/video/render/karaoke-caption-layout';
import { buildFalComposePayload } from '@/land/video/assembly/ffmpeg/serverless-ffmpeg-composer';
import { muxHybridWebCodecsMp4 } from '@/components/video-studio/hybrid-screen-recorder';

const TEST_BLUEPRINT: VideoBlueprint = {
  id: 'saas_problem_agitation',
  name: 'SaaS Problem Agitation',
  description: 'Hybrid 20/80 SaaS problem agitation blueprint',
  targetAudience: 'B2B SaaS founders and operators',
  niche: 'saas_global',
  hookArchetype: 'POLARIZING_VERDICT',
  aspectRatio: '9:16',
  defaultDurationSec: 60,
  complianceRequirements: {
    requiresFtcDisclosure: true,
    requiresCryptoRiskBanner: false,
    requiresEndCard15s: false,
  },
  monetizationModel: 'RECURRING_MRR',
  scenes: [
    {
      sceneIndex: 0,
      name: 'Hook',
      startSec: 0,
      endSec: 3.5,
      pacingDesc: 'Immediate contrarian opener',
      visualPrompt: 'Founder close-up',
      overlayText: 'Stop wasting 6h/week',
    },
    {
      sceneIndex: 1,
      name: 'UI Proof',
      startSec: 3.5,
      endSec: 48,
      pacingDesc: 'Fast SaaS UI proof beats',
      visualPrompt: 'Live dashboard clicks',
      overlayText: '3 clicks -> done',
    },
    {
      sceneIndex: 2,
      name: 'Payoff CTA',
      startSec: 48,
      endSec: 60,
      pacingDesc: 'Before/after ROI + link CTA',
      visualPrompt: 'Split metric card',
      overlayText: 'Grab the toolkit',
    },
  ],
};

function findTopLevelMp4Boxes(bytes: Uint8Array): string[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const boxes: string[] = [];
  let offset = 0;
  while (offset + 8 <= bytes.byteLength) {
    const size = view.getUint32(offset, false);
    if (size < 8 || offset + size > bytes.byteLength) break;
    const type = String.fromCharCode(
      bytes[offset + 4]!,
      bytes[offset + 5]!,
      bytes[offset + 6]!,
      bytes[offset + 7]!,
    );
    boxes.push(type);
    offset += size;
  }
  return boxes;
}

describe('Hybrid 20/80 SaaS UI Video Pipeline', () => {
  const originalR2Base = process.env.R2_PUBLIC_BASE_URL;
  const originalR2Host = process.env.R2_PUBLIC_HOSTNAME;

  afterEach(() => {
    if (originalR2Base === undefined) {
      delete process.env.R2_PUBLIC_BASE_URL;
    } else {
      process.env.R2_PUBLIC_BASE_URL = originalR2Base;
    }
    if (originalR2Host === undefined) {
      delete process.env.R2_PUBLIC_HOSTNAME;
    } else {
      process.env.R2_PUBLIC_HOSTNAME = originalR2Host;
    }
  });

  describe('buildHybridSceneGraph', () => {
    it('allocates 0-3.5s A-Roll hook, 3.5-48s B-Roll PiP beats, and 48-60s payoff with word captions', () => {
      const graph = buildHybridSceneGraph({
        hookLine: 'Stop paying for five tools that still make you copy-paste.',
        proofBeats: [
          {
            narration: 'First click imports every lead automatically.',
            headline: 'Step 1: Auto-Import',
            zoomTarget: { x: 0.72, y: 0.28, scale: 1.8 },
          },
          {
            narration: 'Second click scores intent in real time.',
            headline: 'Step 2: Intent Score',
            zoomTarget: { x: 0.35, y: 0.62, scale: 1.65 },
          },
          {
            narration: 'Third click launches follow-up sequences automatically.',
            headline: 'Step 3: Auto-Sequence',
          },
        ],
        payoffCta: 'Eight hours dropped to four minutes. Grab the full stack in my Toolkit Hub.',
      });

      expect(graph.version).toBe('1.0');
      expect(graph.aspectRatio).toBe('9:16');
      expect(graph.totalDurationMs).toBe(60_000);
      expect(graph.segments).toHaveLength(5);

      const hook = graph.segments[0]!;
      expect(hook.role).toBe('aroll_hook');
      expect(hook.startMs).toBe(0);
      expect(hook.endMs).toBe(3_500);
      expect(hook.showPipAvatar).toBe(false);

      const proofSegments = graph.segments.filter((s) => s.role === 'broll_ui_proof');
      expect(proofSegments).toHaveLength(3);
      expect(proofSegments[0]!.startMs).toBe(3_500);
      expect(proofSegments[proofSegments.length - 1]!.endMs).toBe(48_000);
      for (const seg of proofSegments) {
        expect(seg.showPipAvatar).toBe(true);
        expect(seg.pipPosition).toBe('bottom-right');
      }

      const payoff = graph.segments[graph.segments.length - 1]!;
      expect(payoff.role).toBe('payoff_cta');
      expect(payoff.startMs).toBe(48_000);
      expect(payoff.endMs).toBe(60_000);
      expect(payoff.showPipAvatar).toBe(false);

      expect(graph.screenRatioPct + graph.avatarRatioPct).toBe(100);
      expect(graph.screenRatioPct).toBe(74);
      expect(graph.avatarRatioPct).toBe(26);

      expect(graph.captions.length).toBeGreaterThan(20);
      expect(graph.captions[0]!.startMs).toBe(0);
      expect(graph.captions[graph.captions.length - 1]!.endMs).toBe(60_000);
    });
  });

  describe('buildSaasScriptPrompt (Hybrid 20/80 + Persona)', () => {
    it('injects Hybrid 20/80 structure, contrarianThesis, and toneRules when hybridFormat is true', () => {
      const prompt = buildSaasScriptPrompt({
        productName: 'FlowStack AI',
        blueprint: TEST_BLUEPRINT,
        hybridFormat: true,
        persona: {
          displayName: 'Minh Ops',
          contrarianThesis: 'Most AI workflows fail because teams automate broken spreadsheets.',
          anchorStackNames: ['Make.com', 'Linear'],
          toneRules: {
            voiceStyle: 'sharp operator, zero fluff',
            catchphrases: ['Proof over hype'],
            forbiddenPhrases: ['Hey guys', 'Game changer'],
            pacingWpm: 165,
          },
        },
      });

      expect(prompt.systemPrompt).toContain('HYBRID 20/80');
      expect(prompt.systemPrompt).toContain('0-3.5s');
      expect(prompt.systemPrompt).toContain('3.5-48s');
      expect(prompt.systemPrompt).toContain('48-60s');
      expect(prompt.systemPrompt).toContain('KOL Toolkit Hub');
      expect(prompt.systemPrompt).toContain(
        'Most AI workflows fail because teams automate broken spreadsheets.',
      );
      expect(prompt.systemPrompt).toContain('Proof over hype');
      expect(prompt.systemPrompt).toContain('Hey guys');
      expect(prompt.userPrompt).toContain('Hybrid 20/80');
    });

    it('preserves default non-hybrid prompt when hybridFormat is omitted', () => {
      const prompt = buildSaasScriptPrompt({
        productName: 'FlowStack AI',
        blueprint: TEST_BLUEPRINT,
      });

      expect(prompt.systemPrompt).not.toContain('HYBRID 20/80');
      expect(prompt.userPrompt).not.toContain('Hybrid 20/80');
    });
  });

  describe('computeSpringZoomFrames & sampleCameraTransformAt', () => {
    it('zooms into click coordinates, stays clamped in bounds, and springs back to 1.0', () => {
      const frames = computeSpringZoomFrames({
        durationMs: 4_000,
        fps: 30,
        clicks: [
          {
            timestampMs: 500,
            x: 0.82,
            y: 0.22,
            targetScale: 2.0,
            holdMs: 1_200,
          },
        ],
      });

      expect(frames.length).toBeGreaterThan(100);
      for (const frame of frames) {
        expect(frame.scale).toBeGreaterThanOrEqual(1);
        expect(frame.scale).toBeLessThanOrEqual(2.5);
        expect(frame.focusX).toBeGreaterThanOrEqual(0);
        expect(frame.focusX).toBeLessThanOrEqual(1);
        expect(frame.focusY).toBeGreaterThanOrEqual(0);
        expect(frame.focusY).toBeLessThanOrEqual(1);
      }

      const startFrame = sampleCameraTransformAt(frames, 0);
      expect(startFrame.scale).toBe(1);
      expect(startFrame.focusX).toBe(0.5);
      expect(startFrame.focusY).toBe(0.5);

      // Peak during hold window [500ms, 1700ms]
      const heldFrame = sampleCameraTransformAt(frames, 1_400);
      expect(heldFrame.scale).toBeGreaterThan(1.7);
      expect(heldFrame.focusX).toBeGreaterThan(0.75);
      expect(heldFrame.focusY).toBeLessThan(0.3);

      // Settled back near 1.0 after hold expires (1700ms -> 3800ms)
      const endFrame = sampleCameraTransformAt(frames, 3_800);
      expect(endFrame.scale).toBeLessThan(1.05);
      expect(endFrame.focusX).toBeCloseTo(0.5, 1);
      expect(endFrame.focusY).toBeCloseTo(0.5, 1);
    });

    it('clamps extreme out-of-range click targets to [0, 1] and [1, 2.5]', () => {
      const frames = computeSpringZoomFrames({
        durationMs: 1_500,
        fps: 30,
        clicks: [{ timestampMs: 100, x: 5.0, y: -2.0, targetScale: 9.0, holdMs: 1_000 }],
      });

      for (const frame of frames) {
        expect(frame.scale).toBeLessThanOrEqual(2.5);
        expect(frame.scale).toBeGreaterThanOrEqual(1.0);
        expect(frame.focusX).toBeLessThanOrEqual(1.0);
        expect(frame.focusY).toBeGreaterThanOrEqual(0.0);
      }
    });
  });

  describe('alignWordsToSegment & getActiveKaraokeWindow', () => {
    it('aligns words contiguously and returns paginated active highlight window', () => {
      const captions = alignWordsToSegment(
        'Watch this workflow turn raw leads into revenue',
        1_000,
        5_000,
      );

      expect(captions).toHaveLength(8);
      expect(captions[0]!.startMs).toBe(1_000);
      expect(captions[captions.length - 1]!.endMs).toBe(5_000);

      for (let i = 1; i < captions.length; i += 1) {
        expect(captions[i]!.startMs).toBe(captions[i - 1]!.endMs);
        expect(captions[i]!.endMs).toBeGreaterThanOrEqual(captions[i]!.startMs);
      }

      const midWord = captions[5]!;
      const active = getActiveKaraokeWindow(captions, midWord.startMs + 1, 4);
      expect(active.words).toHaveLength(4);
      expect(active.words[0]!.word).toBe('raw');
      expect(active.activeIndex).toBe(1);
      expect(active.words[active.activeIndex]!.word).toBe('leads');

      expect(getActiveKaraokeWindow(captions, 500, 4)).toEqual({ words: [], activeIndex: -1 });
      expect(getActiveKaraokeWindow(captions, 6_000, 4)).toEqual({ words: [], activeIndex: -1 });
    });
  });

  describe('buildFalComposePayload', () => {
    it('emits structured multi-track payload when hybridTracks is provided', () => {
      const payload = buildFalComposePayload(
        {
          jobId: 'job-hybrid-1',
          tenantId: 'tenant-1',
          visualR2Key: 'video-jobs/job-hybrid-1/fallback.mp4',
          audioR2Key: 'video-jobs/job-hybrid-1/voice.mp3',
          watermark: { text: 'Sophia' },
          hybridTracks: {
            arollHookR2Key: 'video-jobs/job-hybrid-1/aroll-hook.mp4',
            brollScreenR2Key: 'video-jobs/job-hybrid-1/broll-ui.mp4',
            subtitlesR2Key: 'video-jobs/job-hybrid-1/captions.srt',
            bgMusicR2Key: 'video-jobs/job-hybrid-1/bgm.mp3',
            pipOverlay: { position: 'bottom-right', scale: 0.28 },
            zoomKeyframes: [{ timeSec: 4.5, x: 0.75, y: 0.3, scale: 1.8 }],
          },
        },
        'https://cdn.sophia.example.com',
      );

      expect('mode' in payload).toBe(true);
      if ('mode' in payload) {
        expect(payload.mode).toBe('hybrid_20_80');
        expect(payload.tracks).toEqual([
          {
            id: 'aroll_hook',
            type: 'video',
            url: 'https://cdn.sophia.example.com/video-jobs/job-hybrid-1/aroll-hook.mp4',
          },
          {
            id: 'broll_screen',
            type: 'video',
            url: 'https://cdn.sophia.example.com/video-jobs/job-hybrid-1/broll-ui.mp4',
          },
          {
            id: 'voiceover',
            type: 'audio',
            url: 'https://cdn.sophia.example.com/video-jobs/job-hybrid-1/voice.mp3',
          },
          {
            id: 'bg_music',
            type: 'audio',
            url: 'https://cdn.sophia.example.com/video-jobs/job-hybrid-1/bgm.mp3',
          },
          {
            id: 'subtitles',
            type: 'subtitle',
            url: 'https://cdn.sophia.example.com/video-jobs/job-hybrid-1/captions.srt',
          },
        ]);
        expect(payload.pip_overlay).toEqual({ position: 'bottom-right', scale: 0.28 });
        expect(payload.zoom_keyframes).toEqual([{ time_sec: 4.5, x: 0.75, y: 0.3, scale: 1.8 }]);
        expect(payload.watermark).toBe('Sophia');
      }
    });

    it('fails closed when R2_PUBLIC_BASE_URL is unset and publicBaseUrl is null', () => {
      delete process.env.R2_PUBLIC_BASE_URL;
      delete process.env.R2_PUBLIC_HOSTNAME;

      expect(() =>
        buildFalComposePayload(
          {
            jobId: 'job-hybrid-fail',
            tenantId: 'tenant-1',
            visualR2Key: 'raw/fallback.mp4',
            hybridTracks: {
              arollHookR2Key: 'raw/aroll-hook.mp4',
              brollScreenR2Key: 'raw/broll-ui.mp4',
            },
          },
          null,
        ),
      ).toThrow('Cannot resolve public HTTPS URL');
    });

    it('keeps legacy single-track payload unchanged when hybridTracks is undefined', () => {
      const payload = buildFalComposePayload(
        {
          jobId: 'job-legacy-1',
          tenantId: 'tenant-1',
          visualR2Key: 'video-jobs/job-legacy-1/video.mp4',
          audioR2Key: 'video-jobs/job-legacy-1/audio.mp3',
        },
        'https://cdn.sophia.example.com',
      );

      expect(payload).toEqual({
        visual_url: 'https://cdn.sophia.example.com/video-jobs/job-legacy-1/video.mp4',
        audio_url: 'https://cdn.sophia.example.com/video-jobs/job-legacy-1/audio.mp3',
        watermark: undefined,
      });
    });
  });

  describe('muxHybridWebCodecsMp4', () => {
    it('produces a valid ISO BMFF MP4 with ftyp, moov, and mdat boxes via muxAvc1AacMp4', () => {
      const spsNal = Uint8Array.from([0x67, 0x42, 0xc0, 0x1f, 0xda, 0x01, 0x40, 0x16]);
      const ppsNal = Uint8Array.from([0x68, 0xce, 0x3c, 0x80]);
      // 4-byte big-endian length prefix + minimal IDR slice bytes
      const idrSample = Uint8Array.from([0x00, 0x00, 0x00, 0x04, 0x65, 0x88, 0x84, 0x21]);
      const aacFrame = Uint8Array.from([0x21, 0x10, 0x04, 0x60, 0x8c, 0x1c]);

      const mp4 = muxHybridWebCodecsMp4({
        width: 1080,
        height: 1920,
        spsNal,
        ppsNal,
        videoSamples: [
          { lengthPrefixedNals: idrSample, durationTicks: 3_000, isKeyframe: true },
          { lengthPrefixedNals: idrSample, durationTicks: 3_000, isKeyframe: false },
        ],
        audioSampleRate: 44_100,
        audioChannelCount: 1,
        audioSamples: [
          { rawAacFrame: aacFrame, durationSamples: 1024 },
          { rawAacFrame: aacFrame, durationSamples: 1024 },
        ],
      });

      expect(mp4).toBeInstanceOf(Uint8Array);
      expect(mp4.byteLength).toBeGreaterThan(200);
      expect(findTopLevelMp4Boxes(mp4)).toEqual(['ftyp', 'moov', 'mdat']);
    });
  });
});
