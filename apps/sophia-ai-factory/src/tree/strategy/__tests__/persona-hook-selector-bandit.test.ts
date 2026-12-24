/**
 * Two-Stage SaaS Free-Trial Bandit Tests for `selectNextPersonaHookDirective`.
 *
 * Verifies:
 * - Stage 2 (Proven Revenue Pool, 80/20): weighted slot sampling across multiple
 *   `chinhBinhHooks` (eliminating `[0]` winner-take-all fatigue) + `winningZoomTemplate`.
 * - Stage 1 (14-Day SaaS Free-Trial Early-Signal Pool, 60/40): promotes pre-revenue
 *   hooks with strong click intent (`clicks >= 8` or `conversions >= 1`), keeps low-click
 *   hooks in exploration, and refuses proven post-revenue net losers.
 */

import { describe, it, expect } from 'vitest';
import type { PersonaHookVaultEntry } from '@/seed/types/persona-profile';
import {
  DEAD_HOOK_CLICK_THRESHOLD,
  isDeadZeroConversionHook,
  selectNextPersonaHookDirective,
} from '../persona-hook-selector';

function makeHook(
  overrides: Partial<PersonaHookVaultEntry> & { id: string },
): PersonaHookVaultEntry {
  return {
    tenantId: 'tenant_saas',
    personaId: 'persona_alex',
    campaignId: null,
    hookPattern: 'Default hook pattern',
    zoomTemplate: 'cursor_spring_1.6x',
    angleType: 'contrarian',
    clicks: 0,
    conversions: 0,
    revenueCents: 0,
    costCents: 0,
    status: 'active',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('selectNextPersonaHookDirective — Two-Stage SaaS Bandit', () => {
  it('Stage 2: samples across multiple chinhBinhHooks proportionally to slotCount and returns winningZoomTemplate', () => {
    // Net +30_000 (75% of CHINH_BINH) vs Net +10_000 (25% of CHINH_BINH) + 1 contrarian hook
    const hooks: PersonaHookVaultEntry[] = [
      makeHook({
        id: 'hook_win_1',
        angleType: 'winning',
        hookPattern: 'Stop paying $99/mo for legacy CRMs',
        zoomTemplate: 'cursor_spring_1.8x',
        revenueCents: 35_000,
        costCents: 5_000,
        clicks: 120,
        conversions: 6,
      }),
      makeHook({
        id: 'hook_win_2',
        angleType: 'winning',
        hookPattern: 'Why top founders automate onboarding in 60 seconds',
        zoomTemplate: 'punch_in_1.4x',
        revenueCents: 15_000,
        costCents: 5_000,
        clicks: 60,
        conversions: 2,
      }),
      makeHook({
        id: 'hook_contra_1',
        angleType: 'contrarian',
        hookPattern: 'Unpopular opinion: spreadsheets beat bloated SaaS',
        zoomTemplate: 'static_wide_1.0x',
        revenueCents: 0,
        costCents: 1_000,
        clicks: 10,
      }),
    ];

    let win1Count = 0;
    let win2Count = 0;
    let exploreCount = 0;

    for (let roll = 0; roll < 100; roll++) {
      const directive = selectNextPersonaHookDirective('persona_alex', hooks, roll);
      if (roll < 80) {
        expect(directive.mode).toBe('winning');
        expect(directive.selectionStage).toBe('proven_revenue_80_20');
        if (directive.winningHook === 'Stop paying $99/mo for legacy CRMs') {
          expect(directive.winningZoomTemplate).toBe('cursor_spring_1.8x');
          win1Count++;
        } else if (
          directive.winningHook === 'Why top founders automate onboarding in 60 seconds'
        ) {
          expect(directive.winningZoomTemplate).toBe('punch_in_1.4x');
          win2Count++;
        } else {
          throw new Error(`Unexpected winningHook: ${directive.winningHook}`);
        }
      } else {
        expect(directive.mode).toBe('contrarian');
        expect(directive.selectionStage).toBe('exploration');
        expect(directive.winningHook).toBeUndefined();
        expect(directive.winningZoomTemplate).toBeUndefined();
        exploreCount++;
      }
    }

    // 75% of 80 exploit rolls = 60, 25% of 80 exploit rolls = 20, 20% explore = 20
    expect(win1Count).toBe(60);
    expect(win2Count).toBe(20);
    expect(exploreCount).toBe(20);
  });

  it('Stage 1: exploits pre-revenue Free-Trial hooks with clicks >= 8 on 60/40 split weighted by earlySignalScore', () => {
    const weightedHooks: PersonaHookVaultEntry[] = [
      makeHook({
        id: 'hook_trial_leader',
        hookPattern: 'How we cut churn 40% during a 14-day SaaS trial',
        zoomTemplate: 'cursor_zoom_1.7x',
        clicks: 15,
        conversions: 1, // earlySignalScore = 15 + 1*15 = 30 (75% of 40)
        revenueCents: 0,
        costCents: 500,
      }),
      makeHook({
        id: 'hook_trial_runner_up',
        hookPattern: 'Delete 5 SaaS tools with one AI workflow',
        zoomTemplate: 'whip_pan_1.5x',
        clicks: 10, // earlySignalScore = 10 (25% of 40)
        revenueCents: 0,
        costCents: 500,
      }),
      makeHook({
        id: 'hook_low_clicks',
        hookPattern: 'Too early to tell hook',
        clicks: 4, // below threshold of 8
        revenueCents: 0,
        costCents: 200,
      }),
    ];

    let leaderCount = 0;
    let runnerUpCount = 0;
    let exploreCount = 0;

    for (let roll = 0; roll < 100; roll++) {
      const directive = selectNextPersonaHookDirective('persona_alex', weightedHooks, roll);
      if (roll < 60) {
        expect(directive.mode).toBe('winning');
        expect(directive.selectionStage).toBe('early_click_signal_60_40');
        if (directive.winningHook === weightedHooks[0]!.hookPattern) {
          expect(directive.winningZoomTemplate).toBe('cursor_zoom_1.7x');
          leaderCount++;
        } else if (directive.winningHook === weightedHooks[1]!.hookPattern) {
          expect(directive.winningZoomTemplate).toBe('whip_pan_1.5x');
          runnerUpCount++;
        } else {
          throw new Error(`Low-click hook should not be exploited: ${directive.winningHook}`);
        }
      } else {
        expect(directive.mode).toBe('contrarian');
        expect(directive.selectionStage).toBe('exploration');
        exploreCount++;
      }
    }

    expect(leaderCount).toBe(45);
    expect(runnerUpCount).toBe(15);
    expect(exploreCount).toBe(40);
  });

  it('Stage 1: keeps clicks < 8 (and conversions === 0) in 100% exploration', () => {
    const hooks: PersonaHookVaultEntry[] = [
      makeHook({
        id: 'hook_cold_1',
        hookPattern: 'Brand new hook with 7 clicks',
        clicks: 7,
        conversions: 0,
        revenueCents: 0,
        costCents: 300,
      }),
    ];

    for (const roll of [0, 10, 59, 60, 99]) {
      const directive = selectNextPersonaHookDirective('persona_alex', hooks, roll);
      expect(directive.mode).toBe('contrarian');
      expect(directive.selectionStage).toBe('exploration');
      expect(directive.winningHook).toBeUndefined();
    }
  });

  it('Stage 1: refuses to promote proven post-revenue net losers even with high clicks', () => {
    const hooks: PersonaHookVaultEntry[] = [
      makeHook({
        id: 'hook_post_rev_loser',
        hookPattern: 'Clickbait hook that burns ad spend',
        clicks: 45,
        conversions: 1,
        revenueCents: 500,
        costCents: 2_000, // proven post-revenue net loser
      }),
      makeHook({
        id: 'hook_other_persona',
        personaId: 'persona_other',
        hookPattern: 'Another persona breakout hook',
        clicks: 50,
        revenueCents: 0,
        costCents: 100,
      }),
    ];

    for (const roll of [0, 25, 59]) {
      const directive = selectNextPersonaHookDirective('persona_alex', hooks, roll);
      expect(directive.mode).toBe('contrarian');
      expect(directive.selectionStage).toBe('exploration');
      expect(directive.winningHook).toBeUndefined();
    }
  });

  it('Stage 1: promotes a pre-revenue hook with conversions >= 1 even when clicks < 8', () => {
    const hooks: PersonaHookVaultEntry[] = [
      makeHook({
        id: 'hook_trial_signup',
        hookPattern: 'Direct trial signup hook',
        zoomTemplate: 'cursor_spring_1.6x',
        clicks: 3,
        conversions: 1,
        revenueCents: 0,
        costCents: 200,
      }),
    ];

    const exploit = selectNextPersonaHookDirective('persona_alex', hooks, 15);
    expect(exploit.mode).toBe('winning');
    expect(exploit.selectionStage).toBe('early_click_signal_60_40');
    expect(exploit.winningHook).toBe('Direct trial signup hook');
    expect(exploit.winningZoomTemplate).toBe('cursor_spring_1.6x');

    const explore = selectNextPersonaHookDirective('persona_alex', hooks, 60);
    expect(explore.mode).toBe('contrarian');
    expect(explore.selectionStage).toBe('exploration');
  });

  it('Stage 1: demotes dead high-click zero-conversion hooks (clicks >= 30, 0 conversions) and forces exploration', () => {
    expect(DEAD_HOOK_CLICK_THRESHOLD).toBe(30);

    expect(
      isDeadZeroConversionHook({ clicks: 29, conversions: 0, revenueCents: 0 }),
    ).toBe(false);
    expect(
      isDeadZeroConversionHook({ clicks: 30, conversions: 0, revenueCents: 0 }),
    ).toBe(true);
    expect(
      isDeadZeroConversionHook({ clicks: 45, conversions: 1, revenueCents: 0 }),
    ).toBe(false);
    expect(
      isDeadZeroConversionHook({ clicks: 45, conversions: 0, revenueCents: 500 }),
    ).toBe(false);

    const deadAndColdHooks: PersonaHookVaultEntry[] = [
      makeHook({
        id: 'hook_clickbait_dead',
        hookPattern: 'Clickbait hook with 35 clicks and zero sales',
        clicks: 35,
        conversions: 0,
        revenueCents: 0,
      }),
      makeHook({
        id: 'hook_still_cold',
        hookPattern: 'Fresh hook with only 5 clicks',
        clicks: 5,
        conversions: 0,
        revenueCents: 0,
      }),
    ];

    for (const roll of [0, 15, 30, 59, 80]) {
      const directive = selectNextPersonaHookDirective('persona_alex', deadAndColdHooks, roll);
      expect(directive.mode).toBe('contrarian');
      expect(directive.selectionStage).toBe('exploration');
      expect(directive.winningHook).toBeUndefined();
      expect(directive.existingPatterns).toEqual([
        'Clickbait hook with 35 clicks and zero sales',
        'Fresh hook with only 5 clicks',
      ]);
    }

    // When a healthy early-signal hook coexists with a dead hook, only the healthy hook is promoted.
    const mixedHooks: PersonaHookVaultEntry[] = [
      deadAndColdHooks[0]!,
      makeHook({
        id: 'hook_healthy_early',
        hookPattern: 'Healthy hook with 12 clicks still in 14-day trial window',
        zoomTemplate: 'cursor_spring_1.6x',
        clicks: 12,
        conversions: 0,
        revenueCents: 0,
      }),
    ];

    for (const roll of [0, 29, 59]) {
      const directive = selectNextPersonaHookDirective('persona_alex', mixedHooks, roll);
      expect(directive.mode).toBe('winning');
      expect(directive.selectionStage).toBe('early_click_signal_60_40');
      expect(directive.winningHook).toBe(
        'Healthy hook with 12 clicks still in 14-day trial window',
      );
    }
  });
});
