/**
 * Unit tests for buildSceneBuilderProjectFromNichePlan mapper.
 *
 * Verifies lossless handoff of NicheVideoCampaignPlan, DispatchedHandoverContext,
 * and inline-edited SophiaVideoTimeline into a Sophia Flow SceneBuilderProject.
 *
 * @module components/video-studio/flow-scenebuilder/__tests__/niche-plan-to-scenebuilder.test
 */

import { describe, expect, it } from 'vitest';
import { createNicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';
import { nichePlanToVideoTimeline } from '@/tree/video/render/niche-plan-to-timeline';
import { buildSceneBuilderProjectFromNichePlan } from '../niche-plan-to-scenebuilder';

function makeSamplePlan(locale: 'vi' | 'en' = 'vi') {
  const res = createNicheVideoCampaignPlan({
    niche: 'saas_global',
    blueprintId: 'saas_problem_agitation_solution',
    productName: 'Linear Pro',
    productUrl: 'https://linear.app/pricing',
    jurisdiction: 'GLOBAL',
    affiliateCode: 'LINEAR25',
    vanityCoupon: 'LIN30',
    locale,
  });
  if (!res.ok) throw new Error(`Failed to create sample plan: ${res.error.message}`);
  return res.value;
}

describe('buildSceneBuilderProjectFromNichePlan', () => {
  it('maps productName, productDomain, vanityCoupon, topHookBadge, beats, and rebuilt word captions from plan + handover', () => {
    const plan = makeSamplePlan('vi');
    const project = buildSceneBuilderProjectFromNichePlan({
      plan,
      handover: {
        planId: plan.planId,
        workspaceId: 'ws_1',
        approvalId: 'appr_1',
        trackedUrl: 'https://aff.mekongmind.com/api/track/trk_1',
        productName: 'Linear Pro',
        productUrl: 'https://linear.app/features',
        brollMode: 'motion_pro_i2v',
        vanityCoupon: 'LIN30',
      },
      locale: 'vi',
    });

    expect(project.id).toBe(`niche-${plan.planId}`);
    expect(project.locale).toBe('vi');
    expect(project.ingredients.productName).toBe('Linear Pro');
    expect(project.ingredients.productDomain).toBe('linear.app');
    expect(project.couponCode).toBe('LIN30');
    expect(project.beats.length).toBeGreaterThanOrEqual(4);
    expect(project.beats.length).toBeLessThanOrEqual(5);
    expect(project.beats[0]?.phase).toBe('hook');
    expect(project.beats[project.beats.length - 1]?.phase).toBe('cta_toast');
    expect(project.topHookBadge).toBe(project.beats[0]?.stepTitle);
    expect(project.captions.length).toBeGreaterThan(5);
    expect(project.durationMs).toBe(project.beats[project.beats.length - 1]?.endMs);
  });

  it('preserves inline-edited headlines and captions from TimelineBrowserPreview', () => {
    const plan = makeSamplePlan('en');
    const baseTimeline = nichePlanToVideoTimeline(plan, 'ws_1');
    const editedTimeline = {
      ...baseTimeline,
      scenes: baseTimeline.scenes.map((scene, idx) =>
        idx === 0 ? { ...scene, headline: 'Custom Edited Viral Hook' } : scene,
      ),
      captions: baseTimeline.captions.map((cue, idx) =>
        idx === 0 ? { ...cue, text: 'Stop wasting time on slow trackers today.' } : cue,
      ),
    };

    const project = buildSceneBuilderProjectFromNichePlan({
      plan,
      timeline: editedTimeline,
      handover: null,
      locale: 'en',
    });

    expect(project.topHookBadge).toBe('Custom Edited Viral Hook');
    expect(project.beats[0]?.stepTitle).toBe('Custom Edited Viral Hook');
    expect(project.beats[0]?.scriptLine).toBe('Stop wasting time on slow trackers today.');
    expect(project.captions.some((w) => w.word === 'trackers')).toBe(true);
    // Falls back to trackedUrl hostname when handover is null
    expect(project.ingredients.productDomain).toBe('linear.app');
    expect(project.couponCode).toBe('SOPHIA30');
  });
});
