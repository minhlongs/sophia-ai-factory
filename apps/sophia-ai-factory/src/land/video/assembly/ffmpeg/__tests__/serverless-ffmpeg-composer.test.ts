import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  buildFalComposePayload,
  composeServerlessVideo,
  submitFalComposeJob,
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

  it('emits OpenAPI keyframes in milliseconds for hybrid_video and voiceover when hybridTracks.arollDurationSec is positive', () => {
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
          { url: 'https://cdn.sophia.example.com/broll.mp4', timestamp: 9500, duration: 48000 },
        ],
      },
      {
        id: 'voiceover',
        type: 'audio',
        keyframes: [
          {
            url: 'https://cdn.sophia.example.com/voiceover-broll.mp3',
            timestamp: 9500,
            duration: 48000,
          },
        ],
      },
    ]);
  });

  it('submitFalSlideshowBrollJob submits 2-3 verified HTTPS image URLs with millisecond keyframes and respects circuit breaker + URL guards', async () => {
    let capturedBody: Record<string, unknown> | null = null;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        capturedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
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
      durationSec: 45,
      tenantId: 'ws_1',
    });
    expect(queued).toEqual({
      kind: 'queued',
      statusUrl: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/slide_1/status',
      responseUrl: 'https://queue.fal.run/fal-ai/ffmpeg-api/requests/slide_1',
    });
    expect(capturedBody).toEqual({
      tracks: [
        {
          id: 'broll_slideshow',
          type: 'image',
          keyframes: [
            { url: 'https://v3.fal.media/files/scene-1.png', timestamp: 0, duration: 15000 },
            { url: 'https://v3.fal.media/files/scene-2.png', timestamp: 15000, duration: 15000 },
            { url: 'https://v3.fal.media/files/scene-3.png', timestamp: 30000, duration: 15000 },
          ],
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
});
