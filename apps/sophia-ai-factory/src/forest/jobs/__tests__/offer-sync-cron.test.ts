/** @vitest-environment node */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { resolveOfferSyncTenantId, offerSyncCron } from '../offer-sync-cron';

type CronHandler = (args: {
  step: { run: ReturnType<typeof vi.fn> };
}) => Promise<{ totalSynced: number; results: unknown[] }>;

describe('offer-sync-cron tenant fail-closed guard', () => {
  const originalTenantId = process.env.SOPHIA_TENANT_ID;

  afterEach(() => {
    if (originalTenantId === undefined) delete process.env.SOPHIA_TENANT_ID;
    else process.env.SOPHIA_TENANT_ID = originalTenantId;
  });

  it.each([undefined, '', '   ', 'sophia-global', 'default', 'all', '*'])(
    'rejects missing or forbidden SOPHIA_TENANT_ID (%j)',
    (badTenantId) => {
      expect(() => resolveOfferSyncTenantId(badTenantId)).toThrow(/SOPHIA_TENANT_ID/);
    },
  );

  it('trims and returns valid tenantId', () => {
    expect(resolveOfferSyncTenantId(' org_catalog_prod ')).toBe('org_catalog_prod');
  });

  it('fails closed in offerSyncCron before invoking step.run when SOPHIA_TENANT_ID is unset', async () => {
    delete process.env.SOPHIA_TENANT_ID;
    const step = { run: vi.fn() };
    const handler = (offerSyncCron as unknown as { fn: CronHandler }).fn;

    await expect(handler({ step })).rejects.toThrow(/SOPHIA_TENANT_ID/);
    expect(step.run).not.toHaveBeenCalled();
  });
});
