import { describe, it, expect } from 'vitest';
import { buildU17Content, formatU17Usd } from '../u17/u17-contract';
import { buildU28Content } from '../u28/u28-contract';
import { resolveStatusDiagnostics } from '@/app/api/open-core/status/status-diagnostics';

describe('NOWPayments-only copy & status diagnostics', () => {
  it('u17-contract uses NOWPayments USDT copy with zero VietQR or PayOS references', () => {
    for (const locale of ['vi', 'en'] as const) {
      const content = buildU17Content(locale);
      const copyValues = [
        ...Object.values(content).filter((v): v is string => typeof v === 'string'),
        ...content.protocolItems.flatMap((i) => [i.title, i.subtitle, i.statusLabel]),
      ].join(' ');
      expect(copyValues).not.toMatch(/VietQR|PayOS/i);
      expect(copyValues).toContain('NOWPayments');
      expect(copyValues).toContain('USDT');
    }
    expect(formatU17Usd(12345, 'en')).toBe('$123.45');
  });

  it('u28-contract uses NOWPayments USDT copy with zero PayOS references', () => {
    for (const locale of ['vi', 'en'] as const) {
      const content = buildU28Content(locale);
      expect(content.payOsTitle).not.toMatch(/PayOS/i);
      expect(content.payOsDescription).not.toMatch(/PayOS/i);
      expect(content.payOsTitle).toContain('NOWPayments');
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
