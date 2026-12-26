import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  buildAwsV4PutRequest,
  parseByokS3StorageConfig,
  uploadBytesToByokS3,
  type ByokS3StorageConfig,
} from '../byok-s3-presign';

const SAMPLE_CONFIG: ByokS3StorageConfig = {
  endpoint: 'https://account123.r2.cloudflarestorage.com',
  region: 'auto',
  bucket: 'customer-videos',
  accessKeyId: 'TEST_S3_ACCESS_KEY_ID_01',
  secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
  publicBaseUrl: 'https://media.customer-domain.com',
};

describe('byok-s3-presign', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('produces deterministic AWS SigV4 Authorization headers for identical inputs', async () => {
    const fixedDate = new Date('2026-12-18T12:00:00.000Z');
    const bytes = new TextEncoder().encode('hello-zero-cogs-video');

    const req1 = await buildAwsV4PutRequest({
      config: SAMPLE_CONFIG,
      objectKey: 'tenants/ws_1/videos/run_1/final.mp4',
      bytes,
      contentType: 'video/mp4',
      now: fixedDate,
    });
    const req2 = await buildAwsV4PutRequest({
      config: SAMPLE_CONFIG,
      objectKey: 'tenants/ws_1/videos/run_1/final.mp4',
      bytes,
      contentType: 'video/mp4',
      now: fixedDate,
    });

    expect(req1.url).toBe(
      'https://account123.r2.cloudflarestorage.com/customer-videos/tenants/ws_1/videos/run_1/final.mp4',
    );
    expect(req1.publicUrl).toBe(
      'https://media.customer-domain.com/tenants/ws_1/videos/run_1/final.mp4',
    );
    expect(req1.headers['x-amz-date']).toBe('20261218T120000Z');
    expect(req1.headers.Authorization).toBe(req2.headers.Authorization);
    expect(req1.headers.Authorization).toMatch(
      /^AWS4-HMAC-SHA256 Credential=TEST_S3_ACCESS_KEY_ID_01\/20261218\/auto\/s3\/aws4_request, SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date, Signature=[0-9a-f]{64}$/,
    );
  });

  it('rejects private IP / loopback / non-HTTPS endpoints and publicBaseUrls (SSRF)', () => {
    expect(
      parseByokS3StorageConfig(
        JSON.stringify({ ...SAMPLE_CONFIG, endpoint: 'http://account123.r2.cloudflarestorage.com' }),
      ),
    ).toBeNull();
    expect(
      parseByokS3StorageConfig(
        JSON.stringify({ ...SAMPLE_CONFIG, endpoint: 'https://169.254.169.254/latest' }),
      ),
    ).toBeNull();
    expect(
      parseByokS3StorageConfig(
        JSON.stringify({ ...SAMPLE_CONFIG, publicBaseUrl: 'https://127.0.0.1/media' }),
      ),
    ).toBeNull();
    expect(
      parseByokS3StorageConfig(
        JSON.stringify({ ...SAMPLE_CONFIG, bucket: '../escape' }),
      ),
    ).toBeNull();

    const valid = parseByokS3StorageConfig(JSON.stringify(SAMPLE_CONFIG));
    expect(valid).toEqual(SAMPLE_CONFIG);
  });

  it('uploads bytes via PUT with redirect: manual and returns customer publicUrl', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(null, { status: 200 }));

    const result = await uploadBytesToByokS3({
      config: SAMPLE_CONFIG,
      objectKey: 'tenants/ws_1/videos/run_1/voiceover.mp3',
      bytes: new Uint8Array([1, 2, 3, 4]),
      contentType: 'audio/mpeg',
    });

    expect(result).toEqual({
      objectKey: 'tenants/ws_1/videos/run_1/voiceover.mp3',
      publicUrl: 'https://media.customer-domain.com/tenants/ws_1/videos/run_1/voiceover.mp3',
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://account123.r2.cloudflarestorage.com/customer-videos/tenants/ws_1/videos/run_1/voiceover.mp3',
      expect.objectContaining({
        method: 'PUT',
        redirect: 'manual',
      }),
    );
  });
});
