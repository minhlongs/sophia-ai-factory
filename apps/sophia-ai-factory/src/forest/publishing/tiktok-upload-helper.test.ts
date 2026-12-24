import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { R2Bucket } from '@cloudflare/workers-types';

const mocks = vi.hoisted(() => ({
  shouldAllowRequest: vi.fn(),
  recordSuccess: vi.fn(),
  recordFailure: vi.fn(),
  classifyError: vi.fn(),
  loggerInfo: vi.fn(),
  loggerWarn: vi.fn(),
}));

vi.mock('@/seed/security/circuit-breaker', () => ({
  shouldAllowRequest: mocks.shouldAllowRequest,
  recordSuccess: mocks.recordSuccess,
  recordFailure: mocks.recordFailure,
}));
vi.mock('@/seed/types/failure-kind', () => ({ classifyError: mocks.classifyError }));
vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: mocks.loggerInfo, warn: mocks.loggerWarn },
}));

import { TT_API, TIKTOK_CREATOR_INFO_ENDPOINT, uploadTikTokVideo } from './tiktok-upload-helper';

function creatorInfoResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200 });
}

const auditedCreator = () => creatorInfoResponse({
  data: { privacy_level_options: ['PUBLIC_TO_EVERYONE', 'MUTUAL_FOLLOW_FRIENDS', 'SELF_ONLY'] },
});

const unauditedCreator = () => creatorInfoResponse({ data: { privacy_level_options: ['SELF_ONLY'] } });

const successfulResponses = (publishId = 'publish-1', uploadUrl = 'https://upload.example/video') => [
  new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'Content-Type': 'video/mp4' } }),
  new Response(JSON.stringify({ data: { publish_id: publishId, upload_url: uploadUrl }, error: { code: 'ok' } }), { status: 200 }),
  new Response(null, { status: 204 }),
];

describe('uploadTikTokVideo', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.shouldAllowRequest.mockReturnValue(true);
    mocks.classifyError.mockReturnValue('SERVER_ERROR');
    delete (globalThis as Record<string, unknown>).__env__;
  });

  it('uploads one video chunk with public visibility and returns the processing ID', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(auditedCreator())
      .mockResolvedValueOnce(successfulResponses()[0])
      .mockResolvedValueOnce(successfulResponses()[1])
      .mockResolvedValueOnce(successfulResponses()[2]);
    vi.stubGlobal('fetch', fetchMock);

    await expect(uploadTikTokVideo('access-token', {
      videoUrl: 'https://cdn.example/video.mp4',
      title: 'A launch video',
      description: 'Description',
      privacy: 'public',
    })).resolves.toEqual({ platformVideoId: 'publish-1', status: 'processing' });

    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(TIKTOK_CREATOR_INFO_ENDPOINT);
    expect(fetchMock.mock.calls[1]?.[0]).toBe('https://cdn.example/video.mp4');
    expect((fetchMock.mock.calls[1]?.[1] as RequestInit)?.redirect).toBe('manual');
    expect(fetchMock.mock.calls[2]?.[0]).toBe(`${TT_API}/post/publish/video/init/`);
    const init = fetchMock.mock.calls[2]?.[1] as RequestInit;
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ Authorization: 'Bearer access-token', 'Content-Type': 'application/json' });
    expect(JSON.parse(String(init.body))).toEqual({
      post_info: {
        title: 'A launch video',
        privacy_level: 'PUBLIC_TO_EVERYONE',
        disable_duet: false,
        disable_comment: false,
        disable_stitch: false,
        is_aigc: true,
      },
      source_info: {
        source: 'FILE_UPLOAD',
        video_size: 3,
        chunk_size: 3,
        total_chunk_count: 1,
      },
    });
    expect(fetchMock.mock.calls[3]?.[0]).toBe('https://upload.example/video');
    const upload = fetchMock.mock.calls[3]?.[1] as RequestInit;
    expect(upload.method).toBe('PUT');
    expect(upload.headers).toEqual({
      'Content-Type': 'video/mp4',
      'Content-Length': '3',
      'Content-Range': 'bytes 0-2/3',
    });
    expect(mocks.recordSuccess).toHaveBeenLastCalledWith('tiktok');
    expect(mocks.recordFailure).not.toHaveBeenCalled();
  });

  it('rejects private IP / SSRF URLs before fetching', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(auditedCreator());
    vi.stubGlobal('fetch', fetchMock);

    await expect(uploadTikTokVideo('access-token', {
      videoUrl: 'https://169.254.169.254/latest/meta-data',
      title: 'SSRF attempt',
      description: '',
      privacy: 'public',
    })).rejects.toThrow(/SSRF_BLOCKED/);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(mocks.recordFailure).toHaveBeenCalledOnce();
  });

  it('streams r2:// private media in chunks via FILE_UPLOAD without arrayBuffer()', async () => {
    const hash = 'a'.repeat(64);
    const objectKey = `private/distribution/org-1/user-1/art-1/v1-${hash}.mp4`;
    const r2Uri = `r2://${objectKey}`;
    const bytes = new Uint8Array([10, 20, 30, 40]);

    const r2 = {
      head: vi.fn(async () => ({
        size: bytes.byteLength,
        httpMetadata: { contentType: 'video/mp4' },
        customMetadata: { sha256Hex: hash },
      })),
      get: vi.fn(async (_key: string, opts?: { range?: { offset: number; length: number } }) => {
        const start = opts?.range?.offset ?? 0;
        const len = opts?.range?.length ?? bytes.byteLength;
        const slice = bytes.subarray(start, start + len);
        return {
          size: bytes.byteLength,
          httpMetadata: { contentType: 'video/mp4' },
          customMetadata: { sha256Hex: hash },
          body: new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(slice);
              controller.close();
            },
          }),
        };
      }),
    } as unknown as R2Bucket;
    (globalThis as Record<string, unknown>).__env__ = { MEDIA_BUCKET: r2 };

    const fetchMock = vi.fn()
      .mockResolvedValueOnce(auditedCreator())
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: { publish_id: 'pub_r2_1', upload_url: 'https://upload.tiktok.com/v2' }, error: { code: 'ok' } }), { status: 200 }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);

    const res = await uploadTikTokVideo('access-token', {
      videoUrl: r2Uri,
      title: 'R2 Video',
      description: '',
      privacy: 'public',
      ownerUserId: 'user-1',
      ownerOrgId: 'org-1',
    } as Parameters<typeof uploadTikTokVideo>[1]);

    expect(res).toEqual({ platformVideoId: 'pub_r2_1', status: 'processing' });
    expect(r2.head).toHaveBeenCalledWith(objectKey);
    expect(r2.get).toHaveBeenCalledWith(objectKey, { range: { offset: 0, length: 4 } });
  });

  it('uses private visibility for non-public posts', async () => {
    const fetchMock = vi.fn();
    fetchMock.mockResolvedValueOnce(auditedCreator());
    for (const response of successfulResponses('publish-private')) fetchMock.mockResolvedValueOnce(response);
    vi.stubGlobal('fetch', fetchMock);

    await uploadTikTokVideo('access-token', {
      videoUrl: 'https://cdn.example/private.mp4',
      title: 'Private video',
      description: '',
      privacy: 'unlisted',
    });

    const init = fetchMock.mock.calls[2]?.[1] as RequestInit;
    expect(JSON.parse(String(init.body)).post_info.privacy_level).toBe('SELF_ONLY');
  });

  it('sends SELF_ONLY, logs a downgrade, and returns an explicit downgradeWarning when the creator cannot publish publicly', async () => {
    const fetchMock = vi.fn();
    fetchMock.mockResolvedValueOnce(unauditedCreator());
    for (const response of successfulResponses('publish-private')) fetchMock.mockResolvedValueOnce(response);
    vi.stubGlobal('fetch', fetchMock);

    const res = await uploadTikTokVideo('access-token', {
      videoUrl: 'https://cdn.example/private.mp4',
      title: 'Private video',
      description: '',
      privacy: 'public',
      channelId: 'chan_9',
    });

    const init = fetchMock.mock.calls[2]?.[1] as RequestInit;
    const body = JSON.parse(String(init.body));
    expect(body.post_info.privacy_level).toBe('SELF_ONLY');
    expect(body.post_info.is_aigc).toBe(true);
    expect(res.downgradeWarning).toBeDefined();
    expect(res.downgradeWarning).toContain('SELF_ONLY');
    expect(res.downgradeWarning).toMatch(/shadowban/i);
    expect(mocks.loggerWarn).toHaveBeenCalledOnce();
  });

  it('allows configuring is_aigc to false when containsSyntheticMedia is explicitly false', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(auditedCreator())
      .mockResolvedValueOnce(successfulResponses()[0])
      .mockResolvedValueOnce(successfulResponses()[1])
      .mockResolvedValueOnce(successfulResponses()[2]);
    vi.stubGlobal('fetch', fetchMock);

    const res = await uploadTikTokVideo('access-token', {
      videoUrl: 'https://cdn.example/video.mp4',
      title: 'Human filmed video',
      description: 'Description',
      privacy: 'public',
      containsSyntheticMedia: false,
    });

    const init = fetchMock.mock.calls[2]?.[1] as RequestInit;
    expect(JSON.parse(String(init.body)).post_info.is_aigc).toBe(false);
    expect(res.downgradeWarning).toBeUndefined();
  });

  it('never reaches the video init when the creator_info preflight refuses the response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      creatorInfoResponse({ error: { code: 'access_token_invalid' } }),
    ));

    await expect(uploadTikTokVideo('token', {
      videoUrl: 'https://cdn.example/video.mp4', title: 'Video', description: '', privacy: 'public',
    })).rejects.toThrow(/CREATOR_INFO_UNAVAILABLE/);

    expect(mocks.recordFailure).toHaveBeenCalled();
    expect(mocks.recordSuccess).not.toHaveBeenCalled();
  });

  it('does not call TikTok while the circuit breaker is open', async () => {
    const fetchMock = vi.fn();
    mocks.shouldAllowRequest.mockReturnValueOnce(false);
    vi.stubGlobal('fetch', fetchMock);

    await expect(uploadTikTokVideo('token', {
      videoUrl: 'https://cdn.example/video.mp4', title: 'Video', description: '',
    })).rejects.toThrow('Circuit breaker open for tiktok');

    expect(fetchMock).not.toHaveBeenCalled();
    expect(mocks.recordFailure).not.toHaveBeenCalled();
  });

  it('records a failed source-video request once', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(auditedCreator())
      .mockResolvedValueOnce(new Response('missing', { status: 404 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(uploadTikTokVideo('token', {
      videoUrl: 'https://cdn.example/missing.mp4', title: 'Video', description: '',
    })).rejects.toThrow('Failed to fetch video');

    expect(mocks.classifyError).toHaveBeenCalledOnce();
    expect(mocks.recordFailure).toHaveBeenCalledExactlyOnceWith('tiktok', 'SERVER_ERROR');
  });

  it('records TikTok init and upload HTTP failures exactly once', async () => {
    const initFailure = vi.fn()
      .mockResolvedValueOnce(auditedCreator())
      .mockResolvedValueOnce(new Response(new Uint8Array([1]), { status: 200 }))
      .mockResolvedValueOnce(new Response('rate limited', { status: 429 }));
    vi.stubGlobal('fetch', initFailure);

    await expect(uploadTikTokVideo('token', {
      videoUrl: 'https://cdn.example/video.mp4', title: 'Video', description: '',
    })).rejects.toThrow('TikTok upload init failed: 429');

    expect(mocks.recordFailure).toHaveBeenCalledExactlyOnceWith('tiktok', 'SERVER_ERROR');

    mocks.recordFailure.mockClear();
    mocks.classifyError.mockClear();
    const uploadFailure = vi.fn()
      .mockResolvedValueOnce(auditedCreator())
      .mockResolvedValueOnce(new Response(new Uint8Array([1]), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        data: { publish_id: 'publish-2', upload_url: 'https://upload.example/video' },
      }), { status: 200 }))
      .mockResolvedValueOnce(new Response('upload unavailable', { status: 503 }));
    vi.stubGlobal('fetch', uploadFailure);

    await expect(uploadTikTokVideo('token', {
      videoUrl: 'https://cdn.example/video.mp4', title: 'Video', description: '',
    })).rejects.toThrow('TikTok upload failed: 503');

    expect(mocks.classifyError).toHaveBeenCalledOnce();
    expect(mocks.recordFailure).toHaveBeenCalledExactlyOnceWith('tiktok', 'SERVER_ERROR');
  });

  it('uploads via inbox_draft mode without creator_info preflight or post_info and returns userGuidance', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(successfulResponses('inbox-draft-1')[0])
      .mockResolvedValueOnce(successfulResponses('inbox-draft-1')[1])
      .mockResolvedValueOnce(successfulResponses('inbox-draft-1')[2]);
    vi.stubGlobal('fetch', fetchMock);

    const res = await uploadTikTokVideo('access-token', {
      videoUrl: 'https://cdn.example/video.mp4',
      title: 'Inbox Draft Video',
      description: 'Desc',
      publishMode: 'inbox_draft',
    });

    expect(res.platformVideoId).toBe('inbox-draft-1');
    expect(res.status).toBe('processing');
    expect(res.publishMode).toBe('inbox_draft');
    expect(res.userGuidance).toContain('TikTok Creator Inbox');
    expect(res.downgradeWarning).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1]?.[0]).toBe(`${TT_API}/post/publish/inbox/video/init/`);
    const body = JSON.parse(String((fetchMock.mock.calls[1]?.[1] as RequestInit).body));
    expect(body.post_info).toBeUndefined();
    expect(mocks.recordSuccess).toHaveBeenCalledWith('tiktok');
  });

  it('auto-selects inbox_draft when grantedScopes only contains video.upload', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(successfulResponses('inbox-auto-1')[0])
      .mockResolvedValueOnce(successfulResponses('inbox-auto-1')[1])
      .mockResolvedValueOnce(successfulResponses('inbox-auto-1')[2]);
    vi.stubGlobal('fetch', fetchMock);

    const res = await uploadTikTokVideo('access-token', {
      videoUrl: 'https://cdn.example/video.mp4',
      title: 'Auto Inbox Draft',
      description: 'Desc',
      grantedScopes: ['user.info.basic', 'video.upload'],
    });

    expect(res.publishMode).toBe('inbox_draft');
    expect(res.platformVideoId).toBe('inbox-auto-1');
    expect(fetchMock.mock.calls[1]?.[0]).toBe(`${TT_API}/post/publish/inbox/video/init/`);
  });
});
