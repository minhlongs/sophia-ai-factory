import { describe, it, expect, vi } from 'vitest';
import type { D1Database } from '@cloudflare/workers-types';
import {
  resolveLastActiveTimestamp,
  resolveRenderJobCounts,
} from '../activity-resolvers';

describe('activity-resolvers', () => {
  describe('resolveLastActiveTimestamp', () => {
    it('returns null when db is null', async () => {
      const ts = await resolveLastActiveTimestamp(null, 'u1', '2026-01-01T00:00:00Z');
      expect(ts).toBeNull();
    });

    it('uses session updatedAt and overrides with newer streak last_activity_date', async () => {
      let call = 0;
      const results = [
        { updatedAt: '2026-01-10T00:00:00Z', createdAt: '2026-01-01T00:00:00Z' },
        { last_activity_date: '2026-01-15T00:00:00Z', updated_at: 100 },
      ];
      const db = {
        prepare: vi.fn(() => ({
          bind: vi.fn(() => ({
            first: vi.fn().mockImplementation(async () => results[call++]),
          })),
        })),
      } as unknown as D1Database;

      const ts = await resolveLastActiveTimestamp(db, 'u1', null);
      expect(ts).toBe(new Date('2026-01-15T00:00:00Z').getTime());
    });

    it('falls back to session createdAt when updatedAt is null', async () => {
      let call = 0;
      const results = [
        { updatedAt: null, createdAt: '2026-01-05T00:00:00Z' },
        { last_activity_date: 'invalid-date', updated_at: null },
      ];
      const db = {
        prepare: vi.fn(() => ({
          bind: vi.fn(() => ({
            first: vi.fn().mockImplementation(async () => results[call++]),
          })),
        })),
      } as unknown as D1Database;

      const ts = await resolveLastActiveTimestamp(db, 'u1', null);
      expect(ts).toBe(new Date('2026-01-05T00:00:00Z').getTime());
    });

    it('falls back to userCreatedAt when both queries fail', async () => {
      const db = {
        prepare: vi.fn(() => ({
          bind: vi.fn(() => ({
            first: vi.fn().mockRejectedValue(new Error('table missing')),
          })),
        })),
      } as unknown as D1Database;

      const ts = await resolveLastActiveTimestamp(db, 'u1', '2026-01-02T00:00:00Z');
      expect(ts).toBe(new Date('2026-01-02T00:00:00Z').getTime());
    });
  });

  describe('resolveRenderJobCounts', () => {
    it('returns zeros when db is null', async () => {
      const res = await resolveRenderJobCounts(null, 'u1');
      expect(res).toEqual({ completedJobs: 0, failedJobs: 0 });
    });

    it('returns primary video_jobs counts when non-zero', async () => {
      const db = {
        prepare: vi.fn(() => ({
          bind: vi.fn(() => ({
            all: vi.fn().mockResolvedValue({
              results: [
                { status: 'published', cnt: 2 },
                { status: 'uploaded', cnt: 1 },
                { status: 'failed', cnt: 3 },
                { status: 'queued', cnt: 5 },
              ],
            }),
          })),
        })),
      } as unknown as D1Database;

      const res = await resolveRenderJobCounts(db, 'u1');
      expect(res).toEqual({ completedJobs: 3, failedJobs: 3 });
      expect(db.prepare).toHaveBeenCalledTimes(1);
    });

    it('falls back to legacy videos table when video_jobs has no completed or failed rows', async () => {
      let call = 0;
      const handlers = [
        vi.fn().mockRejectedValue(new Error('video_jobs missing')),
        vi.fn().mockResolvedValue({
          results: [
            { status: 'completed', cnt: 4 },
            { status: 'failed', cnt: 1 },
          ],
        }),
      ];
      const db = {
        prepare: vi.fn(() => ({
          bind: vi.fn(() => ({
            all: handlers[call++],
          })),
        })),
      } as unknown as D1Database;

      const res = await resolveRenderJobCounts(db, 'u1');
      expect(res).toEqual({ completedJobs: 4, failedJobs: 1 });
      expect(db.prepare).toHaveBeenCalledTimes(2);
    });
  });
});
