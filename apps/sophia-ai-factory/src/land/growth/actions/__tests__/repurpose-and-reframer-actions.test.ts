/**
 * @file repurpose-and-reframer-actions.test.ts
 * @description Unit tests for hardened dispatchRepurposeAction & processVideoReframeAction Server Actions
 * @layer land
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { dispatchRepurposeAction } from '../repurpose-actions';
import { processVideoReframeAction } from '../reframer-actions';

const mockGetCurrentUser = vi.fn();
vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: () => mockGetCurrentUser(),
}));

const mockRun = vi.fn().mockResolvedValue({ success: true });
const mockBind = vi.fn().mockReturnValue({ run: mockRun });
const mockPrepare = vi.fn().mockReturnValue({ bind: mockBind });

vi.mock('@/seed/db/client', () => ({
  createServerClient: () => ({
    prepare: mockPrepare,
  }),
}));

const mockInngestSend = vi.fn().mockResolvedValue({ ids: ['evt-wave10b'] });
vi.mock('@/seed/inngest/client', () => ({
  inngest: {
    send: (args: unknown) => mockInngestSend(args),
  },
}));

describe('dispatchRepurposeAction & processVideoReframeAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCurrentUser.mockResolvedValue({ id: 'usr-creator-10b', email: 'creator@sophia.test' });
  });

  describe('dispatchRepurposeAction', () => {
    it('returns UNAUTHORIZED when no user session exists', async () => {
      mockGetCurrentUser.mockResolvedValueOnce(null);
      const res = await dispatchRepurposeAction({
        sourceVideoId: 'vid-1',
        sourceWidth: 1920,
        sourceHeight: 1080,
        focalPointX: 0.5,
        focalPointY: 0.5,
        targetFormat: 'TIKTOK_9_16',
        motionVariance: 20,
        contrastRatio: 4,
      });
      expect(res).toEqual({ success: false, error: 'UNAUTHORIZED' });
    });

    it('rejects empty sourceVideoId, invalid dimensions, out-of-range focal points, and negative metrics', async () => {
      const base = {
        sourceVideoId: 'vid-1',
        sourceWidth: 1920,
        sourceHeight: 1080,
        focalPointX: 0.5,
        focalPointY: 0.5,
        targetFormat: 'TIKTOK_9_16' as const,
        motionVariance: 20,
        contrastRatio: 4,
      };

      expect(await dispatchRepurposeAction({ ...base, sourceVideoId: '   ' })).toEqual({
        success: false,
        error: 'INVALID_SOURCE_VIDEO_ID',
      });
      expect(await dispatchRepurposeAction({ ...base, sourceWidth: 0 })).toEqual({
        success: false,
        error: 'INVALID_DIMENSIONS',
      });
      expect(await dispatchRepurposeAction({ ...base, focalPointX: 1.5 })).toEqual({
        success: false,
        error: 'INVALID_FOCAL_POINT',
      });
      expect(await dispatchRepurposeAction({ ...base, motionVariance: -1 })).toEqual({
        success: false,
        error: 'INVALID_SALIENCY_METRICS',
      });
      expect(
        await dispatchRepurposeAction({
          ...base,
          targetFormat: 'BAD_FORMAT' as unknown as typeof base.targetFormat,
        })
      ).toEqual({
        success: false,
        error: 'INVALID_TARGET_FORMAT',
      });
      expect(
        await dispatchRepurposeAction({
          ...base,
          layoutMode: 'bad_mode' as unknown as 'single_saliency_9x16',
        })
      ).toEqual({
        success: false,
        error: 'INVALID_LAYOUT_MODE',
      });
      expect(
        await dispatchRepurposeAction({
          ...base,
          speakerRegion: 'top_left' as unknown as 'bottom_right',
        })
      ).toEqual({
        success: false,
        error: 'INVALID_SPEAKER_REGION',
      });
      expect(
        await dispatchRepurposeAction({
          ...base,
          layoutMode: 'dual_split_60_40',
          customSpeakerBox: { x: 0, y: 0, width: -10, height: 200 },
        })
      ).toEqual({
        success: false,
        error: 'INVALID_DUAL_ZONE_LAYOUT',
      });
      expect(mockPrepare).not.toHaveBeenCalled();
    });

    it('supports dual_split_60_40 layout mode while preserving cropBox & saliencyScore', async () => {
      const res = await dispatchRepurposeAction({
        sourceVideoId: 'vid-saas-demo',
        sourceWidth: 1920,
        sourceHeight: 1080,
        focalPointX: 0.45,
        focalPointY: 0.5,
        targetFormat: 'YOUTUBE_SHORTS_9_16',
        motionVariance: 30,
        contrastRatio: 4.5,
        layoutMode: 'dual_split_60_40',
        speakerRegion: 'bottom_right',
      });

      expect(res.success).toBe(true);
      if (!res.success) throw new Error('Expected success');

      expect(res.layoutMode).toBe('dual_split_60_40');
      expect(res.cropBox.targetWidth).toBe(1080);
      expect(res.dualZoneLayout?.topUiTargetRect.height).toBe(1152);
      expect(res.dualZoneLayout?.bottomSpeakerTargetRect.height).toBe(768);
      expect(mockInngestSend).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'viral.repurpose.dispatched',
          data: expect.objectContaining({ layoutMode: 'dual_split_60_40' }),
        })
      );
    });
  });

  describe('processVideoReframeAction', () => {
    it('returns UNAUTHORIZED when user is missing', async () => {
      mockGetCurrentUser.mockResolvedValueOnce(null);
      const res = await processVideoReframeAction({
        videoId: 'vid-1',
        sourceAspect: '16:9',
        targetAspect: '9:16',
        keyframes: [],
        transcript: [],
      });
      expect(res).toEqual({ success: false, error: 'UNAUTHORIZED' });
    });

    it('validates videoId, keyframes, dimensions, and customSpeakerBox', async () => {
      const base = {
        videoId: 'vid-reframe-1',
        sourceAspect: '16:9' as const,
        targetAspect: '9:16' as const,
        keyframes: [{ timestampSec: 0, focalX: 0.5, focalY: 0.5, faceDetected: true }],
        transcript: [],
      };

      expect(await processVideoReframeAction({ ...base, videoId: '' })).toEqual({
        success: false,
        error: 'INVALID_VIDEO_ID',
      });
      expect(
        await processVideoReframeAction({
          ...base,
          keyframes: [{ timestampSec: 0, focalX: 1.2, focalY: 0.5, faceDetected: true }],
        })
      ).toEqual({
        success: false,
        error: 'INVALID_KEYFRAMES',
      });
      expect(
        await processVideoReframeAction({
          ...base,
          sourceAspect: '21:9' as unknown as typeof base.sourceAspect,
        })
      ).toEqual({
        success: false,
        error: 'INVALID_ASPECT_RATIO',
      });
      expect(
        await processVideoReframeAction({
          ...base,
          transcript: [{ text: 'bad', startSec: 2, endSec: 1 }],
        })
      ).toEqual({
        success: false,
        error: 'INVALID_TRANSCRIPT',
      });
      expect(
        await processVideoReframeAction({
          ...base,
          layoutMode: 'bad_mode' as unknown as 'single_saliency_9x16',
        })
      ).toEqual({
        success: false,
        error: 'INVALID_LAYOUT_MODE',
      });
      expect(
        await processVideoReframeAction({
          ...base,
          speakerRegion: 'top_right' as unknown as 'bottom_right',
        })
      ).toEqual({
        success: false,
        error: 'INVALID_SPEAKER_REGION',
      });
      expect(
        await processVideoReframeAction({
          ...base,
          layoutMode: 'dual_split_60_40',
          sourceWidth: 200,
          sourceHeight: 1080,
        })
      ).toEqual({
        success: false,
        error: 'INVALID_DIMENSIONS',
      });
      expect(
        await processVideoReframeAction({
          ...base,
          layoutMode: 'dual_split_60_40',
          customSpeakerBox: { x: 0, y: 0, width: 0, height: 100 },
        })
      ).toEqual({
        success: false,
        error: 'INVALID_DUAL_ZONE_LAYOUT',
      });
    });

    it('runs hysteresis reframing, Unicode phrase grouping, and dual_split_60_40 layout end-to-end', async () => {
      const res = await processVideoReframeAction({
        videoId: 'vid-vn-short',
        sourceAspect: '16:9',
        targetAspect: '9:16',
        layoutMode: 'dual_split_60_40',
        sourceWidth: 1920,
        sourceHeight: 1080,
        speakerRegion: 'bottom_left',
        keyframes: [
          { timestampSec: 0, focalX: 0.18, focalY: 0.5, faceDetected: true },
          { timestampSec: 0.5, focalX: 0.2, focalY: 0.5, faceDetected: true },
          { timestampSec: 1.0, focalX: 0.85, focalY: 0.5, faceDetected: true },
        ],
        transcript: [
          { text: 'ĐỪNG bỏ lỡ ưu đãi 30% hôm nay!', startSec: 0, endSec: 2.5 },
        ],
      });

      expect(res.success).toBe(true);
      if (!res.success) throw new Error('Expected success');

      expect(res.output.videoId).toBe('vid-vn-short');
      expect(res.output.cropWindows).toHaveLength(3);
      expect(res.output.jitterScore).toBe(0);
      expect(res.sceneCutCount).toBe(1);
      expect(res.phrases.length).toBeGreaterThanOrEqual(2);
      expect(res.phrases[0].hasEmphasis).toBe(true);
      expect(res.layoutMode).toBe('dual_split_60_40');
      expect(res.dualZoneLayout?.seamCaptionSafeBand.centerY).toBe(1152);
      expect(mockPrepare).toHaveBeenCalledTimes(1);
      expect(mockInngestSend).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'reframe.aspect.rendered',
          data: expect.objectContaining({
            sceneCutCount: 1,
            layoutMode: 'dual_split_60_40',
          }),
        })
      );
    });
  });
});
