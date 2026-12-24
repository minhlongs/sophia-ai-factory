import { describe, it, expect, vi, beforeEach } from 'vitest';

const {
  mockDetectScenes,
  mockScoreHighlights,
  mockMergeClipBoundaries,
  mockInsertRepurposeClips,
  mockUpdateRepurposeJobStatus,
  mockResolveUserApiKey,
  mockGetD1,
  mockShouldAllowRequest,
  mockRecordSuccess,
  mockRecordFailure,
} = vi.hoisted(() => ({
  mockDetectScenes: vi.fn(),
  mockScoreHighlights: vi.fn(),
  mockMergeClipBoundaries: vi.fn(),
  mockInsertRepurposeClips: vi.fn(),
  mockUpdateRepurposeJobStatus: vi.fn(),
  mockResolveUserApiKey: vi.fn(),
  mockGetD1: vi.fn(),
  mockShouldAllowRequest: vi.fn(() => true),
  mockRecordSuccess: vi.fn(),
  mockRecordFailure: vi.fn(),
}));

vi.mock('@/seed/inngest/client', () => ({
  inngest: {
    createFunction: (_cfg: unknown, _evt: unknown, handler: (...args: unknown[]) => unknown) =>
      handler,
  },
}));

vi.mock('@/land/video/templates/scene-detector', () => ({ detectScenes: mockDetectScenes }));
vi.mock('@/land/video/generation/highlight-scorer', () => ({
  scoreHighlights: mockScoreHighlights,
}));
vi.mock('@/land/video/assembly/clip-boundary-merger', () => ({
  mergeClipBoundaries: mockMergeClipBoundaries,
}));
vi.mock('@/seed/db/repositories/repurpose-jobs-repo', () => ({
  insertRepurposeClips: mockInsertRepurposeClips,
  updateRepurposeJobStatus: mockUpdateRepurposeJobStatus,
}));
vi.mock('@/tree/byok/resolve-user-api-key', () => ({
  resolveUserApiKey: mockResolveUserApiKey,
}));
vi.mock('@/seed/db/client', () => ({
  getD1: mockGetD1,
}));
vi.mock('@/seed/security/circuit-breaker', () => ({
  shouldAllowRequest: mockShouldAllowRequest,
  recordSuccess: mockRecordSuccess,
  recordFailure: mockRecordFailure,
}));
vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import {
  polishTranscriptSegmentsForSmoothClips,
  repurposeAnalyze,
} from '../repurpose-analyze';

const handler = repurposeAnalyze as unknown as (ctx: {
  event: { data: Record<string, unknown> };
  step: { run: ReturnType<typeof vi.fn> };
}) => Promise<Record<string, unknown>>;

function buildStep() {
  return {
    run: vi.fn(async (_name: string, fn: () => Promise<unknown>) => fn()),
  };
}

describe('polishTranscriptSegmentsForSmoothClips & ClipAnything repurposeAnalyze', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDetectScenes.mockResolvedValue([{ timestamp_ms: 1_000 }]);
  });

  it('drops standalone English & Vietnamese hesitation fillers and trims dead-air tail overhang', () => {
    const raw = [
      { text: 'uh', start: 0, end: 500 },
      { text: 'um...', start: 600, end: 1_100 },
      { text: 'ờ', start: 1_200, end: 1_600 },
      { text: 'ừm, à', start: 1_700, end: 2_200 },
      { text: '   ', start: 2_300, end: 2_500 },
      { text: 'Normal timed speech stays intact.', start: 2_600, end: 5_200 },
      // 4 words -> maxSpokenWindowMs = 4 * 900 + 1200 = 4800ms; duration = 12000ms -> overhang 7200ms
      { text: 'Demo bảng giá VOICE22.', start: 6_000, end: 18_000 },
    ];

    const polished = polishTranscriptSegmentsForSmoothClips(raw);
    expect(polished).toHaveLength(2);
    expect(polished[0]).toEqual({
      text: 'Normal timed speech stays intact.',
      start: 2_600,
      end: 5_200,
    });
    expect(polished[1].text).toBe('Demo bảng giá VOICE22.');
    expect(polished[1].start).toBe(6_350);
    expect(polished[1].end).toBe(11_150);
    expect(polished[1].end - polished[1].start).toBe(4_800);
  });

  it('returns unmodified shallow copies when stripDeadAir is false', () => {
    const raw = [
      { text: 'uh', start: 0, end: 500 },
      { text: 'Short phrase.', start: 1_000, end: 15_000 },
    ];
    const untouched = polishTranscriptSegmentsForSmoothClips(raw, false);
    expect(untouched).toEqual(raw);
    expect(untouched[0]).not.toBe(raw[0]);
  });

  it('forwards clipPrompt & targetDurationRangeSec, polishes transcript when stripDeadAir=true, and persists virality_score_99 + prompt_match_score in clipManifest', async () => {
    mockScoreHighlights.mockResolvedValue([
      {
        start_ms: 2_000,
        end_ms: 22_000,
        score: 0.94,
        virality_score_99: 93,
        prompt_match_score: 0.98,
        hook_score: 0.95,
        pacing_score: 0.9,
        retention_score: 0.92,
        cta_score: 0.9,
        title: 'Demo bảng giá VOICE22',
        reasoning: 'Exact pricing & coupon proof',
      },
    ]);
    mockMergeClipBoundaries.mockResolvedValue([
      {
        start_ms: 2_100,
        end_ms: 21_900,
        score: 0.94,
        hook_score: 0.95,
        pacing_score: 0.9,
        retention_score: 0.92,
        cta_score: 0.9,
        title: 'Demo bảng giá VOICE22',
        reasoning: 'Exact pricing & coupon proof',
      },
    ]);

    const step = buildStep();
    const res = await handler({
      event: {
        data: {
          jobId: 'job-clipanything-1',
          userId: 'user-clipanything-1',
          videoUrl: 'https://cdn.example.com/pricing-demo.mp4',
          transcript: [
            { text: 'ừm', start_ms: 0, end_ms: 600 },
            { text: 'Demo bảng giá gói Pro với mã VOICE22.', start_ms: 2_000, end_ms: 22_000 },
          ],
          clipPrompt: 'bảng giá VOICE22',
          targetDurationRangeSec: { min: 15, max: 30 },
          stripDeadAir: true,
        },
      },
      step,
    });

    expect(res).toEqual({ jobId: 'job-clipanything-1', clipCount: 1 });
    expect(mockScoreHighlights).toHaveBeenCalledWith(
      'user-clipanything-1',
      expect.arrayContaining([
        expect.objectContaining({
          text: 'Demo bảng giá gói Pro với mã VOICE22.',
        }),
      ]),
      {
        clipPrompt: 'bảng giá VOICE22',
        targetMinMs: 15_000,
        targetMaxMs: 30_000,
      },
    );
    // Filler 'ừm' must have been stripped before scoring
    const scoredTranscript = mockScoreHighlights.mock.calls[0][1] as Array<{
      text: string;
      start: number;
      end: number;
    }>;
    expect(scoredTranscript).toHaveLength(1);
    expect(scoredTranscript[0].end - scoredTranscript[0].start).toBeLessThan(20_000);

    // insertRepurposeClips preserves c.score contract (0.94)
    expect(mockInsertRepurposeClips).toHaveBeenCalledWith('job-clipanything-1', [
      {
        clipIndex: 0,
        startMs: 2_100,
        endMs: 21_900,
        score: 0.94,
        title: 'Demo bảng giá VOICE22',
      },
    ]);

    // clipManifest JSON includes virality_score_99 & prompt_match_score
    expect(mockUpdateRepurposeJobStatus).toHaveBeenCalledWith(
      'job-clipanything-1',
      'clips_ready',
      expect.objectContaining({ totalClips: 1 }),
    );
    const updatePayload = mockUpdateRepurposeJobStatus.mock.calls[0][2] as {
      clipManifest: string;
    };
    const manifest = JSON.parse(updatePayload.clipManifest) as Array<Record<string, unknown>>;
    expect(manifest[0].virality_score_99).toBe(93);
    expect(manifest[0].prompt_match_score).toBe(0.98);
  });

  it('handles edge cases in polishTranscriptSegmentsForSmoothClips (punctuation-only, NFD Vietnamese filler, NaN/zero duration, start=0, moderate overhang, empty input)', () => {
    expect(polishTranscriptSegmentsForSmoothClips([], true)).toEqual([]);

    const nfdFiller = 'ờ'.normalize('NFD');
    const raw = [
      { text: '...', start: 0, end: 500 },
      { text: nfdFiller, start: 600, end: 900 },
      { text: 'Zero duration', start: 1_000, end: 1_000 },
      { text: 'NaN bounds', start: Number.NaN, end: 5_000 },
      // start === 0 with large overhang -> no leading trim, only trailing trim
      { text: 'Two words', start: 0, end: 10_000 },
      // overhang < 2000ms -> no leading trim (2 words => max 3000ms, duration 4000ms => overhang 1000ms)
      { text: 'Two words', start: 12_000, end: 16_000 },
      // overhang between 2000 and 3499ms -> non-capped 10% leading trim (2 words => max 3000ms, duration 5500ms => overhang 2500ms => leadingTrim = 250ms)
      { text: 'Two words', start: 20_000, end: 25_500 },
    ];

    const polished = polishTranscriptSegmentsForSmoothClips(raw, true);
    expect(polished).toEqual([
      { text: 'Two words', start: 0, end: 3_000 },
      { text: 'Two words', start: 12_000, end: 15_000 },
      { text: 'Two words', start: 20_250, end: 23_250 },
    ]);
  });

  it('forwards partial scoreOptions and computes fallback virality_score_99 when merged clip title differs from highlight', async () => {
    mockScoreHighlights.mockResolvedValue([
      {
        start_ms: 0,
        end_ms: 20_000,
        score: 0.88,
        title: 'Original Highlight Title',
        reasoning: 'Hook',
      },
    ]);
    mockMergeClipBoundaries.mockResolvedValue([
      {
        start_ms: 1_000,
        end_ms: 20_000,
        score: 0.88,
        title: 'Renamed Merged Clip',
        reasoning: 'Merged',
      },
    ]);

    const step = buildStep();
    await handler({
      event: {
        data: {
          jobId: 'job-partial-opts',
          userId: 'user-partial',
          videoUrl: 'https://cdn.example.com/demo.mp4',
          transcript: [{ text: 'Demo segment.', start_ms: 0, end_ms: 20_000 }],
          clipPrompt: 'pricing',
          targetDurationRangeSec: { min: Number.NaN, max: -1 },
        },
      },
      step,
    });

    expect(mockScoreHighlights).toHaveBeenCalledWith(
      'user-partial',
      [{ text: 'Demo segment.', start: 0, end: 20_000 }],
      { clipPrompt: 'pricing' },
    );

    const updatePayload = mockUpdateRepurposeJobStatus.mock.calls[0][2] as {
      clipManifest: string;
    };
    const manifest = JSON.parse(updatePayload.clipManifest) as Array<Record<string, unknown>>;
    expect(manifest[0].virality_score_99).toBe(87); // round(0.88 * 99) = 87
    expect(manifest[0].prompt_match_score).toBeUndefined();
  });
});
