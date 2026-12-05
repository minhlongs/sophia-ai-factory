import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock('@/seed/types/video-timeline-schema', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/seed/types/video-timeline-schema')>();
  return {
    ...actual,
    computeSegmentCacheKey: vi.fn().mockResolvedValue('mock-cache-key'),
  };
});

import {
  createInMemorySegmentCache,
  createR2SegmentCache,
  createVideoRenderer,
  createFfmpegRenderer,
  HyperFramesRenderer,
  RemotionRenderer,
  type R2LikeSegmentBucket,
} from './video-renderer-port';
import { SophiaVideoTimelineSchema } from '@/seed/types/video-timeline-schema';
import { computeSegmentCacheKey } from '@/seed/types/video-timeline-schema';

const baseTimeline = {
  timelineId: 'timeline-1',
  tenantId: 'org-1',
  title: 'Test Timeline',
  width: 1080,
  height: 1920,
  fps: 30,
  codec: 'h264' as const,
  scenes: [
    {
      sceneId: 'scene-1',
      kind: 'GENERATIVE_HOOK_BROLL' as const,
      headline: 'Hook',
      subheadline: 'Sub',
      startFrame: 0,
      durationInFrames: 90,
    },
    {
      sceneId: 'scene-2',
      kind: 'DETERMINISTIC_DATA_CARD' as const,
      headline: 'Data',
      subheadline: '',
      startFrame: 90,
      durationInFrames: 90,
    },
  ],
  captions: [],
};

const mockComputeSegmentCacheKey = vi.mocked(computeSegmentCacheKey);

beforeEach(() => {
  vi.clearAllMocks();
  mockComputeSegmentCacheKey.mockResolvedValue('mock-cache-key');
});

describe('createInMemorySegmentCache', () => {
  it('get returns null for missing key', async () => {
    const cache = createInMemorySegmentCache();
    expect(await cache.get('missing')).toBeNull();
  });

  it('set then get returns stored URL', async () => {
    const cache = createInMemorySegmentCache();
    await cache.set('key-1', 'https://cdn.example.com/seg1.mp4');
    expect(await cache.get('key-1')).toBe('https://cdn.example.com/seg1.mp4');
  });
});

describe('createR2SegmentCache', () => {
  it('throws when tenantId is empty', () => {
    expect(() => createR2SegmentCache({} as never, '')).toThrow(
      '[VideoRendererPort] tenantId is required for createR2SegmentCache',
    );
  });

  const mockBucketGet = vi.fn();
  const mockBucketPut = vi.fn();

  beforeEach(() => {
    mockBucketGet.mockReset();
    mockBucketPut.mockReset();
  });

  it('builds org-scoped cache keys', async () => {
    const bucket = {
      get: mockBucketGet,
      put: mockBucketPut,
    } as unknown as R2LikeSegmentBucket;
    mockBucketGet.mockResolvedValue(null);
    const cache = createR2SegmentCache(bucket, 'org-1');
    await cache.get('key-1');
    expect(mockBucketGet).toHaveBeenCalledWith(
      'orgs/org-1/render-cache/key-1.json',
    );
  });

  it('returns null when bucket object missing', async () => {
    const bucket = { get: vi.fn().mockResolvedValue(null) } as unknown as R2LikeSegmentBucket;
    const cache = createR2SegmentCache(bucket, 'org-1');
    expect(await cache.get('key-1')).toBeNull();
  });

  it('returns null when cached payload tenantId mismatches', async () => {
    const bucket = {
      get: vi.fn().mockResolvedValue({
        text: async () => JSON.stringify({ segmentUrl: 'https://cdn/x.mp4', tenantId: 'other-org' }),
      }),
    } as unknown as R2LikeSegmentBucket;
    const cache = createR2SegmentCache(bucket, 'org-1');
    expect(await cache.get('key-1')).toBeNull();
  });

  it('returns segmentUrl when cached payload matches tenant', async () => {
    const bucket = {
      get: vi.fn().mockResolvedValue({
        text: async () => JSON.stringify({ segmentUrl: 'https://cdn/x.mp4', tenantId: 'org-1' }),
      }),
    } as unknown as R2LikeSegmentBucket;
    const cache = createR2SegmentCache(bucket, 'org-1');
    expect(await cache.get('key-1')).toBe('https://cdn/x.mp4');
  });

  it('returns null when cached payload is malformed JSON', async () => {
    const bucket = {
      get: vi.fn().mockResolvedValue({ text: async () => '{bad json' }),
    } as unknown as R2LikeSegmentBucket;
    const cache = createR2SegmentCache(bucket, 'org-1');
    expect(await cache.get('key-1')).toBeNull();
  });

  it('puts payload with tenantId and cacheKey', async () => {
    const bucket = { put: mockBucketPut.mockResolvedValue(undefined) } as unknown as R2LikeSegmentBucket;
    const cache = createR2SegmentCache(bucket, 'org-1');
    await cache.set('key-1', 'https://cdn/x.mp4');
    expect(mockBucketPut).toHaveBeenCalledWith(
      'orgs/org-1/render-cache/key-1.json',
      expect.stringContaining('"segmentUrl":"https://cdn/x.mp4"'),
      expect.objectContaining({
        httpMetadata: { contentType: 'application/json' },
      }),
    );
    const payload = JSON.parse(mockBucketPut.mock.calls[0][1]);
    expect(payload.tenantId).toBe('org-1');
    expect(payload.cacheKey).toBe('key-1');
  });
});

describe('HyperFramesRenderer', () => {
  it('has engine hyperframes and license Apache-2.0', () => {
    const r = new HyperFramesRenderer();
    expect(r.engine).toBe('hyperframes');
    expect(r.licenseType).toBe('Apache-2.0');
  });

  it('renders timeline with cache hits through renderTimeline', async () => {
    const cache = createInMemorySegmentCache();
    await cache.set('mock-cache-key', 'https://cdn.example.com/cached.mp4');

    const renderSceneSegment = vi.fn().mockResolvedValue({
      segmentUrl: 'https://cdn.example.com/fresh.mp4',
      renderTimeMs: 1000,
    });

    const r = new HyperFramesRenderer({
      cacheStore: cache,
      renderSceneSegment,
    });

    const result = await r.renderTimeline(baseTimeline as never);

    expect(result.engine).toBe('hyperframes');
    expect(result.licenseType).toBe('Apache-2.0');
    expect(result.timelineId).toBe('timeline-1');
    expect(result.segments.length).toBe(2);
    expect(result.cacheHitRatio).toBe(1);
    expect(result.segments.every((s) => s.cacheHit)).toBe(true);
    expect(result.segments.every((s) => s.segmentUrl === 'https://cdn.example.com/cached.mp4')).toBe(true);
    expect(renderSceneSegment).not.toHaveBeenCalled();
  });

  it('renders uncached segments and stores them', async () => {
    const cache = createInMemorySegmentCache();
    const renderSceneSegment = vi.fn().mockResolvedValue({
      segmentUrl: 'https://cdn.example.com/fresh.mp4',
      renderTimeMs: 1500,
    });

    const r = new HyperFramesRenderer({
      cacheStore: cache,
      renderSceneSegment,
    });

    const result = await r.renderTimeline(baseTimeline as never);

    // Both scenes share the same mocked cache key, so the second scene hits
    // the cache populated by the first: 1 hit / 2 scenes = 0.5.
    expect(result.cacheHitRatio).toBe(0.5);
    expect(result.segments.length).toBe(2);
    expect(result.segments.filter((s) => !s.cacheHit).length).toBe(1);
    expect(result.segments.filter((s) => s.cacheHit).length).toBe(1);
    expect(result.segments.every((s) => s.segmentUrl === 'https://cdn.example.com/fresh.mp4')).toBe(true);
    expect(renderSceneSegment).toHaveBeenCalledTimes(1);
  });

  it('throws when no cacheStore and no renderSceneSegment', async () => {
    const r = new HyperFramesRenderer();
    await expect(r.renderTimeline(baseTimeline as never)).rejects.toThrow(
      /Real video renderer backend is not configured/,
    );
  });

  it('throws when no renderSceneSegment provided even with cacheStore', async () => {
    const r = new HyperFramesRenderer({ cacheStore: createInMemorySegmentCache() });
    await expect(r.renderTimeline(baseTimeline as never)).rejects.toThrow(
      /refusing to fabricate output artifact URL/,
    );
  });
});

describe('RemotionRenderer', () => {
  it('has engine remotion and license Remotion-Free-Tier', () => {
    const r = new RemotionRenderer();
    expect(r.engine).toBe('remotion');
    expect(r.licenseType).toBe('Remotion-Free-Tier');
  });

  it('renders timeline with cache misses', async () => {
    const renderSceneSegment = vi.fn().mockResolvedValue({
      segmentUrl: 'https://cdn.example.com/remotion.mp4',
      renderTimeMs: 800,
    });

    const r = new RemotionRenderer({ renderSceneSegment });

    const result = await r.renderTimeline(baseTimeline as never);

    expect(result.engine).toBe('remotion');
    expect(result.licenseType).toBe('Remotion-Free-Tier');
    expect(result.cacheHitRatio).toBe(0);
    expect(result.segments.length).toBe(2);
    expect(renderSceneSegment).toHaveBeenCalledTimes(2);
  });
});

describe('createVideoRenderer', () => {
  it('creates HyperFramesRenderer by default', () => {
    const r = createVideoRenderer();
    expect(r.engine).toBe('hyperframes');
    expect(r.licenseType).toBe('Apache-2.0');
  });

  it('creates RemotionRenderer when engine is remotion', () => {
    const r = createVideoRenderer('remotion');
    expect(r.engine).toBe('remotion');
    expect(r.licenseType).toBe('Remotion-Free-Tier');
  });
});

describe('createFfmpegRenderer', () => {
  it('creates HyperFramesRenderer with ffmpeg adapter', () => {
    const r = createFfmpegRenderer({} as never);
    expect(r.engine).toBe('hyperframes');
    expect(r.licenseType).toBe('Apache-2.0');
  });
});

describe('SophiaVideoTimelineSchema validation', () => {
  it('accepts a valid timeline', () => {
    const parsed = SophiaVideoTimelineSchema.parse(baseTimeline);
    expect(parsed.timelineId).toBe('timeline-1');
    expect(parsed.scenes.length).toBe(2);
  });

  it('rejects timeline with empty scenes', () => {
    expect(() =>
      SophiaVideoTimelineSchema.parse({
        ...baseTimeline,
        scenes: [],
      }),
    ).toThrow();
  });
});
