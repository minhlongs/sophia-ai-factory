/** @vitest-environment node */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { scheduleSyndicationJob } from '../syndication-manager';

type SyndicationHandler = (args: {
  event: {
    data: {
      productName: string;
      productUrl: string;
      userId?: string;
      tenantId?: string;
    };
  };
  step: {
    sleep: ReturnType<typeof vi.fn>;
    sendEvent: ReturnType<typeof vi.fn>;
  };
}) => Promise<{ status: string; reason?: string; productName: string; productUrl: string }>;

describe('scheduleSyndicationJob (forest/social/syndication-manager)', () => {
  const handler = (scheduleSyndicationJob as unknown as { fn: SyndicationHandler }).fn;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([undefined, '', '   ', 'default', 'sophia-global', 'all', '*'])(
    'fails closed without emitting publish.scheduled when tenantId is %j',
    async (badTenantId) => {
      const step = { sleep: vi.fn(), sendEvent: vi.fn() };
      const res = await handler({
        event: {
          data: {
            productName: 'Demo Product',
            productUrl: 'https://example.com/product',
            userId: 'user_1',
            tenantId: badTenantId,
          },
        },
        step,
      });

      expect(res.status).toBe('blocked');
      expect(res.reason).toBe('invalid_tenant_id');
      expect(step.sleep).not.toHaveBeenCalled();
      expect(step.sendEvent).not.toHaveBeenCalled();
    },
  );

  it('propagates validated tenantId to all scheduled publish events', async () => {
    const step = {
      sleep: vi.fn().mockResolvedValue(undefined),
      sendEvent: vi.fn().mockResolvedValue(undefined),
    };

    const res = await handler({
      event: {
        data: {
          productName: 'Demo Product',
          productUrl: 'https://example.com/product',
          userId: 'user_42',
          tenantId: ' org_tenant_alpha ',
        },
      },
      step,
    });

    expect(res.status).toBe('scheduled');
    expect(step.sendEvent).toHaveBeenCalledTimes(3);
    for (const call of step.sendEvent.mock.calls) {
      const payload = call[1] as { name: string; data: { tenantId: string; userId: string } };
      expect(payload.name).toBe('publish.scheduled');
      expect(payload.data.tenantId).toBe('org_tenant_alpha');
      expect(payload.data.userId).toBe('user_42');
    }
  });
});
