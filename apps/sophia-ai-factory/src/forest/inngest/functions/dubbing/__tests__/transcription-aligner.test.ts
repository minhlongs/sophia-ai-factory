import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGetAiBinding = vi.fn();
const mockGetR2Bucket = vi.fn();

vi.mock('../binding-helper', () => ({
  getAiBinding: () => mockGetAiBinding(),
  getR2Bucket: () => mockGetR2Bucket(),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

import {
  getLocalizedDialogueFallback,
  transcribeAudioSample,
  mapTranscriptToTarget,
} from '../transcription-aligner';

describe('transcription-aligner', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns fallback dialogue words when AI binding is unavailable', async () => {
    mockGetAiBinding.mockResolvedValue(null);
    const words = await transcribeAudioSample(4, 'vi');
    expect(words.length).toBeGreaterThan(0);
    expect(words[0].confidence).toBe(0.95);
    expect(getLocalizedDialogueFallback('vi').length).toBeGreaterThan(0);
  });

  it('transcribes Uint8Array audio using Whisper word timestamps', async () => {
    mockGetAiBinding.mockResolvedValue({
      run: vi.fn().mockResolvedValue({
        words: [
          { word: 'Hello', start: 0, end: 1, confidence: 0.99 },
          { word: 'world', start: 1, end: 2 },
        ],
      }),
    });

    const words = await transcribeAudioSample(2, 'en', new Uint8Array([1, 2, 3]));
    expect(words).toHaveLength(2);
    expect(words[0]).toMatchObject({ word: 'Hello', confidence: 0.99 });
    expect(words[1]).toMatchObject({ word: 'world', confidence: 0.95 });
  });

  it('transcribes ArrayBuffer audio using Whisper plain text fallback', async () => {
    mockGetAiBinding.mockResolvedValue({
      run: vi.fn().mockResolvedValue({ text: 'Fast affiliate video' }),
    });

    const buf = new Uint8Array([10, 20]).buffer;
    const words = await transcribeAudioSample(3, 'en', buf);
    expect(words.map((w) => w.word)).toEqual(['Fast', 'affiliate', 'video']);
    expect(words[0].confidence).toBe(0.92);
  });

  it('loads audio bytes from R2 string key and falls back cleanly on Whisper error', async () => {
    mockGetAiBinding.mockResolvedValue({
      run: vi.fn().mockRejectedValue(new Error('Whisper timeout')),
    });
    mockGetR2Bucket.mockResolvedValue({
      get: vi.fn().mockResolvedValue({
        arrayBuffer: vi.fn().mockResolvedValue(new Uint8Array([5, 6]).buffer),
      }),
    });

    const words = await transcribeAudioSample(4, 'en', 'tenants/u1/sample.mp3');
    expect(words.length).toBeGreaterThan(0);
    expect(words[0].confidence).toBe(0.95);
  });

  it('maps transcript words proportionally to target timing', () => {
    const source = [
      { word: 'One', start: 0, end: 2, confidence: 0.95 },
      { word: 'Two', start: 2, end: 4, confidence: 0.95 },
    ];
    const mapped = mapTranscriptToTarget(source, 'Mot hai ba bon', 'vi');
    expect(mapped).toHaveLength(4);
    expect(mapped[0]).toEqual({ word: 'Mot', start: 0, end: 1, confidence: 0.98 });
    expect(mapped[3]).toEqual({ word: 'bon', start: 3, end: 4, confidence: 0.98 });
    expect(mapTranscriptToTarget(source, '   ', 'vi')).toEqual(source);
  });
});
