/**
 * Public-route allowlist guards for scheduled crons and signed publishing media.
 *
 * Ensures every permitted route in scheduled-cron-policy.json is registered and
 * reachable by WORKER_SELF_REFERENCE.fetch (which carries Authorization: Bearer
 * CRON_SECRET rather than a browser session), while policy-blocked cron routes
 * remain denied by default and /api/publishing/media is exact-path allowlisted.
 *
 * @vitest
 */

import { describe, it, expect } from 'vitest';
import cronPolicy from '@/seed/security/scheduled-cron-policy.json';
import { isPublicApiRoute } from './public-routes';

interface ScheduledCronPolicy {
  registeredRoutes: string[];
  permittedRoutes: string[];
}

const policy = cronPolicy as ScheduledCronPolicy;

describe('isPublicApiRoute — permitted scheduled cron routes', () => {
  it('registers 41 cron routes with exactly 8 permitted and 33 blocked', () => {
    expect(policy.registeredRoutes).toHaveLength(41);
    expect(policy.permittedRoutes).toHaveLength(8);
    expect(policy.permittedRoutes).toContain('/api/cron/daily-war-room-scaler');

    const registeredSet = new Set(policy.registeredRoutes);
    for (const route of policy.permittedRoutes) {
      expect(registeredSet.has(route)).toBe(true);
    }

    const blockedCount = policy.registeredRoutes.filter(
      (route) => !policy.permittedRoutes.includes(route),
    ).length;
    expect(blockedCount).toBe(33);
  });

  it.each(policy.permittedRoutes)(
    'allows permitted cron route %s to bypass session middleware for CRON_SECRET auth',
    (route) => {
      expect(isPublicApiRoute(route)).toBe(true);
    },
  );

  it.each([
    '/api/cron/heartbeat',
    '/api/cron/ab-winner-picker',
    '/api/cron/workflow-stepper',
    '/api/cron/mission-reaper',
  ])('keeps blocked cron route %s guarded by default', (route) => {
    expect(policy.permittedRoutes).not.toContain(route);
    expect(isPublicApiRoute(route)).toBe(false);
  });

  it.each([
    '/api/cron/usage-aggregation',
    '/api/cron/affiliate-payout',
    '/api/cron/payment-reconciliation',
  ])('denies pruned deleted cron route %s', (route) => {
    expect(isPublicApiRoute(route)).toBe(false);
  });
});

describe('isPublicApiRoute — signed publishing media endpoint', () => {
  it('allows exact /api/publishing/media path for HMAC-signed R2 media pulls', () => {
    expect(isPublicApiRoute('/api/publishing/media')).toBe(true);
  });

  it('denies arbitrary subpaths under /api/publishing/media', () => {
    expect(isPublicApiRoute('/api/publishing/media/extra')).toBe(false);
  });

  it('allows exact /api/media/render-asset path for HMAC-signed HeyGen/fal.ai asset pulls', () => {
    expect(isPublicApiRoute('/api/media/render-asset')).toBe(true);
  });

  it('denies arbitrary subpaths under /api/media/render-asset', () => {
    expect(isPublicApiRoute('/api/media/render-asset/extra')).toBe(false);
  });
});
