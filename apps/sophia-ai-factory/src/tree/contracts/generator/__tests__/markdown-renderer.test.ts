import { describe, it, expect } from 'vitest';
import type { EnterpriseContract } from '@/seed/types/enterprise-contracts';
import { generateContractLegalTerms } from '../markdown-renderer';

function makeContract(overrides: Partial<EnterpriseContract> = {}): EnterpriseContract {
  return {
    id: 'ctr_md_1',
    orgId: 'org_beta',
    contractNumber: 'SOPHIA-ENT-2026-002',
    status: 'draft',
    mcuCapacityMonthly: 100000,
    unitPricePerMcuCents: 4,
    volumeDiscountPercent: 0.2,
    billingCycle: 'annual',
    monthlyCommitmentCents: 400000,
    annualCommitmentCents: 4800000,
    currency: 'USD',
    slaUptimePercent: 99.9,
    termsVersion: 'v2.1',
    contractSha256: 'b'.repeat(64),
    effectiveDate: '2026-02-01',
    expirationDate: '2027-02-01',
    customerSignerName: 'Tran Thi B',
    customerSignerTitle: 'CTO',
    customerSignerEmail: 'cto@beta.vn',
    customerSignatureHash: 'cust_hash_1',
    customerSignedAt: 1700000000,
    platformSignatureHash: 'plat_hash_1',
    platformSignedAt: 1700000200,
    createdAt: 1700000000,
    updatedAt: 1700000200,
    ...overrides,
  };
}

describe('generateContractLegalTerms', () => {
  it('renders Vietnamese markdown terms by default with annual billing and signed hashes', () => {
    const md = generateContractLegalTerms(makeContract());

    expect(md).toContain('# HỢP ĐỒNG DỊCH VỤ ĐIỆN TOÁN DOANH NGHIỆP');
    expect(md).toContain('Hàng năm (Tiết kiệm 17%)');
    expect(md).toContain('**Tran Thi B** (CTO)');
    expect(md).toContain('Email liên hệ: cto@beta.vn');
    expect(md).toContain('`cust_hash_1` (Đã ký lúc 2023-11-14T22:13:20.000Z)');
    expect(md).toContain('`plat_hash_1` (Đã ký lúc 2023-11-14T22:16:40.000Z)');
  });

  it('renders Vietnamese markdown terms with monthly billing and pending/fallback fields', () => {
    const md = generateContractLegalTerms(
      makeContract({
        billingCycle: 'monthly',
        customerSignerName: 'Le Van C',
        customerSignerTitle: null,
        customerSignerEmail: null,
        customerSignatureHash: null,
        customerSignedAt: null,
        platformSignatureHash: 'plat_only',
        platformSignedAt: null,
      }),
      'vi',
    );

    expect(md).toContain('**Hàng tháng**');
    expect(md).toContain('**Le Van C** (Đại diện được ủy quyền)');
    expect(md).not.toContain('Email liên hệ:');
    expect(md).toContain('Chờ ký điện tử');
    expect(md).toContain('`plat_only` (Đã ký lúc N/A)');
  });

  it('renders English markdown terms with annual billing and signed hashes', () => {
    const md = generateContractLegalTerms(makeContract(), 'en');

    expect(md).toContain('# ENTERPRISE COMPUTE SERVICE AGREEMENT');
    expect(md).toContain('Annual (17% Prepayment Savings Applied)');
    expect(md).toContain('**Tran Thi B** (CTO)');
    expect(md).toContain('Contact Email: cto@beta.vn');
    expect(md).toContain('`cust_hash_1` (Executed on 2023-11-14T22:13:20.000Z)');
  });

  it('renders English markdown terms with monthly billing, no signer, and pending signatures', () => {
    const md = generateContractLegalTerms(
      makeContract({
        billingCycle: 'monthly',
        customerSignerName: null,
        customerSignerTitle: null,
        customerSignerEmail: null,
        customerSignatureHash: null,
        platformSignatureHash: null,
      }),
      'en',
    );

    expect(md).toContain('**Monthly**');
    expect(md).not.toContain('Authorized Signatory:');
    expect(md).not.toContain('Contact Email:');
    expect(md).toContain('Pending digital execution');
    expect(md).toContain('Pending platform verification');
  });

  it('uses Authorized Representative fallback in English when title is missing', () => {
    const md = generateContractLegalTerms(
      makeContract({ customerSignerTitle: null }),
      'en',
    );
    expect(md).toContain('**Tran Thi B** (Authorized Representative)');
  });
});
