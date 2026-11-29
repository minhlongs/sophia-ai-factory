/**
 * Unit tests for get-canonical-video-url.ts
 *
 * Covers: valid r2_key, missing row, foreign user, null r2_key,
 *         missing R2_PUBLIC_HOSTNAME env var.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// ── Mocks ─────────────────────────────────────────────────────────────────────

vi.mock('@/seed/db/client', () => ({
  getD1: vi.fn(),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn() },
}));

import {
  getCanonicalVideoUrl,
  VideoNotFoundError,
  VideoUnauthorizedError,
  VideoNotMirroredError,
} from '../storage/get-canonical-video-url';
import { getD1 } from '@/seed/db/client';

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeD1(
  videoRow: Record<string, unknown> | null,
  artifactRow: Record<string, unknown> | null = null,
) {
  return {
    prepare: (sql: string) => ({
      bind: () => ({
        first: vi.fn().mockResolvedValue(
          sql.includes('affiliate_media_artifacts') ? artifactRow : videoRow,
        ),
      }),
    }),
  } as unknown as D1Database;
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('getCanonicalVideoUrl', () => {
  const USER_ID = 'user-abc';
  const VIDEO_ID = 'video-123';
  const R2_KEY = 'video-jobs/mission-xyz/final.mp4';
  const R2_HOST = 'pub-test.r2.dev';

  const originalEnv = process.env;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv, R2_PUBLIC_HOSTNAME: R2_HOST };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('returns canonical R2 URL when video exists and is owned by user', async () => {
    vi.mocked(getD1).mockResolvedValue(
      makeD1({ id: VIDEO_ID, user_id: USER_ID, r2_key: R2_KEY }),
    );

    const url = await getCanonicalVideoUrl(VIDEO_ID, USER_ID);
    expect(url).toBe(`https://${R2_HOST}/${R2_KEY}`);
  });

  it('throws VideoNotFoundError when row does not exist', async () => {
    vi.mocked(getD1).mockResolvedValue(makeD1(null));

    await expect(getCanonicalVideoUrl(VIDEO_ID, USER_ID)).rejects.toThrow(
      VideoNotFoundError,
    );
  });

  it('throws VideoUnauthorizedError when user_id does not match', async () => {
    vi.mocked(getD1).mockResolvedValue(
      makeD1({ id: VIDEO_ID, user_id: 'other-user', r2_key: R2_KEY }),
    );

    await expect(getCanonicalVideoUrl(VIDEO_ID, USER_ID)).rejects.toThrow(
      VideoUnauthorizedError,
    );
  });

  it('throws VideoNotMirroredError when r2_key is null', async () => {
    vi.mocked(getD1).mockResolvedValue(
      makeD1({ id: VIDEO_ID, user_id: USER_ID, r2_key: null }),
    );

    await expect(getCanonicalVideoUrl(VIDEO_ID, USER_ID)).rejects.toThrow(
      VideoNotMirroredError,
    );
  });

  it('throws generic Error when R2_PUBLIC_HOSTNAME is not configured', async () => {
    delete process.env.R2_PUBLIC_HOSTNAME;

    vi.mocked(getD1).mockResolvedValue(
      makeD1({ id: VIDEO_ID, user_id: USER_ID, r2_key: R2_KEY }),
    );

    await expect(getCanonicalVideoUrl(VIDEO_ID, USER_ID)).rejects.toThrow(
      'R2_PUBLIC_HOSTNAME env var not configured',
    );
  });

  it('falls back to affiliate_media_artifacts when videos table has no matching row', async () => {
    vi.mocked(getD1).mockResolvedValue(
      makeD1(null, {
        id: 'art_run_1',
        tenant_id: USER_ID,
        storage_key: 'tenants/user-abc/videos/run_1/final.mp4',
      }),
    );

    const url = await getCanonicalVideoUrl('art_run_1', USER_ID);
    expect(url).toBe(`https://${R2_HOST}/tenants/user-abc/videos/run_1/final.mp4`);
  });

  it('throws VideoUnauthorizedError when affiliate_media_artifacts tenant_id mismatches', async () => {
    vi.mocked(getD1).mockResolvedValue(
      makeD1(null, {
        id: 'art_run_1',
        tenant_id: 'foreign-tenant',
        storage_key: 'tenants/foreign-tenant/videos/run_1/final.mp4',
      }),
    );

    await expect(getCanonicalVideoUrl('art_run_1', USER_ID)).rejects.toThrow(
      VideoUnauthorizedError,
    );
  });

  it('throws VideoNotMirroredError when affiliate_media_artifacts storage_key is empty', async () => {
    vi.mocked(getD1).mockResolvedValue(
      makeD1(null, {
        id: 'art_run_1',
        tenant_id: USER_ID,
        storage_key: '',
      }),
    );

    await expect(getCanonicalVideoUrl('art_run_1', USER_ID)).rejects.toThrow(
      VideoNotMirroredError,
    );
  });

  it('allows workspace tenantId for canonical private R2 distribution URI when URI orgId matches tenantId and userId matches owner', async () => {
    const sha = 'a'.repeat(64);
    const privateUri = `r2://private/distribution/org_ws_1/${USER_ID}/fv_art_1/v2-${sha}.mp4`;
    vi.mocked(getD1).mockResolvedValue(
      makeD1({
        id: 'vid_private_1',
        user_id: USER_ID,
        r2_key: null,
        video_url: privateUri,
      }),
    );

    await expect(getCanonicalVideoUrl('vid_private_1', 'org_ws_1')).resolves.toBe(
      privateUri,
    );
  });

  it('rejects wrong workspace tenantId for canonical private R2 distribution URI', async () => {
    const sha = 'b'.repeat(64);
    const privateUri = `r2://private/distribution/org_ws_1/${USER_ID}/fv_art_1/v2-${sha}.mp4`;
    vi.mocked(getD1).mockResolvedValue(
      makeD1({
        id: 'vid_private_2',
        user_id: USER_ID,
        r2_key: null,
        video_url: privateUri,
      }),
    );

    await expect(getCanonicalVideoUrl('vid_private_2', 'org_ws_other')).rejects.toThrow(
      VideoUnauthorizedError,
    );
  });

  it('rejects cross-workspace access when the same user belongs to two workspaces', async () => {
    const sha = 'c'.repeat(64);
    const ws1PrivateUri = `r2://private/distribution/org_ws_1/${USER_ID}/fv_art_1/v1-${sha}.mp4`;
    vi.mocked(getD1).mockResolvedValue(
      makeD1({
        id: 'vid_dual_ws',
        user_id: USER_ID,
        r2_key: null,
        video_url: ws1PrivateUri,
      }),
    );

    // Same user owns the video in org_ws_1, but requests it under org_ws_2
    await expect(getCanonicalVideoUrl('vid_dual_ws', 'org_ws_2')).rejects.toThrow(
      VideoUnauthorizedError,
    );
    // Allowed under the matching workspace org_ws_1
    await expect(getCanonicalVideoUrl('vid_dual_ws', 'org_ws_1')).resolves.toBe(
      ws1PrivateUri,
    );
  });

  it('rejects wrong user when canonical private R2 URI userId mismatches DB owner', async () => {
    const sha = 'd'.repeat(64);
    const mismatchedUri = `r2://private/distribution/org_ws_1/other-user/fv_art_1/v1-${sha}.mp4`;
    vi.mocked(getD1).mockResolvedValue(
      makeD1({
        id: 'vid_wrong_uri_user',
        user_id: USER_ID,
        r2_key: null,
        video_url: mismatchedUri,
      }),
    );

    await expect(getCanonicalVideoUrl('vid_wrong_uri_user', 'org_ws_1')).rejects.toThrow(
      VideoUnauthorizedError,
    );
    await expect(getCanonicalVideoUrl('vid_wrong_uri_user', USER_ID)).rejects.toThrow(
      VideoUnauthorizedError,
    );
  });

  it('fails closed on malformed canonical private R2 URI', async () => {
    const malformedTraversal = `r2://private/distribution/org_ws_1/${USER_ID}/../escape/v1-${'e'.repeat(64)}.mp4`;
    vi.mocked(getD1).mockResolvedValue(
      makeD1({
        id: 'vid_malformed_1',
        user_id: USER_ID,
        r2_key: null,
        video_url: malformedTraversal,
      }),
    );

    // Workspace tenant cannot match malformed URI
    await expect(getCanonicalVideoUrl('vid_malformed_1', 'org_ws_1')).rejects.toThrow(
      VideoUnauthorizedError,
    );
    // Direct owner also fails closed (VideoNotMirroredError) rather than returning malformed URI
    await expect(getCanonicalVideoUrl('vid_malformed_1', USER_ID)).rejects.toThrow(
      VideoNotMirroredError,
    );

    const malformedShortSha = `r2://private/distribution/org_ws_1/${USER_ID}/fv_art_1/v1-deadbeef.mp4`;
    vi.mocked(getD1).mockResolvedValue(
      makeD1({
        id: 'vid_malformed_2',
        user_id: USER_ID,
        r2_key: null,
        video_url: malformedShortSha,
      }),
    );
    await expect(getCanonicalVideoUrl('vid_malformed_2', 'org_ws_1')).rejects.toThrow(
      VideoUnauthorizedError,
    );
  });

  it('fails closed when ownership metadata or caller identity is missing', async () => {
    vi.mocked(getD1).mockResolvedValue(
      makeD1({
        id: 'vid_no_owner',
        user_id: '',
        r2_key: R2_KEY,
        video_url: null,
      }),
    );

    await expect(getCanonicalVideoUrl('vid_no_owner', USER_ID)).rejects.toThrow(
      VideoUnauthorizedError,
    );
    await expect(getCanonicalVideoUrl('vid_no_owner', '')).rejects.toThrow(
      VideoUnauthorizedError,
    );
  });

  it('fails closed when D1 database binding is unavailable', async () => {
    vi.mocked(getD1).mockResolvedValue(null as unknown as D1Database);

    await expect(getCanonicalVideoUrl(VIDEO_ID, USER_ID)).rejects.toThrow(
      'D1 database binding not available',
    );
  });
});
