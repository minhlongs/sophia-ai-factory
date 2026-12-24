import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { D1Database, R2Bucket } from '@cloudflare/workers-types';
import { collectTenantR2Keys, deleteR2Objects } from '../r2-asset-purger';

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

describe('r2-asset-purger', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('collectTenantR2Keys', () => {
    it('collects and deduplicates R2 keys across video_jobs, batch_jobs, and thumbnail_variants', async () => {
      const allMocks = [
        vi.fn().mockResolvedValue({
          results: [
            { audio_r2_key: 'a1.mp3', visual_r2_key: null, final_r2_key: 'shared.mp4' },
            { audio_r2_key: null, visual_r2_key: 'v1.mp4', final_r2_key: null },
          ],
        }),
        vi.fn().mockResolvedValue({
          results: [
            { input_r2_key: 'batch1.csv' },
            { input_r2_key: null },
          ],
        }),
        vi.fn().mockResolvedValue({
          results: [
            { r2_key: 'shared.mp4', preview_r2_key: 'thumb1.jpg' },
          ],
        }),
      ];
      let callIdx = 0;
      const db = {
        prepare: vi.fn(() => ({
          bind: vi.fn(() => ({
            all: allMocks[callIdx++],
          })),
        })),
      } as unknown as D1Database;

      const keys = await collectTenantR2Keys(db, 'tenant-1');
      expect(keys).toEqual(['a1.mp3', 'shared.mp4', 'v1.mp4', 'batch1.csv', 'thumb1.jpg']);
      expect(db.prepare).toHaveBeenCalledTimes(3);
    });

    it('handles undefined results and non-fatal query errors gracefully', async () => {
      let callIdx = 0;
      const handlers = [
        vi.fn().mockRejectedValue(new Error('no such table: video_jobs')),
        vi.fn().mockResolvedValue({ results: undefined }),
        vi.fn().mockResolvedValue({
          results: [{ r2_key: 'thumb-only.png', preview_r2_key: null }],
        }),
      ];
      const db = {
        prepare: vi.fn(() => ({
          bind: vi.fn(() => ({
            all: handlers[callIdx++],
          })),
        })),
      } as unknown as D1Database;

      const keys = await collectTenantR2Keys(db, 'tenant-2');
      expect(keys).toEqual(['thumb-only.png']);
    });
  });

  describe('deleteR2Objects', () => {
    it('returns zero counts immediately when keys array is empty', async () => {
      const bucket = { delete: vi.fn() } as unknown as R2Bucket;
      const summary = await deleteR2Objects(bucket, []);
      expect(summary).toEqual({ deleted: 0, failedKeys: [] });
      expect(bucket.delete).not.toHaveBeenCalled();
    });

    it('deletes keys and succeeds after transient retryable failures', async () => {
      const deleteFn = vi
        .fn()
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error('transient'))
        .mockResolvedValueOnce(undefined);
      const bucket = { delete: deleteFn } as unknown as R2Bucket;

      const summary = await deleteR2Objects(bucket, ['k1', 'k2'], 1);
      expect(summary).toEqual({ deleted: 2, failedKeys: [] });
      expect(deleteFn).toHaveBeenCalledTimes(3);
    });

    it('records permanently failing keys for both Error and non-Error throws', async () => {
      const deleteFn = vi
        .fn()
        .mockRejectedValueOnce(new Error('perm err'))
        .mockRejectedValueOnce('string error');
      const bucket = { delete: deleteFn } as unknown as R2Bucket;

      const summary = await deleteR2Objects(bucket, ['bad-err', 'bad-str'], 0);
      expect(summary).toEqual({ deleted: 0, failedKeys: ['bad-err', 'bad-str'] });
    });
  });
});
