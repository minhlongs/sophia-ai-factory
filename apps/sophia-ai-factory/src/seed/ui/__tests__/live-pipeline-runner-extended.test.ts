import { describe, it, expect, vi, afterEach } from 'vitest';
import * as sapMod from '@/seed/security/schema-aligned-repair';
import * as srtMod from '@/seed/video/timeline-isolated-srt';
import * as ytMod from '@/seed/video/youtube-preflight-validator';
import { evaluateExtendedEngineLive } from '../live-pipeline-runner-extended';
import type { LivePipelineInput } from '../live-pipeline-runner';

const baseInput: LivePipelineInput = {
  script: 'Save 40% time in 30 seconds with Sophia AI Factory. Start your affiliate campaign today!',
  platform: 'youtube_shorts',
  jurisdiction: 'US',
  country: 'US',
  grossUsd: 1000,
  postsToday: 1,
};

const elapsed = () => 5;

describe('live-pipeline-runner-extended', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('evaluates all 5 dynamic seed engines on valid script input', () => {
    const sap = evaluateExtendedEngineLive('schema-aligned-repair', baseInput, elapsed);
    expect(sap?.state).toBe('passed');

    const geoWithStat = evaluateExtendedEngineLive('autogeo-citation-rules', baseInput, elapsed);
    expect(geoWithStat?.state).toBe('passed');

    const geoNoStat = evaluateExtendedEngineLive(
      'autogeo-citation-rules',
      { ...baseInput, country: 'VN', script: 'Kich ban khong co so lieu' },
      elapsed,
    );
    expect(geoNoStat?.state).toBe('warning');

    const srt = evaluateExtendedEngineLive('timeline-isolated-srt', baseInput, elapsed);
    expect(srt?.state).toBe('passed');

    const srtEmpty = evaluateExtendedEngineLive(
      'timeline-isolated-srt',
      { ...baseInput, script: '   ' },
      elapsed,
    );
    expect(srtEmpty?.state).toBe('passed');

    const yt = evaluateExtendedEngineLive('youtube-preflight-validator', baseInput, elapsed);
    expect(yt?.state).toBe('passed');

    const ytBlocked = evaluateExtendedEngineLive(
      'youtube-preflight-validator',
      { ...baseInput, script: '' },
      elapsed,
    );
    expect(ytBlocked?.state).toBe('blocked');

    const kinetic = evaluateExtendedEngineLive('kinetic-captions', baseInput, elapsed);
    expect(kinetic?.state).toBe('passed');

    const kineticEmpty = evaluateExtendedEngineLive(
      'kinetic-captions',
      { ...baseInput, script: '' },
      elapsed,
    );
    expect(kineticEmpty?.state).toBe('warning');
  });

  it('covers blocked and warning branches for SAP, SRT, and YouTube preflight', () => {
    vi.spyOn(sapMod, 'parseLlmJsonWithRepair').mockReturnValueOnce({
      ok: true,
      repaired: false,
      parsed: {},
    });
    expect(evaluateExtendedEngineLive('schema-aligned-repair', baseInput, elapsed)?.metricOutput).toBe(
      'Valid JSON',
    );

    vi.spyOn(sapMod, 'parseLlmJsonWithRepair').mockReturnValueOnce({
      ok: false,
      repaired: false,
      parsed: null,
      error: 'malformed',
    });
    expect(evaluateExtendedEngineLive('schema-aligned-repair', baseInput, elapsed)?.state).toBe(
      'blocked',
    );

    vi.spyOn(srtMod, 'reassembleLocalizedSubtitle').mockReturnValueOnce('corrupted');
    expect(evaluateExtendedEngineLive('timeline-isolated-srt', baseInput, elapsed)?.state).toBe(
      'blocked',
    );

    vi.spyOn(ytMod, 'validateYouTubeMetadataPreflight').mockReturnValueOnce({
      valid: true,
      titleChars: 20,
      descriptionUtf8Bytes: 50,
      chapterCount: 0,
      errors: [],
      warnings: ['too many hashtags'],
    });
    expect(evaluateExtendedEngineLive('youtube-preflight-validator', baseInput, elapsed)?.state).toBe(
      'warning',
    );
  });

  it('returns truthful warning states for all 7 static warning engines', () => {
    const staticIds = [
      'capi-webhook-verifier',
      'concierge-funnel-fsm',
      'cookieless-attribution',
      'offer-drift-detector',
      'comment-to-dm-fsm',
      'byok-key-rotation',
      'byok-fallback-router',
    ];
    for (const id of staticIds) {
      const res = evaluateExtendedEngineLive(id, baseInput, elapsed);
      expect(res?.state).toBe('warning');
      expect(res?.engineId).toBe(id);
      expect(res?.durationMs).toBe(5);
    }
  });

  it('returns null for unknown engine IDs', () => {
    expect(evaluateExtendedEngineLive('non-existent-engine', baseInput, elapsed)).toBeNull();
  });
});
