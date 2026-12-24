import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockUpload = vi.fn();
const mockGetD1 = vi.hoisted(() => vi.fn());

vi.mock('../publisher-factory', () => ({
  buildPublisher: () => ({ upload: (...args: unknown[]) => mockUpload(...args) }),
}));

vi.mock('@/seed/db/client', () => ({
  createServerClient: vi.fn(),
  getD1: mockGetD1,
}));

import { uploadToProvider } from '../upload-executor';

describe('uploadToProvider — ambiguous timeout and non-retriable safety', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetD1.mockResolvedValue(null);
  });

  it('treats ambiguous AbortError/TimeoutError as non-retriable and does NOT schedule blind retry', async () => {
    const updateEq = vi.fn(async () => ({ error: null }));
    const db = {
      from: () => ({ update: () => ({ eq: updateEq }) }),
    } as never;
    const scheduleRetry = vi.fn(async () => {});

    const timeoutErr = Object.assign(new Error('Provider request timed out'), { name: 'AbortError' });
    mockUpload.mockRejectedValueOnce(timeoutErr);

    const res = await uploadToProvider({
      channel: { id: 'ch_1', provider: 'youtube' } as never,
      accessToken: 'tok',
      videoUrl: 'r2://private/distribution/org/user/art/v1-' + 'a'.repeat(64) + '.mp4',
      job: { id: 'job_1', caption: 'test', retry_count: 0 } as never,
      db,
      jobId: 'job_1',
      retryCount: 1,
      scheduleRetry,
      tenantId: 'org-1',
      userId: 'user-1',
    });

    expect(res.shouldRetry).toBe(false);
    expect(scheduleRetry).not.toHaveBeenCalled();
    expect(updateEq).toHaveBeenCalledWith('id', 'job_1');
  });

  it('loads tiktok_granted_scopes from D1 platform_configs and forwards grantedScopes to pub.upload', async () => {
    const first = vi.fn().mockResolvedValue({
      encrypted_value: JSON.stringify({
        scope: 'user.info.basic,video.upload',
        grantedScopes: ['user.info.basic', 'video.upload'],
      }),
    });
    const bind = vi.fn().mockReturnValue({ first });
    const prepare = vi.fn().mockReturnValue({ bind });
    mockGetD1.mockResolvedValueOnce({ prepare });
    mockUpload.mockResolvedValueOnce('tt_inbox_pub_42');

    const db = {
      from: () => ({ update: () => ({ eq: vi.fn(async () => ({ error: null })) }) }),
    } as never;

    const res = await uploadToProvider({
      channel: { id: 'ch_tt_1', provider: 'tiktok', external_account_id: 'tt_open_99' } as never,
      accessToken: 'tt_tok',
      videoUrl: 'https://cdn.example.com/v.mp4',
      job: { id: 'job_tt_1', caption: 'draft test', retry_count: 0 } as never,
      db,
      jobId: 'job_tt_1',
      retryCount: 1,
      scheduleRetry: vi.fn(async () => {}),
      tenantId: 'org-1',
      userId: 'user-1',
    });

    expect(res).toEqual({ externalPostId: 'tt_inbox_pub_42', shouldRetry: false });
    expect(bind).toHaveBeenCalledWith('tiktok_granted_scopes:org-1:tt_open_99');
    expect(mockUpload).toHaveBeenCalledWith(
      'https://cdn.example.com/v.mp4',
      expect.objectContaining({ grantedScopes: ['user.info.basic', 'video.upload'] }),
    );
  });

  it('supports legacy { scopes } and { scope } shapes and ignores invalid JSON gracefully', async () => {
    const first = vi
      .fn()
      .mockResolvedValueOnce({ encrypted_value: JSON.stringify({ scopes: ['video.upload'] }) })
      .mockResolvedValueOnce({ encrypted_value: JSON.stringify({ scope: 'user.info.basic,video.upload' }) })
      .mockResolvedValueOnce({ encrypted_value: '{bad-json' });
    const bind = vi.fn().mockReturnValue({ first });
    const prepare = vi.fn().mockReturnValue({ bind });
    mockGetD1.mockResolvedValue({ prepare });
    mockUpload.mockResolvedValue('tt_ok');

    const db = {
      from: () => ({ update: () => ({ eq: vi.fn(async () => ({ error: null })) }) }),
    } as never;
    const baseArgs = {
      channel: { id: 'ch_tt_1', provider: 'tiktok', external_account_id: 'tt_open_99' } as never,
      accessToken: 'tt_tok',
      videoUrl: 'https://cdn.example.com/v.mp4',
      job: { id: 'job_tt_2', caption: 'test', retry_count: 0 } as never,
      db,
      jobId: 'job_tt_2',
      retryCount: 1,
      scheduleRetry: vi.fn(async () => {}),
      tenantId: 'org-1',
      userId: 'user-1',
    };

    await uploadToProvider(baseArgs);
    expect(mockUpload).toHaveBeenNthCalledWith(
      1,
      'https://cdn.example.com/v.mp4',
      expect.objectContaining({ grantedScopes: ['video.upload'] }),
    );

    await uploadToProvider(baseArgs);
    expect(mockUpload).toHaveBeenNthCalledWith(
      2,
      'https://cdn.example.com/v.mp4',
      expect.objectContaining({ grantedScopes: ['user.info.basic', 'video.upload'] }),
    );

    await uploadToProvider(baseArgs);
    expect(mockUpload.mock.calls[2]?.[1]).not.toHaveProperty('grantedScopes');
  });
});
