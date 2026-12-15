import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mockGetUser = vi.fn();
const mockResolveTier = vi.fn();
const mockCheckQuota = vi.fn();
const mockRunMission = vi.fn();

vi.mock('@/seed/auth/openclaw-token', () => ({
  getCurrentUserOrOpenclawBearer: (...args: unknown[]) => mockGetUser(...args),
}));
vi.mock('@/seed/db/resolve-user-tier', () => ({
  resolveUserTier: (...args: unknown[]) => mockResolveTier(...args),
}));
vi.mock('@/tree/quota/mission-quota', () => ({
  checkMissionQuota: (...args: unknown[]) => mockCheckQuota(...args),
}));
vi.mock('@/land/missions/auto-video-mission', () => ({
  runAutoVideoMission: (...args: unknown[]) => mockRunMission(...args),
  AutoVideoMissionError: class extends Error {
    code: string;
    missionId?: string;
    constructor(code: string, message: string, missionId?: string) {
      super(message);
      this.code = code;
      this.missionId = missionId;
    }
  },
}));

import { POST } from '../route';

describe('POST /api/missions/auto-video avatarId contract', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ id: 'user-avatar-1' });
    mockResolveTier.mockResolvedValue('BASIC');
    mockCheckQuota.mockResolvedValue({ allowed: true, used: 0, limit: 10, resetAt: '2027-01-01' });
    mockRunMission.mockResolvedValue({ missionId: 'm-1', status: 'render_queued' });
  });

  it('accepts optional avatarId and forwards it to runAutoVideoMission', async () => {
    const req = new NextRequest('http://localhost/api/missions/auto-video', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic: 'Top 3 SaaS affiliate tools',
        primaryLanguage: 'en',
        avatarId: 'look_anna_v3_studio',
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(mockRunMission).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-avatar-1',
        topic: 'Top 3 SaaS affiliate tools',
        avatarId: 'look_anna_v3_studio',
      }),
    );
  });

  it('rejects avatarId longer than 128 characters with HTTP 400', async () => {
    const req = new NextRequest('http://localhost/api/missions/auto-video', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic: 'Valid topic',
        avatarId: 'a'.repeat(129),
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    expect(mockRunMission).not.toHaveBeenCalled();
  });
});
