import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mockRequireCron = vi.hoisted(() => vi.fn());
const mockStartCronCheckIn = vi.hoisted(() => vi.fn());
const mockFinishCronCheckIn = vi.hoisted(() => vi.fn());
const mockFailCronCheckIn = vi.hoisted(() => vi.fn());
const mockQuerySignupStats = vi.hoisted(() => vi.fn());
const mockQueryConversionsByTier = vi.hoisted(() => vi.fn());
const mockQueryPaymentStats = vi.hoisted(() => vi.fn());
const mockQueryTopByokProviders = vi.hoisted(() => vi.fn());
const mockQueryAgentDispatches = vi.hoisted(() => vi.fn());
const mockRenderDigestMarkdown = vi.hoisted(() => vi.fn());
const mockBuildTldr = vi.hoisted(() => vi.fn());
const mockUpsertGithubIssue = vi.hoisted(() => vi.fn());
const mockBuildIssueTitle = vi.hoisted(() => vi.fn());
const mockPostTelegramDigest = vi.hoisted(() => vi.fn());
const mockFetchTopEvents = vi.hoisted(() => vi.fn());
const mockBuildEventSummaryText = vi.hoisted(() => vi.fn());
const mockSummarizeWithAI = vi.hoisted(() => vi.fn());
const mockSendEmail = vi.hoisted(() => vi.fn());
const mockSendTelegram = vi.hoisted(() => vi.fn());
const mockGetD1 = vi.hoisted(() => vi.fn());
const mockRecordCronRun = vi.hoisted(() => vi.fn());
const mockWasRecentlyRun = vi.hoisted(() => vi.fn());

vi.mock('@/tree/signals/auth-helper', () => ({
  requireCron: mockRequireCron,
}));

vi.mock('@/seed/observability/cron-check-in', () => ({
  startCronCheckIn: mockStartCronCheckIn,
  finishCronCheckIn: mockFinishCronCheckIn,
  failCronCheckIn: mockFailCronCheckIn,
}));

vi.mock('@/tree/signals/digest/d1-aggregates', () => ({
  querySignupStats: mockQuerySignupStats,
  queryConversionsByTier: mockQueryConversionsByTier,
  queryPaymentStats: mockQueryPaymentStats,
  queryTopByokProviders: mockQueryTopByokProviders,
  queryAgentDispatches: mockQueryAgentDispatches,
}));

vi.mock('@/tree/signals/digest/markdown-renderer', () => ({
  renderDigestMarkdown: mockRenderDigestMarkdown,
  buildTldr: mockBuildTldr,
}));

vi.mock('@/tree/signals/digest/github-issue-poster', () => ({
  upsertGithubIssue: mockUpsertGithubIssue,
  buildIssueTitle: mockBuildIssueTitle,
}));

vi.mock('@/tree/signals/digest/telegram-poster', () => ({
  postTelegramDigest: mockPostTelegramDigest,
}));

vi.mock('../weekly-digest-ai', () => ({
  fetchTopEvents: mockFetchTopEvents,
  buildEventSummaryText: mockBuildEventSummaryText,
  summarizeWithAI: mockSummarizeWithAI,
}));

vi.mock('../weekly-digest-delivery', () => ({
  sendEmail: mockSendEmail,
  sendTelegram: mockSendTelegram,
  getD1: mockGetD1,
}));

vi.mock('@/land/cron/run-tracker', () => ({
  recordCronRun: mockRecordCronRun,
  wasRecentlyRun: mockWasRecentlyRun,
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { GET } from '../route';

function makeRequest(): NextRequest {
  return new NextRequest('http://localhost/api/cron/weekly-signals-digest');
}

describe('GET /api/cron/weekly-signals-digest', () => {
  const fakeDb = {} as unknown as D1Database;

  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireCron.mockResolvedValue({ ok: true });
    mockStartCronCheckIn.mockReturnValue({ id: 'ci-weekly' });
    mockGetD1.mockResolvedValue(fakeDb);
    mockWasRecentlyRun.mockResolvedValue(false);
    mockRecordCronRun.mockResolvedValue(undefined);
    mockFetchTopEvents.mockResolvedValue([{ event: 'video_created', count: 5 }]);
    mockBuildEventSummaryText.mockReturnValue('raw summary');
    mockSummarizeWithAI.mockResolvedValue('AI summary');
    mockSendEmail.mockResolvedValue(undefined);
    mockSendTelegram.mockResolvedValue(undefined);
    mockBuildIssueTitle.mockReturnValue('Weekly Digest 2026-W50');
    mockQuerySignupStats.mockResolvedValue({ count: 12 });
    mockQueryConversionsByTier.mockResolvedValue([]);
    mockQueryPaymentStats.mockResolvedValue({ success_count: 3, failed_count: 0, total_usd: 150 });
    mockQueryTopByokProviders.mockResolvedValue([]);
    mockQueryAgentDispatches.mockResolvedValue([]);
    mockRenderDigestMarkdown.mockReturnValue('# Digest');
    mockBuildTldr.mockReturnValue('TL;DR');
    mockUpsertGithubIssue.mockResolvedValue({ url: 'https://github.com/org/repo/issues/1', action: 'created' });
    mockPostTelegramDigest.mockResolvedValue({ ok: true });
  });

  it('returns auth error response when requireCron fails', async () => {
    mockRequireCron.mockResolvedValueOnce(Response.json({ error: 'Unauthorized' }, { status: 401 }));
    const res = await GET(makeRequest());
    expect(res.status).toBe(401);
  });

  it('skips when recently run', async () => {
    mockWasRecentlyRun.mockResolvedValueOnce(true);
    const res = await GET(makeRequest());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, skipped: 'recent_run' });
  });

  it('publishes full PostHog + D1 weekly digest on happy path', async () => {
    const res = await GET(makeRequest());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      eventCount: 1,
      issue_url: 'https://github.com/org/repo/issues/1',
      telegram_ok: true,
      sources: ['posthog', 'd1'],
    });
    expect(mockRecordCronRun).toHaveBeenCalledWith(fakeDb, 'weekly-signals-digest', 'success');
    expect(mockFinishCronCheckIn).toHaveBeenCalled();
  });

  it('handles D1 aggregate failures, GitHub rejection, and Telegram throw gracefully', async () => {
    mockSummarizeWithAI.mockResolvedValueOnce('raw summary');
    mockQuerySignupStats.mockRejectedValueOnce(new Error('q1'));
    mockQueryConversionsByTier.mockRejectedValueOnce(new Error('q2'));
    mockQueryPaymentStats.mockRejectedValueOnce(new Error('q3'));
    mockQueryTopByokProviders.mockRejectedValueOnce(new Error('q4'));
    mockQueryAgentDispatches.mockRejectedValueOnce(new Error('q5'));
    mockUpsertGithubIssue.mockRejectedValueOnce(new Error('gh down'));
    mockPostTelegramDigest.mockRejectedValueOnce(new Error('tg down'));

    const res = await GET(makeRequest());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      eventCount: 1,
      issue_url: null,
      telegram_ok: false,
      sources: ['posthog', 'd1'],
    });
  });

  it('skips D1 digest when D1 binding is unavailable', async () => {
    mockGetD1.mockResolvedValueOnce(null);
    const res = await GET(makeRequest());
    expect(res.status).toBe(200);
    const body = (await res.json()) as { issue_url: string | null; telegram_ok: boolean };
    expect(body.issue_url).toBeNull();
    expect(body.telegram_ok).toBe(false);
    expect(mockRecordCronRun).not.toHaveBeenCalled();
  });

  it('returns 500 and records failure when PostHog fetch throws', async () => {
    mockFetchTopEvents.mockRejectedValueOnce(new Error('PostHog timeout'));
    const res = await GET(makeRequest());
    expect(res.status).toBe(500);
    const body = (await res.json()) as { ok: boolean; error: string };
    expect(body.ok).toBe(false);
    expect(body.error).toBe('internal_error');
    expect(mockRecordCronRun).toHaveBeenCalledWith(
      fakeDb,
      'weekly-signals-digest',
      'failure',
      'internal_error',
    );
    expect(mockFailCronCheckIn).toHaveBeenCalled();
  });
});
