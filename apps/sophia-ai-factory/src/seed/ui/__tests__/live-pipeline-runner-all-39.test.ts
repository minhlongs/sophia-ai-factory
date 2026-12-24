/**
 * Unit Regression Tests for All 39 Engines in Live Pipeline Runner
 *
 * Verifies:
 * - runAll34EnginesSnapshot covers all 39 registered engines with 0 UNKNOWN_ENGINE_ID
 * - 5 deterministic extended engines produce real input-derived outputs
 * - 7 internal/external-telemetry engines return honest 'warning' states
 * - Unknown engine ID fails closed with state: 'blocked' & metricOutput: 'UNKNOWN_ENGINE_ID'
 */

import { describe, expect, it } from 'vitest';
import { SOPHIA_STUDIO_CAPABILITIES } from '@/seed/ui/studio-capability-registry';
import {
  DEFAULT_LIVE_PIPELINE_INPUT,
  evaluateSingleEngineLive,
  runAll34EnginesSnapshot,
  type LivePipelineInput,
} from '@/seed/ui/live-pipeline-runner';

const DETERMINISTIC_EXTENDED_ENGINES = [
  'schema-aligned-repair',
  'autogeo-citation-rules',
  'timeline-isolated-srt',
  'youtube-preflight-validator',
  'kinetic-captions',
] as const;

const HONEST_WARNING_EXTENDED_ENGINES = [
  'capi-webhook-verifier',
  'concierge-funnel-fsm',
  'cookieless-attribution',
  'offer-drift-detector',
  'comment-to-dm-fsm',
  'byok-key-rotation',
  'byok-fallback-router',
] as const;

describe('live-pipeline-runner (all 39 registered engines)', () => {
  it('evaluates all 39 registered engines in SOPHIA_STUDIO_CAPABILITIES with zero UNKNOWN_ENGINE_ID results', () => {
    expect(SOPHIA_STUDIO_CAPABILITIES).toHaveLength(39);

    const results = runAll34EnginesSnapshot(DEFAULT_LIVE_PIPELINE_INPUT);

    expect(results).toHaveLength(39);
    const unknown = results.filter((r) => r.metricOutput === 'UNKNOWN_ENGINE_ID');
    expect(unknown).toEqual([]);

    const registeredIds = new Set(SOPHIA_STUDIO_CAPABILITIES.map((c) => c.id));
    for (const r of results) {
      expect(registeredIds.has(r.engineId)).toBe(true);
      expect(r.metricOutput.trim().length).toBeGreaterThan(0);
      expect(r.detail.en.trim().length).toBeGreaterThan(0);
      expect(r.detail.vi.trim().length).toBeGreaterThan(0);
    }
  });

  it('produces real input-derived outputs for the 5 deterministic extended engines', () => {
    const statRichInput: LivePipelineInput = {
      ...DEFAULT_LIVE_PIPELINE_INPUT,
      script:
        'Cut exchange fees by 40% in 30 seconds. Compare verified maker rebates now. Link in bio. #ad',
    };
    const statLessShortInput: LivePipelineInput = {
      ...DEFAULT_LIVE_PIPELINE_INPUT,
      script: 'Hello world.',
    };

    for (const engineId of DETERMINISTIC_EXTENDED_ENGINES) {
      const res = evaluateSingleEngineLive(engineId, statRichInput);
      expect(res.engineId).toBe(engineId);
      expect(res.metricOutput).not.toBe('UNKNOWN_ENGINE_ID');
      expect(['passed', 'warning']).toContain(res.state);
    }

    // Verify outputs actually respond to input changes (not static hardcoded strings)
    const geoWithStat = evaluateSingleEngineLive('autogeo-citation-rules', statRichInput);
    const geoWithoutStat = evaluateSingleEngineLive('autogeo-citation-rules', statLessShortInput);
    expect(geoWithStat.state).toBe('passed');
    expect(geoWithoutStat.state).toBe('warning');
    expect(geoWithStat.metricOutput).not.toBe(geoWithoutStat.metricOutput);

    const kineticLong = evaluateSingleEngineLive('kinetic-captions', statRichInput);
    const kineticShort = evaluateSingleEngineLive('kinetic-captions', statLessShortInput);
    expect(kineticLong.metricOutput).not.toBe(kineticShort.metricOutput);

    const srtLong = evaluateSingleEngineLive('timeline-isolated-srt', statRichInput);
    const srtShort = evaluateSingleEngineLive('timeline-isolated-srt', statLessShortInput);
    expect(srtLong.metricOutput).not.toBe(srtShort.metricOutput);
  });

  it('returns honest warning states without fabricating metrics for the 7 internal/external-telemetry engines', () => {
    for (const engineId of HONEST_WARNING_EXTENDED_ENGINES) {
      const res = evaluateSingleEngineLive(engineId, DEFAULT_LIVE_PIPELINE_INPUT);
      expect(res.engineId).toBe(engineId);
      expect(res.state).toBe('warning');
      expect(res.metricOutput).not.toBe('UNKNOWN_ENGINE_ID');
      expect(res.metricOutput.trim().length).toBeGreaterThan(0);
    }
  });

  it('fails closed with state blocked and UNKNOWN_ENGINE_ID for unregistered engine IDs', () => {
    const res = evaluateSingleEngineLive('nonexistent-ghost-engine', DEFAULT_LIVE_PIPELINE_INPUT);

    expect(res.engineId).toBe('nonexistent-ghost-engine');
    expect(res.state).toBe('blocked');
    expect(res.metricOutput).toBe('UNKNOWN_ENGINE_ID');
  });
});
