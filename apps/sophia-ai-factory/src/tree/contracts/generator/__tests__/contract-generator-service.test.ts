import { describe, it, expect } from 'vitest';
import type { EnterpriseContract } from '@/seed/types/enterprise-contracts';
import { generateContractHtml } from '../contract-generator-service';

function makeContract(overrides: Partial<EnterpriseContract> = {}): EnterpriseContract {
  return {
    id: 'ctr_1',
    orgId: 'org_acme',
    contractNumber: 'SOPHIA-ENT-2026-001',
    status: 'active',
    mcuCapacityMonthly: 250000,
    unitPricePerMcuCents: 3.5,
    volumeDiscountPercent: 0.3,
    billingCycle: 'annual',
    monthlyCommitmentCents: 875000,
    annualCommitmentCents: 10500000,
    currency: 'USD',
    slaUptimePercent: 99.9,
    termsVersion: 'v2.1',
    contractSha256: 'a'.repeat(64),
    effectiveDate: '2026-01-01',
    expirationDate: '2027-01-01',
    customerSignerName: 'Nguyen Van A',
    customerSignerTitle: 'CEO',
    customerSignerEmail: 'ceo@acme.vn',
    customerSignatureHash: 'sig_cust_123',
    customerSignedAt: 1700000000,
    platformSignatureHash: 'sig_plat_456',
    platformSignedAt: 1700000100,
    createdAt: 1700000000,
    updatedAt: 1700000100,
    ...overrides,
  };
}

describe('generateContractHtml', () => {
  it('renders Vietnamese contract HTML by default with all contract fields', () => {
    const html = generateContractHtml(makeContract());

    expect(html).toContain('<html lang="vi">');
    expect(html).toContain('HỢP ĐỒNG DỊCH VỤ ĐIỆN TOÁN DOANH NGHIỆP & CAM KẾT SLA');
    expect(html).toContain('SOPHIA-ENT-2026-001');
    expect(html).toContain('ACTIVE');
    expect(html).toContain('ANNUAL');
    expect(html).toContain('99.9%');
    expect(html).toContain('30% chiết khấu');
    expect(html).toContain('$0.0350 / MCU');
    expect(html).toContain('Nguyen Van A (CEO) &lt;ceo@acme.vn&gt;');
    expect(html).toContain('sig_cust_123');
    expect(html).toContain('sig_plat_456');
  });

  it('renders English contract HTML when locale is en', () => {
    const html = generateContractHtml(makeContract({ billingCycle: 'monthly' }), 'en');

    expect(html).toContain('<html lang="en">');
    expect(html).toContain('ENTERPRISE COMPUTE SERVICE & SLA AGREEMENT');
    expect(html).toContain('Sophia AI Factory commits to <strong>99.9%</strong> monthly uptime.');
    expect(html).toContain('30% discount');
    expect(html).toContain('MONTHLY');
  });

  it('falls back to N/A and PENDING when signer metadata and signatures are absent', () => {
    const html = generateContractHtml(
      makeContract({
        customerSignerName: null,
        customerSignerTitle: null,
        customerSignerEmail: null,
        customerSignatureHash: null,
        platformSignatureHash: null,
      }),
      'en',
    );

    expect(html).toContain('Signer: N/A (N/A) &lt;N/A&gt;');
    expect(html).toContain('Signature Hash: <span class="code">PENDING</span>');
    expect(html).toContain('Counter-Signature Hash: <span class="code">PENDING</span>');
  });
});
