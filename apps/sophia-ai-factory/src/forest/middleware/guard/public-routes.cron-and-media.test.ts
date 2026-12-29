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
  it('registers 40 cron routes with exactly 12 permitted and 28 blocked', () => {
    expect(policy.registeredRoutes).toHaveLength(40);
    expect(policy.permittedRoutes).toHaveLength(12);
    expect(policy.permittedRoutes).toContain('/api/cron/daily-war-room-scaler');
    expect(policy.permittedRoutes).toContain('/api/cron/zai-release-notify');
    expect(isPublicApiRoute('/api/cron/zai-release-notify')).toBe(true);
    expect(isPublicApiRoute('/api/zai/release-alerts/unsubscribe')).toBe(true);

    const registeredSet = new Set(policy.registeredRoutes);
    for (const route of policy.permittedRoutes) {
      expect(registeredSet.has(route)).toBe(true);
    }

    const blockedCount = policy.registeredRoutes.filter(
      (route) => !policy.permittedRoutes.includes(route),
    ).length;
    expect(blockedCount).toBe(28);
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

  it('allows exact /api/render/card path for HMAC-signed stateless PNG card fetches', () => {
    expect(isPublicApiRoute('/api/render/card')).toBe(true);
    expect(isPublicApiRoute('/api/render/card/extra')).toBe(false);
  });

  it('allows exact /api/mcp path for Bearer-authenticated MCP requests while denying subpaths', () => {
    expect(isPublicApiRoute('/api/mcp')).toBe(true);
    expect(isPublicApiRoute('/api/mcp/extra')).toBe(false);
  });

  it('allows the 5 pinned B2B Stack Vault public endpoints while denying arbitrary subpaths', () => {
    expect(isPublicApiRoute('/api/geo/b2b-vault/capture')).toBe(true);
    expect(isPublicApiRoute('/api/geo/b2b-vault/verify')).toBe(true);
    expect(isPublicApiRoute('/api/geo/b2b-vault/unsubscribe')).toBe(true);
    expect(isPublicApiRoute('/api/geo/b2b-vault/invoice-request')).toBe(true);
    expect(isPublicApiRoute('/api/geo/b2b-vault/out/zenrows')).toBe(true);
    expect(isPublicApiRoute('/api/geo/b2b-vault/out/cometly-2026')).toBe(true);

    expect(isPublicApiRoute('/api/geo/b2b-vault/admin')).toBe(false);
    expect(isPublicApiRoute('/api/geo/b2b-vault/capture/extra')).toBe(false);
    expect(isPublicApiRoute('/api/geo/b2b-vault/out/zenrows/extra')).toBe(false);
    expect(isPublicApiRoute('/api/geo/b2b-vault/out/')).toBe(false);
    expect(isPublicApiRoute('/api/geo/unknown')).toBe(false);
  });
});
