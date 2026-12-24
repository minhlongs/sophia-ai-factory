import { describe, it, expect } from 'vitest';
import {
  GUIDE_BACKEND_STATS,
  GUIDE_PIPELINE_STAGES,
  GUIDE_BACKEND_PILLARS,
} from '../index';

describe('seed/guide catalog & backend pillars', () => {
  it('exposes verified backend stats', () => {
    expect(GUIDE_BACKEND_STATS.apiRoutesCount).toBeGreaterThanOrEqual(350);
    expect(GUIDE_BACKEND_STATS.inngestJobsCount).toBe(132);
    expect(GUIDE_BACKEND_STATS.affiliateNetworksCount).toBe(6);
    expect(GUIDE_BACKEND_STATS.publishingChannelsCount).toBe(11);
    expect(GUIDE_BACKEND_STATS.supportedNichesCount).toBe(51);
  });

  it('defines all 5 visual pipeline stages with bilingual Input/Engine/Output', () => {
    expect(GUIDE_PIPELINE_STAGES).toHaveLength(5);
    GUIDE_PIPELINE_STAGES.forEach((stage, index) => {
      expect(stage.step).toBe(index + 1);
      expect(stage.name.vi.length).toBeGreaterThan(5);
      expect(stage.name.en.length).toBeGreaterThan(5);
      expect(stage.input.vi.length).toBeGreaterThan(10);
      expect(stage.engine.vi.length).toBeGreaterThan(10);
      expect(stage.output.vi.length).toBeGreaterThan(10);
      expect(stage.sampleCommand.length).toBeGreaterThan(5);
      expect(stage.sampleResult.length).toBeGreaterThan(5);
    });
  });

  it('defines all 8 backend pillars with routes, Inngest jobs, and safety guarantees', () => {
    expect(GUIDE_BACKEND_PILLARS).toHaveLength(8);
    GUIDE_BACKEND_PILLARS.forEach((pillar, index) => {
      expect(pillar.number).toBe(index + 1);
      expect(pillar.title.vi.length).toBeGreaterThan(5);
      expect(pillar.title.en.length).toBeGreaterThan(5);
      expect(pillar.capabilities.length).toBeGreaterThanOrEqual(3);
      expect(pillar.representativeRoutes.length).toBeGreaterThanOrEqual(3);
      expect(pillar.representativeJobs.length).toBeGreaterThanOrEqual(2);
      expect(pillar.safetyPillar.vi.length).toBeGreaterThan(10);
      expect(pillar.safetyPillar.en.length).toBeGreaterThan(10);
    });
  });

  it('documents Sophia Flow & Cinema NLE (60fps GPU) capabilities bilingually in stage 3 and pillar 2', () => {
    const stage3 = GUIDE_PIPELINE_STAGES.find((stage) => stage.step === 3);
    const videoPillar = GUIDE_BACKEND_PILLARS.find((pillar) => pillar.id === 'hybrid-video');
    expect(stage3).toBeDefined();
    expect(videoPillar).toBeDefined();

    const combinedVi = [
      stage3?.name.vi,
      stage3?.input.vi,
      stage3?.engine.vi,
      videoPillar?.title.vi,
      videoPillar?.description.vi,
      ...(videoPillar?.capabilities.map((c) => c.vi) ?? []),
    ].join(' ');

    const combinedEn = [
      stage3?.name.en,
      stage3?.input.en,
      stage3?.engine.en,
      videoPillar?.title.en,
      videoPillar?.description.en,
      ...(videoPillar?.capabilities.map((c) => c.en) ?? []),
    ].join(' ');

    for (const copy of [combinedVi, combinedEn]) {
      expect(copy).toContain('Sophia Flow & Cinema NLE');
      expect(copy).toContain('Single-KOL Ingredients');
      expect(copy).toContain('Seedance');
      expect(copy).toContain('Hailuo-02');
      expect(copy).toContain('Vidu');
      expect(copy).toContain('Veo 3.1');
      expect(copy).toContain('Auto SaaS <video> Demo Harvester');
      expect(copy).toContain('WebCodecs');
      expect(copy).toContain('CapCut/JianYing');
      expect(copy).toContain('FCPXML 1.10');
      expect(copy).toContain('5400K');
      expect(copy).toContain('Microlink');
      expect(copy).toContain('wordTimings');
      expect(copy).toContain('-20 dB');
      expect(copy).toContain('/video-studio');
      expect(copy).toContain('AutoCommercialFinisherCard');
      expect(copy).toContain('$0.12–$0.19');
      expect(copy).toContain('$0.32–$0.45');
      expect(copy).toContain('$0.45–$0.68');
      expect(copy).toContain('Kling AI Avatar v2');
      expect(copy).toContain('OmniHuman v2');
      expect(copy).toContain('MiniMax Speech-02 Turbo');
      expect(copy).toContain('PinnedCommentCopyCard');
    }

    const affiliatePillar = GUIDE_BACKEND_PILLARS.find((pillar) => pillar.id === 'affiliate-dual-domain');
    expect(affiliatePillar?.description.en).toContain('ZAi');
    expect(affiliatePillar?.description.vi).toContain('ZAi');
    expect(affiliatePillar?.capabilities[0]?.en).toContain('fpr.js');
    expect(affiliatePillar?.capabilities[0]?.en).toContain('127.0.0.1:4310');
  });
});
