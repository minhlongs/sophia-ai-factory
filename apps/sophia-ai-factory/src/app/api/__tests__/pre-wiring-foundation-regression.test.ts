import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  getVideoService: vi.fn(),
  requireAdmin: vi.fn(),
  getD1: vi.fn(),
}));

vi.mock('@/seed/auth/better-auth-session', () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock('@/land/services/factory', () => ({
  ServiceFactory: {
    getVideoService: mocks.getVideoService,
  },
}));

vi.mock('@/seed/auth/require-admin', () => ({
  requireAdmin: mocks.requireAdmin,
}));

vi.mock('@/seed/db/client', () => ({
  getD1: mocks.getD1,
}));

import { GET as getAvatars, _resetCacheForTest as resetAvatarsCache } from '@/app/api/heygen/avatars/route';
import { GET as getVoices, _resetCacheForTest as resetVoicesCache } from '@/app/api/heygen/voices/route';
import { GET as getAdminPayoutQueue } from '@/app/api/admin/payouts/queue/route';

describe('Track B Pre-Wiring Foundation Regression Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetAvatarsCache();
    resetVoicesCache();
  });

  describe('B1: HeyGen cache isolation across users', () => {
    it('isolates cached avatars per user.id and never leaks tenant A assets to tenant B', async () => {
      mocks.getVideoService
        .mockResolvedValueOnce({ listAvatars: async () => [{ id: 'avatar_user_a' }] })
        .mockResolvedValueOnce({ listAvatars: async () => [{ id: 'avatar_user_b' }] });

      mocks.getCurrentUser.mockResolvedValueOnce({ id: 'user_a' });
      const resA = await getAvatars();
      expect(resA.status).toBe(200);
      expect(await resA.json()).toEqual({ avatars: [{ id: 'avatar_user_a' }] });

      mocks.getCurrentUser.mockResolvedValueOnce({ id: 'user_b' });
      const resB = await getAvatars();
      expect(resB.status).toBe(200);
      expect(await resB.json()).toEqual({ avatars: [{ id: 'avatar_user_b' }] });

      // Repeat call for user_a hits user_a cache without invoking ServiceFactory a 3rd time
      mocks.getCurrentUser.mockResolvedValueOnce({ id: 'user_a' });
      const resACached = await getAvatars();
      expect(await resACached.json()).toEqual({ avatars: [{ id: 'avatar_user_a' }] });
      expect(mocks.getVideoService).toHaveBeenCalledTimes(2);
    });

    it('isolates cached voices per user.id and never leaks tenant A voices to tenant B', async () => {
      mocks.getVideoService
        .mockResolvedValueOnce({ listVoices: async () => [{ id: 'voice_user_a' }] })
        .mockResolvedValueOnce({ listVoices: async () => [{ id: 'voice_user_b' }] });

      mocks.getCurrentUser.mockResolvedValueOnce({ id: 'user_a' });
      const resA = await getVoices();
      expect(resA.status).toBe(200);
      expect(await resA.json()).toEqual({ voices: [{ id: 'voice_user_a' }] });

      mocks.getCurrentUser.mockResolvedValueOnce({ id: 'user_b' });
      const resB = await getVoices();
      expect(resB.status).toBe(200);
      expect(await resB.json()).toEqual({ voices: [{ id: 'voice_user_b' }] });

      // Repeat call for user_a hits user_a cache without invoking ServiceFactory a 3rd time
      mocks.getCurrentUser.mockResolvedValueOnce({ id: 'user_a' });
      const resACached = await getVoices();
      expect(await resACached.json()).toEqual({ voices: [{ id: 'voice_user_a' }] });
      expect(mocks.getVideoService).toHaveBeenCalledTimes(2);
    });
  });

  describe('B2: Admin payout queue canonical getD1() resolution', () => {
    it('reads payout queue via canonical getD1() with admin authorization', async () => {
      mocks.requireAdmin.mockResolvedValueOnce({ userId: 'admin_1', role: 'admin' });
      const all = vi.fn().mockResolvedValue({
        results: [
          {
            user_id: 'u_1',
            balance_available: 120,
            balance_pending: 15,
            currency: 'USD',
            last_rebuilt_at: 1700000000,
          },
        ],
      });
      mocks.getD1.mockResolvedValueOnce({
        prepare: () => ({ bind: () => ({ all }) }),
      });

      const req = new NextRequest('https://example.com/api/admin/payouts/queue?limit=10');
      const res = await getAdminPayoutQueue(req);
      expect(res.status).toBe(200);
      const body = (await res.json()) as { items: unknown[]; next_cursor: string | null };
      expect(body.items).toHaveLength(1);
      expect(body.next_cursor).toBeNull();
      expect(mocks.getD1).toHaveBeenCalledTimes(1);
    });

    it('returns 500 cleanly when D1 binding is unavailable', async () => {
      mocks.requireAdmin.mockResolvedValueOnce({ userId: 'admin_1', role: 'admin' });
      mocks.getD1.mockResolvedValueOnce(null);

      const req = new NextRequest('https://example.com/api/admin/payouts/queue?limit=10');
      const res = await getAdminPayoutQueue(req);
      expect(res.status).toBe(500);
    });
  });
});
