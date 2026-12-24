import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  mockLookupUserApiKey: vi.fn(),
  mockUploadRenderAssetToVideoBucket: vi.fn(),
  mockGetD1: vi.fn(),
  mockGetOrDefault: vi.fn(),
}));

vi.mock('@/tree/byok/user-api-key-store', () => ({
  lookupUserApiKey: mocks.mockLookupUserApiKey,
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mocks.mockGetD1,
}));

vi.mock('@/seed/tenant-settings/registry', () => ({
  getOrDefault: mocks.mockGetOrDefault,
}));

vi.mock('../r2-render-asset-url', () => ({
  uploadRenderAssetToVideoBucket: mocks.mockUploadRenderAssetToVideoBucket,
}));

import {
  stageCustomerMediaBytes,
  verifyExternalMediaUrlZeroCogs,
} from '../byok-media-staging';

const SAMPLE_S3_JSON = JSON.stringify({
  endpoint: 'https://acct.r2.cloudflarestorage.com',
  region: 'auto',
  bucket: 'user-vault',
  accessKeyId: 'AKIA_TEST_KEY',
  secretAccessKey: 'SECRET_TEST_KEY',
  publicBaseUrl: 'https://vault.customer.com',
});

describe('byok-media-staging (Zero-COGS)', () => {
  const originalFallback = process.env.SOPHIA_ALLOW_OPERATOR_R2_FALLBACK;

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.SOPHIA_ALLOW_OPERATOR_R2_FALLBACK;
    mocks.mockGetD1.mockResolvedValue(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalFallback === undefined) {
      delete process.env.SOPHIA_ALLOW_OPERATOR_R2_FALLBACK;
    } else {
      process.env.SOPHIA_ALLOW_OPERATOR_R2_FALLBACK = originalFallback;
    }
  });

  it('prefers customer BYOK s3_storage first and writes 0 bytes to Sophia VIDEO_BUCKET', async () => {
    mocks.mockLookupUserApiKey.mockImplementation(async (_uid: string, provider: string) => {
      if (provider === 's3_storage') return { status: 'FOUND', key: SAMPLE_S3_JSON };
      return { status: 'NOT_CONFIGURED' };
    });
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(null, { status: 200 }));

    const staged = await stageCustomerMediaBytes({
      userId: 'user_1',
      tenantId: 'ws_1',
      runId: 'run_1',
      filename: 'voiceover.mp3',
      bytes: new Uint8Array([10, 20, 30]),
      contentType: 'audio/mpeg',
    });

    expect(staged).toEqual({
      url: 'https://vault.customer.com/tenants/ws_1/videos/run_1/voiceover.mp3',
      storageKey: 'https://vault.customer.com/tenants/ws_1/videos/run_1/voiceover.mp3',
      backend: 'customer_s3',
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(mocks.mockUploadRenderAssetToVideoBucket).not.toHaveBeenCalled();
  });

  it('uses customer fal.storage CDN via FAL_KEY when s3_storage is not configured (0 Sophia R2 writes)', async () => {
    mocks.mockLookupUserApiKey.mockImplementation(async (_uid: string, provider: string) => {
      if (provider === 'fal-ai') return { status: 'FOUND', key: 'fal_key_12345' };
      return { status: 'NOT_CONFIGURED' };
    });
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            upload_url: 'https://storage.fal.media/upload/abc',
            file_url: 'https://v3.fal.media/files/monkey/voiceover.mp3',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(new Response(null, { status: 200 }));

    const staged = await stageCustomerMediaBytes({
      userId: 'user_1',
      tenantId: 'ws_1',
      runId: 'run_1',
      filename: 'voiceover.mp3',
      bytes: new Uint8Array([1, 2, 3]),
      contentType: 'audio/mpeg',
    });

    expect(staged).toEqual({
      url: 'https://v3.fal.media/files/monkey/voiceover.mp3',
      storageKey: 'https://v3.fal.media/files/monkey/voiceover.mp3',
      backend: 'customer_fal_cdn',
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(mocks.mockUploadRenderAssetToVideoBucket).not.toHaveBeenCalled();
  });

  it('fails closed in Zero-COGS Strict Mode when neither s3_storage nor fal-ai key is configured', async () => {
    mocks.mockLookupUserApiKey.mockResolvedValue({ status: 'NOT_CONFIGURED' });

    await expect(
      stageCustomerMediaBytes({
        userId: 'user_1',
        tenantId: 'ws_1',
        runId: 'run_1',
        filename: 'voiceover.mp3',
        bytes: new Uint8Array([1, 2, 3]),
        contentType: 'audio/mpeg',
      }),
    ).rejects.toThrow('BYOK_MEDIA_STAGING_REQUIRED');
    expect(mocks.mockUploadRenderAssetToVideoBucket).not.toHaveBeenCalled();
  });

  it('verifies external MP4 URL via lightweight HEAD probe without buffering 50 MB or writing to Sophia R2', async () => {
    mocks.mockLookupUserApiKey.mockResolvedValue({ status: 'NOT_CONFIGURED' });
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(null, {
        status: 200,
        headers: {
          'content-type': 'video/mp4',
          'content-length': '12345678',
          etag: '"abc123"',
        },
      }),
    );

    const verified = await verifyExternalMediaUrlZeroCogs({
      tenantId: 'ws_1',
      runId: 'run_99',
      mediaUrl: 'https://v3.fal.media/files/final.mp4',
      userId: 'user_1',
    });

    expect(verified.backend).toBe('external_url_metadata');
    expect(verified.storageKey).toBe('https://v3.fal.media/files/final.mp4');
    expect(verified.byteSize).toBe(12345678);
    expect(verified.checksumSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(mocks.mockUploadRenderAssetToVideoBucket).not.toHaveBeenCalled();
  });

  it('uses /api/v1/settings/storage R2 config when useTenantStorage is true and s3_storage key is absent', async () => {
    mocks.mockLookupUserApiKey.mockResolvedValue({ status: 'NOT_CONFIGURED' });
    mocks.mockGetD1.mockResolvedValue({} as D1Database);
    mocks.mockGetOrDefault.mockResolvedValue({
      useTenantStorage: true,
      r2Endpoint: 'https://acct99.r2.cloudflarestorage.com',
      r2BucketName: 'my-kol-videos',
      r2AccessKeyId: 'AKIA_TENANT_R2',
      r2SecretAccessKey: 'SECRET_TENANT_R2',
      r2PublicBaseUrl: 'https://pub-tenant.r2.dev',
    });
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(null, { status: 200 }));

    const staged = await stageCustomerMediaBytes({
      userId: 'user_r2',
      tenantId: 'ws_r2',
      runId: 'run_r2',
      filename: 'voiceover.mp3',
      bytes: new Uint8Array([4, 5, 6]),
      contentType: 'audio/mpeg',
    });

    expect(staged).toEqual({
      url: 'https://pub-tenant.r2.dev/tenants/ws_r2/videos/run_r2/voiceover.mp3',
      storageKey: 'https://pub-tenant.r2.dev/tenants/ws_r2/videos/run_r2/voiceover.mp3',
      backend: 'customer_s3',
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(mocks.mockUploadRenderAssetToVideoBucket).not.toHaveBeenCalled();
  });

  it('sends Accept-Encoding: identity on both HEAD and Range probes and extracts total size from 206 Content-Range', async () => {
    mocks.mockLookupUserApiKey.mockResolvedValue({ status: 'NOT_CONFIGURED' });
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(null, {
          status: 200,
          headers: { 'content-type': 'video/mp4' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(new Uint8Array(1024), {
          status: 206,
          headers: {
            'content-type': 'video/mp4',
            'content-length': '1024',
            'content-range': 'bytes 0-1023/9268760',
            etag: '"fal-etag"',
          },
        }),
      );

    const verified = await verifyExternalMediaUrlZeroCogs({
      tenantId: 'ws_1',
      runId: 'run_206_range',
      mediaUrl: 'https://v3b.fal.media/files/b/0ab73b92/output.mp4',
      userId: 'user_1',
    });

    expect(verified.byteSize).toBe(9268760);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    const headInit = fetchSpy.mock.calls[0]?.[1];
    const rangeInit = fetchSpy.mock.calls[1]?.[1];
    expect(new Headers(headInit?.headers).get('accept-encoding')).toBe('identity');
    expect(new Headers(rangeInit?.headers).get('accept-encoding')).toBe('identity');
    expect(new Headers(rangeInit?.headers).get('range')).toBe('bytes=0-1023');
  });

  it('does not treat 206 Partial Content Content-Length slice as total MP4 size when Content-Range is absent', async () => {
    mocks.mockLookupUserApiKey.mockResolvedValue({ status: 'NOT_CONFIGURED' });
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(null, {
          status: 200,
          headers: { 'content-type': 'video/mp4' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(new Uint8Array(1024), {
          status: 206,
          headers: {
            'content-type': 'video/mp4',
            'content-length': '1024',
          },
        }),
      );

    const verified = await verifyExternalMediaUrlZeroCogs({
      tenantId: 'ws_1',
      runId: 'run_206_no_range',
      mediaUrl: 'https://v3b.fal.media/files/b/0ab73b92/output.mp4',
      userId: 'user_1',
    });

    expect(verified.byteSize).toBe(1);
    expect(verified.byteSize).not.toBe(1024);
  });
});
