import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  buildFalComposePayload,
  composeServerlessVideo,
  submitFalComposeJob,
  submitFalI2vMotionClipJob,
  submitFalMergeAudioVideoJob,
  submitFalMergeVideosJob,
  submitFalSingleCardVideoJob,
  submitFalSlideshowBrollJob,
} from '../serverless-ffmpeg-composer';
import { muxVideoAudio } from '../../muxer/ffmpeg-muxer-service';
import { streamUrlToR2 } from '@/land/video/storage/video-storage-service';

const mocks = vi.hoisted(() => ({
  getVideoBucket: vi.fn(),
  recordCost: vi.fn().mockResolvedValue(undefined),
  shouldAllowRequest: vi.fn().mockReturnValue(true),
  recordSuccess: vi.fn(),
  recordFailure: vi.fn(),
}));

vi.mock('@/land/video/storage/r2-binding', () => ({
  getVideoBucket: mocks.getVideoBucket,
  tenantScopedKey: (tenantId: string, jobId: string, stage: string) =>
    `tenants/${tenantId}/videos/${jobId}/${stage}`,
}));

vi.mock('@/land/video/templates/cost-ledger', () => ({
  recordCost: mocks.recordCost,
}));

vi.mock('@/seed/security/circuit-breaker', () => ({
  shouldAllowRequest: mocks.shouldAllowRequest,
  recordSuccess: mocks.recordSuccess,
  recordFailure: mocks.recordFailure,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

describe('composeServerlessVideo (F10) & streamUrlToR2 (F04-gen) & muxVideoAudio (F14)', () => {
  const putMock = vi.fn();
  const headMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.shouldAllowRequest.mockReturnValue(true);
    putMock.mockResolvedValue({ size: 250_000 });
    headMock.mockResolvedValue(null);
    mocks.getVideoBucket.mockResolvedValue({
      bucket: { put: putMock, head: headMock },
      publicBaseUrl: 'https://cdn.sophia.example.com',
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.CLOUDCONVERT_API_KEY;
  });

  it('resolves HTTPS URLs, polls fal.ai queue until COMPLETED, and streams real MP4 to R2', async () => {
    const fetchMock = vi
      .fn()
      // 1. POST queue.fal.run submit -> queue receipt
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            request_id: 'fal-req-1',
            status: 'IN_QUEUE',
            status_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/fal-req-1/status',
            response_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/fal-req-1',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      // 2. GET status_url -> COMPLETED
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: 'COMPLETED' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      // 3. GET response_url -> final video_url
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ video: { url: 'https://fal.media/files/composed-final.mp4' } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      // 4. GET composed-final.mp4 -> ReadableStream
      .mockResolvedValueOnce(
        new Response(new Uint8Array(250_000), {
          status: 200,
          headers: { 'Content-Type': 'video/mp4', 'Content-Length': '250000' },
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const result = await composeServerlessVideo(
      {
        jobId: 'job-1',
        tenantId: 'tenant-1',
        visualR2Key: 'video-jobs/job-1/video.mp4',
        audioR2Key: 'video-jobs/job-1/audio.mp3',
        watermark: { text: 'Sophia' },
      },
      'fal-byok-key',
    );

    expect(result).toEqual({
      finalR2Key: 'tenants/tenant-1/videos/job-1/final.mp4',
      costUsd: 0.01,
      degraded: false,
    });

    // Verify submit body used OpenAPI tracks[].keyframes in ms with resolved public HTTPS URLs
    const submitInit = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const submitBody = JSON.parse(String(submitInit.body)) as Record<string, unknown>;
    expect(submitBody).toEqual({
      tracks: [
        {
          id: 'video_main',
          type: 'video',
          keyframes: [
            {
              url: 'https://cdn.sophia.example.com/video-jobs/job-1/video.mp4',
              timestamp: 0,
              duration: 60000,
            },
          ],
        },
        {
          id: 'audio_main',
          type: 'audio',
          keyframes: [
            {
              url: 'https://cdn.sophia.example.com/video-jobs/job-1/audio.mp3',
              timestamp: 0,
              duration: 60000,
            },
          ],
        },
      ],
    });

    // Verify R2 put received a ReadableStream (not an ArrayBuffer of JSON queue bytes)
    expect(putMock).toHaveBeenCalledTimes(1);
    const [, streamArg] = putMock.mock.calls[0] as [string, unknown];
    expect(streamArg).toBeInstanceOf(ReadableStream);
  });

  it('rejects private/loopback URLs via SSRF guard in streamUrlToR2 (F04-gen)', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      streamUrlToR2({
        url: 'https://169.254.169.254/latest/meta-data',
        r2Key: 'videos/ssrf.mp4',
      }),
    ).rejects.toThrow('SSRF_BLOCKED');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fails closed with BYOK_REQUIRED in muxVideoAudio even when CLOUDCONVERT_API_KEY env is set (F14)', async () => {
    process.env.CLOUDCONVERT_API_KEY = 'operator-secret-key';

    await expect(
      muxVideoAudio({
        videoUrl: 'https://cdn.sophia.example.com/v.mp4',
        audioUrl: 'https://cdn.sophia.example.com/a.mp3',
        outputKey: 'video-jobs/m1/final.mp4',
      }),
    ).rejects.toThrow('BYOK_REQUIRED');
  });

  it('rejects untrusted fal.ai status_url hosts, FAILED queue jobs, and missing public base URL (F10)', async () => {
    // 1. Untrusted status_url host
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status_url: 'https://evil.example.com/status',
            response_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/1',
          }),
          { status: 200 },
        ),
      ),
    );
    await expect(
      composeServerlessVideo(
        { jobId: 'j2', tenantId: 't1', visualR2Key: 'https://cdn.sophia.example.com/v.mp4' },
        'fal-key',
      ),
    ).rejects.toThrow('untrusted host');

    // 2. FAILED queue job status
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              status_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/2/status',
              response_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/2',
            }),
            { status: 200 },
          ),
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ status: 'FAILED', error: 'bad codec' }), { status: 200 }),
        ),
    );
    await expect(
      composeServerlessVideo(
        { jobId: 'j3', tenantId: 't1', visualR2Key: 'https://cdn.sophia.example.com/v.mp4' },
        'fal-key',
      ),
    ).rejects.toThrow('bad codec');

    // 3. Missing public base URL for raw R2 key
    mocks.getVideoBucket.mockResolvedValueOnce({ bucket: { put: putMock }, publicBaseUrl: null });
    await expect(
      composeServerlessVideo(
        { jobId: 'j4', tenantId: 't1', visualR2Key: 'raw/key/v.mp4' },
        'fal-key',
      ),
    ).rejects.toThrow('Cannot resolve public HTTPS URL');
  });

  it('submitFalComposeJob resolves tenant-scoped R2 keys via HMAC-signed render-asset URLs when R2_PUBLIC_BASE_URL is unset', async () => {
    const prevSecret = process.env.VIDEO_DOWNLOAD_SIGNING_SECRET;
    const prevOrigin = process.env.NEXT_PUBLIC_APP_URL;
    const prevBase = process.env.R2_PUBLIC_BASE_URL;
    const prevHost = process.env.R2_PUBLIC_HOSTNAME;
    delete process.env.R2_PUBLIC_BASE_URL;
    delete process.env.R2_PUBLIC_HOSTNAME;
    process.env.VIDEO_DOWNLOAD_SIGNING_SECRET = 'fal-compose-signing-secret-1234';
    process.env.NEXT_PUBLIC_APP_URL = 'https://aff.mekongmind.com';
    mocks.getVideoBucket.mockResolvedValue({ bucket: { put: putMock }, publicBaseUrl: null });

    let capturedBody: Record<string, unknown> | null = null;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        capturedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return new Response(
          JSON.stringify({
            status_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/req_signed/status',
            response_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/req_signed',
          }),
          { status: 200 },
        );
      }),
    );

    try {
      const res = await submitFalComposeJob(
        {
          jobId: 'run_signed',
          tenantId: 'ws_1',
          visualR2Key: 'tenants/ws_1/videos/run_signed/aroll-hook.mp4',
          audioR2Key: 'tenants/ws_1/videos/run_signed/voiceover.mp3',
          hybridTracks: {
            arollHookR2Key: 'tenants/ws_1/videos/run_signed/aroll-hook.mp4',
            brollScreenR2Key: 'https://assets.example.com/broll/saas-ui.mp4',
          },
        },
        'fal-byok-key',
      );
      expect(res.kind).toBe('queued');
      const tracks =
        (
          capturedBody as unknown as {
            tracks?: Array<{
              id: string;
              type: string;
              keyframes: Array<{ url: string; timestamp: number; duration: number }>;
            }>;
          }
        )?.tracks ?? [];
      const videoTrack = tracks.find((t) => t.id === 'hybrid_video');
      const voiceover = tracks.find((t) => t.id === 'voiceover');
      expect(videoTrack?.type).toBe('video');
      expect(videoTrack?.keyframes[0]?.url).toMatch(
        /^https:\/\/aff\.mekongmind\.com\/api\/media\/render-asset\?token=/,
      );
      expect(videoTrack?.keyframes[1]?.url).toBe('https://assets.example.com/broll/saas-ui.mp4');
      expect(voiceover?.keyframes[0]?.url).toMatch(
        /^https:\/\/aff\.mekongmind\.com\/api\/media\/render-asset\?token=/,
      );
    } finally {
      if (prevSecret === undefined) delete process.env.VIDEO_DOWNLOAD_SIGNING_SECRET;
      else process.env.VIDEO_DOWNLOAD_SIGNING_SECRET = prevSecret;
      if (prevOrigin === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
      else process.env.NEXT_PUBLIC_APP_URL = prevOrigin;
      if (prevBase !== undefined) process.env.R2_PUBLIC_BASE_URL = prevBase;
      if (prevHost !== undefined) process.env.R2_PUBLIC_HOSTNAME = prevHost;
    }
  });

  it('emits OpenAPI keyframes in milliseconds for hybrid_video and voiceover using exact arollDurationSec and brollDurationSec', () => {
    const payload = buildFalComposePayload(
      {
        jobId: 'job-start-sec',
        tenantId: 'ws_1',
        visualR2Key: 'https://cdn.sophia.example.com/aroll.mp4',
        audioR2Key: 'https://cdn.sophia.example.com/voiceover-broll.mp3',
        hybridTracks: {
          arollHookR2Key: 'https://cdn.sophia.example.com/aroll.mp4',
          brollScreenR2Key: 'https://cdn.sophia.example.com/broll.mp4',
          arollDurationSec: 9.5,
          brollDurationSec: 31.2,
        },
      },
      null,
    );

    expect('tracks' in payload).toBe(true);
    if (!('tracks' in payload)) return;
    expect(payload.tracks).toEqual([
      {
        id: 'hybrid_video',
        type: 'video',
        keyframes: [
          { url: 'https://cdn.sophia.example.com/aroll.mp4', timestamp: 0, duration: 9500 },
          { url: 'https://cdn.sophia.example.com/broll.mp4', timestamp: 9500, duration: 31200 },
        ],
      },
      {
        id: 'voiceover',
        type: 'audio',
        keyframes: [
          {
            url: 'https://cdn.sophia.example.com/voiceover-broll.mp3',
            timestamp: 9500,
            duration: 31200,
          },
        ],
      },
    ]);
  });

  it('submitFalSlideshowBrollJob emits dense <=2000ms keyframes, optional voiceover audio track, and respects circuit breaker + URL guards', async () => {
    type SlideshowBody = {
      tracks: Array<{
        id: string;
        type: string;
        keyframes: Array<{ url: string; timestamp: number; duration: number }>;
      }>;
    };
    const captured: { body: SlideshowBody | null } = { body: null };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        captured.body = JSON.parse(String(init?.body)) as SlideshowBody;
        return new Response(
          JSON.stringify({
            status_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/slide_1/status',
            response_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/slide_1',
          }),
          { status: 200 },
        );
      }),
    );

    const queued = await submitFalSlideshowBrollJob({
      imageUrls: [
        'https://v3.fal.media/files/scene-1.png',
        'https://v3.fal.media/files/scene-2.png',
        'https://v3.fal.media/files/scene-3.png',
      ],
      apiKey: 'fal-byok-key',
      durationSec: 30,
      audioUrl: 'https://cdn.sophia.example.com/voiceover-broll.mp3',
      tenantId: 'ws_1',
    });
    expect(queued).toEqual({
      kind: 'queued',
      statusUrl: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/slide_1/status',
      responseUrl: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/slide_1',
    });
    expect(captured.body?.tracks).toHaveLength(2);
    const imgTrack = captured.body?.tracks[0];
    expect(imgTrack?.id).toBe('broll_slideshow');
    expect(imgTrack?.type).toBe('image');
    const keyframes = imgTrack?.keyframes ?? [];
    expect(keyframes.length).toBeGreaterThanOrEqual(15);
    expect(keyframes.every((k) => k.duration <= 2000 && k.duration > 0)).toBe(true);
    expect(keyframes.reduce((sum, k) => sum + k.duration, 0)).toBe(30000);
    expect(captured.body?.tracks[1]).toEqual({
      id: 'voiceover',
      type: 'audio',
      keyframes: [
        {
          url: 'https://cdn.sophia.example.com/voiceover-broll.mp3',
          timestamp: 0,
          duration: 30000,
        },
      ],
    });

    // Rejects unsafe/private image URL
    const unsafe = await submitFalSlideshowBrollJob({
      imageUrls: [
        'https://v3.fal.media/files/scene-1.png',
        'https://169.254.169.254/latest/meta-data',
      ],
      apiKey: 'fal-byok-key',
      tenantId: 'ws_1',
    });
    expect(unsafe).toEqual({ kind: 'degraded', reason: 'SLIDESHOW_IMAGE_URL_INVALID' });

    // Rejects < 2 images
    const tooFew = await submitFalSlideshowBrollJob({
      imageUrls: ['https://v3.fal.media/files/scene-1.png'],
      apiKey: 'fal-byok-key',
      tenantId: 'ws_1',
    });
    expect(tooFew).toEqual({ kind: 'degraded', reason: 'SLIDESHOW_IMAGE_COUNT_INVALID' });

    // Respects open circuit breaker
    mocks.shouldAllowRequest.mockReturnValueOnce(false);
    const breakerOpen = await submitFalSlideshowBrollJob({
      imageUrls: [
        'https://v3.fal.media/files/scene-1.png',
        'https://v3.fal.media/files/scene-2.png',
      ],
      apiKey: 'fal-byok-key',
      tenantId: 'ws_1',
    });
    expect(breakerOpen).toEqual({ kind: 'degraded', reason: 'FAL_CIRCUIT_BREAKER_OPEN' });
  });

  it('submitFalMergeVideosJob posts OpenAPI merge-videos payload with target_fps=25 and 1080x1920 resolution', async () => {
    let capturedUrl = '';
    let capturedBody: Record<string, unknown> | null = null;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        capturedUrl = url;
        capturedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return new Response(
          JSON.stringify({
            status_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/merge_1/status',
            response_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/merge_1',
          }),
          { status: 200 },
        );
      }),
    );

    const merged = await submitFalMergeVideosJob({
      videoUrls: [
        'https://cdn.heygen.com/aroll.mp4',
        'https://v3b.fal.media/files/broll-with-audio.mp4',
      ],
      falApiKey: 'fal-byok-key',
    });

    expect(capturedUrl).toBe('https://queue.fal.run/fal-ai/ffmpeg-api/merge-videos');
    expect(capturedBody).toEqual({
      video_urls: [
        'https://cdn.heygen.com/aroll.mp4',
        'https://v3b.fal.media/files/broll-with-audio.mp4',
      ],
      target_fps: 25,
      resolution: { width: 1080, height: 1920 },
    });
    expect(merged).toEqual({
      kind: 'queued',
      statusUrl: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/merge_1/status',
      responseUrl: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/merge_1',
    });
  });

  it('submitFalI2vMotionClipJob isolates fal-i2v-motion circuit breaker and validates URLs', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('Server error', { status: 503 })),
    );

    const failed = await submitFalI2vMotionClipJob({
      imageUrl: 'https://v3b.fal.media/files/b/scene.png',
      prompt: 'Smooth SaaS dashboard push-in',
      apiKey: 'fal-byok-key',
    });
    expect(failed).toEqual({ kind: 'degraded', reason: 'FAL_SUBMIT_HTTP_503' });
    expect(mocks.recordFailure).toHaveBeenCalledWith('fal-i2v-motion', expect.anything());

    const badUrl = await submitFalI2vMotionClipJob({
      imageUrl: 'http://127.0.0.1/private.png',
      prompt: 'test',
      apiKey: 'fal-byok-key',
    });
    expect(badUrl).toEqual({ kind: 'degraded', reason: 'I2V_IMAGE_URL_INVALID' });

    mocks.shouldAllowRequest.mockReturnValueOnce(false);
    const openBreaker = await submitFalI2vMotionClipJob({
      imageUrl: 'https://v3b.fal.media/files/b/scene.png',
      prompt: 'test',
      apiKey: 'fal-byok-key',
    });
    expect(openBreaker).toEqual({ kind: 'degraded', reason: 'FAL_I2V_CIRCUIT_BREAKER_OPEN' });
  });

  it('submitFalI2vMotionClipJob sends OpenAPI-compliant 720p payload without num_frames', async () => {
    let capturedBody: Record<string, unknown> = {};
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        capturedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return new Response(
          JSON.stringify({ video: { url: 'https://v3b.fal.media/files/b/i2v-720p.mp4' } }),
          { status: 200 },
        );
      }),
    );

    const res = await submitFalI2vMotionClipJob({
      imageUrl: 'https://v3b.fal.media/files/b/scene.png',
      prompt: 'Smooth SaaS dashboard push-in',
      apiKey: 'fal-byok-key',
    });
    expect(res).toEqual({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/b/i2v-720p.mp4',
    });
    expect(capturedBody.resolution).toBe('720p');
    expect(capturedBody.aspect_ratio).toBe('9:16');
    expect(capturedBody.num_frames).toBeUndefined();
    expect(capturedBody.frames_per_second).toBeUndefined();
  });

  it('submitFalSingleCardVideoJob sends strictly one image visual track and zero audio tracks', async () => {
    let capturedBody: { tracks?: Array<{ id: string; type: string; keyframes: Array<{ duration: number }> }> } = {};
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        capturedBody = JSON.parse(String(init?.body)) as typeof capturedBody;
        return new Response(
          JSON.stringify({ video_url: 'https://v3b.fal.media/files/b/card-clip.mp4' }),
          { status: 200 },
        );
      }),
    );

    const res = await submitFalSingleCardVideoJob({
      imageUrl: 'https://aff.mekongmind.com/api/render/card?type=proof&sig=abc',
      durationSec: 6,
      apiKey: 'fal-byok-key',
    });

    expect(res).toEqual({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/b/card-clip.mp4',
    });
    expect(capturedBody.tracks).toHaveLength(1);
    expect(capturedBody.tracks?.[0]?.type).toBe('image');
    expect(capturedBody.tracks?.[0]?.keyframes.every((k) => k.duration <= 2000)).toBe(true);
  });

  it('submitFalMergeAudioVideoJob calls merge-audio-video with video_fill freeze', async () => {
    let capturedUrl = '';
    let capturedBody: Record<string, unknown> = {};
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        capturedUrl = url;
        capturedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return new Response(
          JSON.stringify({ video: { url: 'https://v3b.fal.media/files/b/muxed-4beat.mp4' } }),
          { status: 200 },
        );
      }),
    );

    const res = await submitFalMergeAudioVideoJob({
      videoUrl: 'https://v3b.fal.media/files/b/merged-4beat.mp4',
      audioUrl: 'https://v3b.fal.media/files/b/voiceover.mp3',
      videoFill: 'freeze',
      apiKey: 'fal-byok-key',
    });

    expect(capturedUrl).toBe('https://queue.fal.run/fal-ai/ffmpeg-api/merge-audio-video');
    expect(capturedBody).toEqual({
      video_url: 'https://v3b.fal.media/files/b/merged-4beat.mp4',
      audio_url: 'https://v3b.fal.media/files/b/voiceover.mp3',
      video_fill: 'freeze',
    });
    expect(res).toEqual({
      kind: 'completed',
      outputVideoUrl: 'https://v3b.fal.media/files/b/muxed-4beat.mp4',
    });
  });

  it('submitFalSlideshowBrollJob allocates proportional beatWeights while capping CTA <= 4200ms and preserving exact total ms', async () => {
    type SlideshowBody = {
      tracks: Array<{
        id: string;
        type: string;
        keyframes: Array<{ url: string; timestamp: number; duration: number }>;
      }>;
    };
    const captured: { body: SlideshowBody | null } = { body: null };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        captured.body = JSON.parse(String(init?.body)) as SlideshowBody;
        return new Response(
          JSON.stringify({
            status_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/slide_w/status',
            response_url: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/slide_w',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }),
    );

    const queued = await submitFalSlideshowBrollJob({
      imageUrls: [
        'https://v3.fal.media/files/b1.png',
        'https://v3.fal.media/files/b2.png',
        'https://v3.fal.media/files/b3.png',
        'https://v3.fal.media/files/cta.png',
      ],
      beatWeights: [6, 12, 8, 14],
      apiKey: 'fal-byok-key',
      durationSec: 20,
      tenantId: 'ws_1',
    });

    expect(queued.kind).toBe('queued');
    const keyframes = captured.body?.tracks[0]?.keyframes ?? [];
    expect(keyframes.every((k) => k.duration <= 2000 && k.duration > 0)).toBe(true);
    expect(keyframes.reduce((sum, k) => sum + k.duration, 0)).toBe(20000);
    const ctaTotalMs = keyframes
      .filter((k) => k.url === 'https://v3.fal.media/files/cta.png')
      .reduce((sum, k) => sum + k.duration, 0);
    expect(ctaTotalMs).toBeLessThanOrEqual(4200);
    expect(ctaTotalMs).toBeGreaterThanOrEqual(1800);
  });
});
