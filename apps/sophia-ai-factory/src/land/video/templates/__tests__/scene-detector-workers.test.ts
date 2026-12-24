import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const {
  mockShouldAllowRequest,
  mockRecordSuccess,
  mockRecordFailure,
} = vi.hoisted(() => ({
  mockShouldAllowRequest: vi.fn(() => true),
  mockRecordSuccess: vi.fn(),
  mockRecordFailure: vi.fn(),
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
  detectScenes,
  detectScenesFromTranscript,
  buildSceneDetectConfig,
  parseSceneDetectOutput,
  type TranscriptSceneSegment,
} from '../scene-detector';

const TRANSCRIPT_SEGMENTS: TranscriptSceneSegment[] = [
  { start: 0, end: 2_000, text: 'Stop losing ad spend on weak hooks.' },
  // 400ms silence gap (>= 280ms) -> pause cut around 2200ms
  { start: 2_400, end: 4_000, text: 'Look at this screen right now.' },
  // 100ms gap, only 1900ms since last boundary -> no cut
  { start: 4_100, end: 5_500, text: 'Click generate and watch the magic.' },
  // 100ms gap, >= 2500ms since last boundary (5600 - 2200 = 3400ms) + sentence end -> cut at 5600ms
  { start: 5_600, end: 9_000, text: 'Grab your affiliate link below!' },
];

describe('scene-detector (Workers-native + SSRF-hardened)', () => {
  const originalFetch = global.fetch;
  const originalMoviepyUrl = process.env.MOVIEPY_SERVICE_URL;

  beforeEach(() => {
    vi.clearAllMocks();
    mockShouldAllowRequest.mockReturnValue(true);
    delete process.env.MOVIEPY_SERVICE_URL;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    if (originalMoviepyUrl === undefined) {
      delete process.env.MOVIEPY_SERVICE_URL;
    } else {
      process.env.MOVIEPY_SERVICE_URL = originalMoviepyUrl;
    }
  });

  it('detectScenesFromTranscript detects pause gaps >= 280ms and sentence boundaries >= 2500ms apart', () => {
    const boundaries = detectScenesFromTranscript(TRANSCRIPT_SEGMENTS);

    expect(boundaries[0]).toEqual({ timestamp_ms: 0 });
    expect(boundaries.map((b) => b.timestamp_ms)).toEqual([0, 2_200, 5_600]);
  });

  it('detectScenesFromTranscript returns [{ timestamp_ms: 0 }] for empty or single-segment input', () => {
    expect(detectScenesFromTranscript([])).toEqual([{ timestamp_ms: 0 }]);
    expect(
      detectScenesFromTranscript([{ start: 0, end: 1_500, text: 'Single line.' }]),
    ).toEqual([{ timestamp_ms: 0 }]);
  });

  it('falls back to transcript pause scenes when MOVIEPY_SERVICE_URL is unset', async () => {
    const scenes = await detectScenes('https://cdn.example.com/demo.mp4', TRANSCRIPT_SEGMENTS);
    expect(scenes.map((s) => s.timestamp_ms)).toEqual([0, 2_200, 5_600]);

    const empty = await detectScenes('https://cdn.example.com/demo.mp4');
    expect(empty).toEqual([]);
  });

  it('blocks SSRF / non-HTTPS MOVIEPY_SERVICE_URL or videoUrl and falls back without calling fetch', async () => {
    const fetchMock = vi.fn();
    global.fetch = fetchMock;

    process.env.MOVIEPY_SERVICE_URL = 'http://169.254.169.254/latest/meta-data';
    const scenes1 = await detectScenes('https://cdn.example.com/demo.mp4', TRANSCRIPT_SEGMENTS);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(scenes1.map((s) => s.timestamp_ms)).toEqual([0, 2_200, 5_600]);

    process.env.MOVIEPY_SERVICE_URL = 'https://moviepy.example.com';
    const scenes2 = await detectScenes('https://127.0.0.1/private.mp4', TRANSCRIPT_SEGMENTS);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(scenes2.map((s) => s.timestamp_ms)).toEqual([0, 2_200, 5_600]);
  });

  it('uses moviepy-scene-detect circuit breaker and fetchRejectRedirects for valid HTTPS service', async () => {
    process.env.MOVIEPY_SERVICE_URL = 'https://moviepy.example.com/';
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => ({ timestamps: '4500\n12000\n' }),
    } as unknown as Response);
    global.fetch = fetchMock;

    const scenes = await detectScenes('https://cdn.example.com/demo.mp4', TRANSCRIPT_SEGMENTS);

    expect(mockShouldAllowRequest).toHaveBeenCalledWith('moviepy-scene-detect');
    expect(mockRecordSuccess).toHaveBeenCalledWith('moviepy-scene-detect');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://moviepy.example.com/scene-detect',
      expect.objectContaining({
        method: 'POST',
        redirect: 'manual',
      }),
    );
    expect(scenes).toEqual([
      { timestamp_ms: 0 },
      { timestamp_ms: 4_500 },
      { timestamp_ms: 12_000 },
    ]);
  });

  it('records failure on moviepy-scene-detect and falls back to transcript on HTTP 500', async () => {
    process.env.MOVIEPY_SERVICE_URL = 'https://moviepy.example.com';
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      headers: new Headers(),
    } as unknown as Response);

    const scenes = await detectScenes('https://cdn.example.com/demo.mp4', TRANSCRIPT_SEGMENTS);

    expect(mockRecordFailure).toHaveBeenCalledWith('moviepy-scene-detect', expect.any(String));
    expect(scenes.map((s) => s.timestamp_ms)).toEqual([0, 2_200, 5_600]);
  });

  it('buildSceneDetectConfig and parseSceneDetectOutput remain intact', () => {
    const cfg = buildSceneDetectConfig('https://cdn.example.com/v.mp4', 35);
    expect(cfg.filterGraph).toBe("select='gt(scene,0.35)',showinfo");
    expect(parseSceneDetectOutput('9000\n3000\ninvalid\n')).toEqual([
      { timestamp_ms: 0 },
      { timestamp_ms: 3_000 },
      { timestamp_ms: 9_000 },
    ]);
  });
});
