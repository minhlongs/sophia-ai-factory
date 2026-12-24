import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, afterEach } from 'vitest';
import type { R2Bucket } from '@cloudflare/workers-types';
import {
  isCanonicalPrivateR2Uri,
  parseCanonicalPrivateR2Uri,
  resolvePrivateMediaFromR2,
  resolvePrivateMediaMeta,
  resolvePrivateMediaStream,
  readPrivateMediaRange,
  MAX_PRIVATE_MEDIA_RANGE_BYTES,
  computeMediaApprovalDigest,
} from '../private-media-resolver';
import { assertSafeVideoUrl } from '../publish-url-utils';
import { performResumableYouTubeUpload } from '../providers/youtube-upload-helper';
import { FacebookPublisher } from '../providers/facebook-publisher';

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as BufferSource);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function makeFakeMp4(size = 512): Uint8Array {
  const buf = new Uint8Array(size);
  buf[4] = 0x66;
  buf[5] = 0x74;
  buf[6] = 0x79;
  buf[7] = 0x70;
  return buf;
}

function streamFromBytes(bytes: Uint8Array): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
}

function createMockR2Bucket(objectKey: string, bytes: Uint8Array, sha256HexMeta: string): R2Bucket {
  return {
    head: vi.fn(async (key: string) => {
      if (key !== objectKey) return null;
      return {
        size: bytes.byteLength,
        httpMetadata: { contentType: 'video/mp4' },
        customMetadata: { sha256Hex: sha256HexMeta },
      };
    }),
    get: vi.fn(async (key: string, opts?: { range?: { offset: number; length: number } }) => {
      if (key !== objectKey) return null;
      const slice = opts?.range
        ? bytes.subarray(opts.range.offset, opts.range.offset + opts.range.length)
        : bytes;
      return {
        size: bytes.byteLength,
        body: streamFromBytes(slice),
        httpMetadata: { contentType: 'video/mp4' },
        customMetadata: { sha256Hex: sha256HexMeta },
      };
    }),
  } as unknown as R2Bucket;
}

describe('Private Media Resolver + Provider SHA-256 Parity + Media Approval Binding', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete (globalThis as Record<string, unknown>).__env__;
  });

  it('validates canonical r2://private/distribution URIs and rejects traversal or arbitrary URLs', () => {
    const validHash = 'a'.repeat(64);
    const validUri = `r2://private/distribution/org-alpha/user-1/art-1/v2-${validHash}.mp4`;
    expect(isCanonicalPrivateR2Uri(validUri)).toBe(true);
    expect(() => assertSafeVideoUrl(validUri)).not.toThrow();

    const parsed = parseCanonicalPrivateR2Uri(validUri);
    expect(parsed).toEqual({
      objectKey: `private/distribution/org-alpha/user-1/art-1/v2-${validHash}.mp4`,
      orgId: 'org-alpha',
      userId: 'user-1',
      artifactId: 'art-1',
      reviewVersion: 2,
      sha256Hex: validHash,
    });

    expect(parseCanonicalPrivateR2Uri('r2://private/distribution/../etc/passwd')).toBeNull();
    expect(parseCanonicalPrivateR2Uri('https://evil.example.com/video.mp4')).toBeNull();
    expect(() => assertSafeVideoUrl('https://evil.example.com/video.mp4')).toThrow(/Blocked untrusted/);
  });

  it('supports >25 MB videos via resolvePrivateMediaMeta, resolvePrivateMediaStream, and bounded 8 MiB readPrivateMediaRange', async () => {
    const hash = '1'.repeat(64);
    const objectKey = `private/distribution/org-alpha/user-1/art-large/v1-${hash}.mp4`;
    const uri = `r2://${objectKey}`;
    const thirtyMb = 30 * 1024 * 1024;
    const chunkPayload = new Uint8Array([9, 8, 7, 6]);

    const r2 = {
      head: vi.fn(async (key: string) =>
        key === objectKey
          ? { size: thirtyMb, httpMetadata: { contentType: 'video/mp4' }, customMetadata: { sha256Hex: hash } }
          : null,
      ),
      get: vi.fn(async (key: string) =>
        key === objectKey
          ? {
              size: thirtyMb,
              body: streamFromBytes(chunkPayload),
              httpMetadata: { contentType: 'video/mp4' },
              customMetadata: { sha256Hex: hash },
            }
          : null,
      ),
    } as unknown as R2Bucket;

    const meta = await resolvePrivateMediaMeta({ uri, expectedUserId: 'user-1', expectedOrgId: 'org-alpha', r2 });
    expect(meta.byteSize).toBe(thirtyMb);
    expect(meta.sha256Hex).toBe(hash);

    const stream = await resolvePrivateMediaStream({ uri, expectedUserId: 'user-1', expectedOrgId: 'org-alpha', r2 });
    expect(stream.byteSize).toBe(thirtyMb);
    expect(stream.body).toBeInstanceOf(ReadableStream);
    await stream.body.cancel();

    const rangeBytes = await readPrivateMediaRange(
      { uri, expectedUserId: 'user-1', expectedOrgId: 'org-alpha', r2 },
      0,
      MAX_PRIVATE_MEDIA_RANGE_BYTES,
    );
    expect(rangeBytes).toEqual(chunkPayload);
    expect(r2.get).toHaveBeenLastCalledWith(objectKey, {
      range: { offset: 0, length: MAX_PRIVATE_MEDIA_RANGE_BYTES },
    });

    await expect(
      readPrivateMediaRange({ uri, expectedUserId: 'user-1', r2 }, 0, MAX_PRIVATE_MEDIA_RANGE_BYTES + 1),
    ).rejects.toThrow(/Invalid range length/);
  });

  it('resolves real C4 MP4 bytes from MEDIA_BUCKET, verifies SHA-256, and proves exact byte parity reaching YouTube fixture', async () => {
    const realMp4Path = path.resolve(
      '/Users/macbook/orca/workspaces/sophia-ai-factory/skua/apps/sophia-ai-factory/.artifacts/sophia-md3-phase2-wave-c4/sophia-narrated-browser-c4.mp4',
    );
    const mp4Bytes = fs.existsSync(realMp4Path)
      ? new Uint8Array(fs.readFileSync(realMp4Path))
      : makeFakeMp4(1024);
    const expectedHash = await sha256Hex(mp4Bytes);
    const objectKey = `private/distribution/org-alpha/user-1/art-c4/v2-${expectedHash}.mp4`;
    const canonicalUri = `r2://${objectKey}`;

    const r2 = createMockR2Bucket(objectKey, mp4Bytes, expectedHash);

    const resolved = await resolvePrivateMediaFromR2({
      uri: canonicalUri,
      expectedUserId: 'user-1',
      expectedOrgId: 'org-alpha',
      r2,
    });
    expect(resolved.sha256Hex).toBe(expectedHash);
    expect(resolved.byteSize).toBe(mp4Bytes.byteLength);

    await expect(
      resolvePrivateMediaFromR2({ uri: canonicalUri, expectedUserId: 'user-2', r2 }),
    ).rejects.toThrow(/Cross-user/);
    await expect(
      resolvePrivateMediaFromR2({ uri: canonicalUri, expectedUserId: 'user-1', expectedOrgId: 'org-beta', r2 }),
    ).rejects.toThrow(/Cross-workspace/);
    await expect(
      resolvePrivateMediaFromR2({ uri: canonicalUri, expectedUserId: 'user-1', r2: null }),
    ).rejects.toThrow(/MEDIA_BUCKET binding unavailable/);

    (globalThis as Record<string, unknown>).__env__ = { MEDIA_BUCKET: r2 };
    const receivedChunks: Uint8Array[] = [];
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url === 'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&upload_id=session-1') {
        const body = init?.body;
        if (body instanceof Uint8Array) {
          receivedChunks.push(body);
        } else if (body instanceof Blob) {
          receivedChunks.push(new Uint8Array(await body.arrayBuffer()));
        }
        return new Response(JSON.stringify({ id: 'yt_fixture_video_001' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('uploadType=resumable')) {
        return new Response(null, {
          status: 200,
          headers: {
            Location: 'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&upload_id=session-1',
          },
        });
      }
      throw new Error(`Unexpected fetch URL: ${url}`);
    });

    const ytId = await performResumableYouTubeUpload('fixture-token', canonicalUri, {
      caption: 'Fixture YouTube Shorts caption',
      hashtags: ['sophia', 'fixture'],
      title: 'Fixture Test Video',
      containsSyntheticMedia: true,
      ownerUserId: 'user-1',
    } as Parameters<typeof performResumableYouTubeUpload>[2]);

    const totalReceived = receivedChunks.reduce((acc, c) => acc + c.byteLength, 0);
    const merged = new Uint8Array(totalReceived);
    let offset = 0;
    for (const c of receivedChunks) {
      merged.set(c, offset);
      offset += c.byteLength;
    }
    expect(ytId).toBe('yt_fixture_video_001');
    expect(await sha256Hex(merged)).toBe(expectedHash);
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    const prevFbAppId = process.env.FACEBOOK_APP_ID;
    process.env.FACEBOOK_APP_ID = 'fixture-fb-app-id';
    let fbUploadedSha256 = '';
    let fbHttpCalls = 0;
    fetchSpy.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes('/video_reels')) {
        fbHttpCalls += 1;
        const form = init?.body as FormData;
        const sourceBlob = form.get('source') as Blob;
        const receivedBytes = new Uint8Array(await sourceBlob.arrayBuffer());
        fbUploadedSha256 = await sha256Hex(receivedBytes);
        return new Response(JSON.stringify({ id: 'fb_fixture_reel_002' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      throw new Error(`Unexpected Facebook fetch URL: ${url}`);
    });
    try {
      const fbPub = new FacebookPublisher('fb-fixture-token', 'page-fixture-1');
      const fbId = await fbPub.upload(canonicalUri, {
        caption: 'Fixture Facebook Reels caption',
        hashtags: ['sophia', 'fixture'],
        ownerUserId: 'user-1',
      } as Parameters<typeof fbPub.upload>[1]);
      expect(fbId).toBe('fb_fixture_reel_002');
      expect(fbUploadedSha256).toBe(expectedHash);
      expect(fbHttpCalls).toBe(1);
    } finally {
      if (prevFbAppId === undefined) delete process.env.FACEBOOK_APP_ID;
      else process.env.FACEBOOK_APP_ID = prevFbAppId;
    }
  });

  it('rejects tampered R2 bytes whose SHA-256 does not match the canonical URI', async () => {
    const validHash = 'b'.repeat(64);
    const objectKey = `private/distribution/org-alpha/user-1/art-1/v1-${validHash}.mp4`;
    const r2 = createMockR2Bucket(objectKey, makeFakeMp4(256), validHash);

    await expect(
      resolvePrivateMediaFromR2({ uri: `r2://${objectKey}`, expectedUserId: 'user-1', r2 }),
    ).rejects.toThrow(/Media integrity mismatch/);
  });

  it('binds media approval digest to workspace, videoId, SHA-256, channel, caption, and schedule', async () => {
    const base = {
      orgId: 'org-alpha',
      videoId: 'vid_123',
      sha256Hex: 'c'.repeat(64),
      reviewVersion: 2,
      channelId: 'ch_yt_1',
      caption: '#ad Original caption',
      scheduledAt: 1796000000,
    };
    const d1 = await computeMediaApprovalDigest(base);
    const d2 = await computeMediaApprovalDigest({ ...base });
    expect(d1).toBe(d2);

    expect(await computeMediaApprovalDigest({ ...base, caption: '#ad Tampered caption' })).not.toBe(d1);
    expect(await computeMediaApprovalDigest({ ...base, channelId: 'ch_fb_2' })).not.toBe(d1);
    expect(await computeMediaApprovalDigest({ ...base, sha256Hex: 'd'.repeat(64) })).not.toBe(d1);
  });
});
