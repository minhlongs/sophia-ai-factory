import { describe, it, expect } from 'vitest';
import { buildU17Content, formatU17Usd } from '../u17/u17-contract';
import { buildU28Content } from '../u28/u28-contract';
import { resolveStatusDiagnostics } from '@/app/api/open-core/status/status-diagnostics';

describe('NO-SaaS Apache-2.0 BYOC copy & status diagnostics', () => {
  it('u17-contract uses Apache-2.0 BYOC copy with zero VietQR, PayOS, or public NOWPayments checkout references', () => {
    for (const locale of ['vi', 'en'] as const) {
      const content = buildU17Content(locale);
      const copyValues = [
        ...Object.values(content).filter((v): v is string => typeof v === 'string'),
        ...content.protocolItems.flatMap((i) => [i.title, i.subtitle, i.statusLabel]),
      ].join(' ');
      expect(copyValues).not.toMatch(/VietQR|PayOS|NOWPayments/i);
      expect(copyValues).toContain('Apache-2.0 BYOC');
    }
    expect(formatU17Usd(12345, 'en')).toBe('$123.45');
  });

  it('u28-contract uses Apache-2.0 BYOC copy with zero PayOS or public NOWPayments references', () => {
    for (const locale of ['vi', 'en'] as const) {
      const content = buildU28Content(locale);
      expect(content.payOsTitle).not.toMatch(/PayOS|NOWPayments/i);
      expect(content.payOsDescription).not.toMatch(/PayOS|NOWPayments/i);
      expect(content.payOsTitle).toContain('Apache-2.0 BYOC');
    }
  });

  it('resolveStatusDiagnostics reports nowpayments as the paymentProvider', async () => {
    const bundle = await resolveStatusDiagnostics({
      userId: 'user-diag-1',
      userTier: 'BASIC',
      localShortSha: '9a828cae',
      includePilot: true,
      includeExperiments: false,
    });
    expect(bundle.paidPilotPackage.paymentProvider).toBe('nowpayments');
    expect(bundle.pilotReadiness).not.toBeNull();
  });
});
