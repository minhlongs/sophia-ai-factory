/**
 * Enterprise SLA HTML Document Renderer
 *
 * Generates clean, responsive, print-ready HTML documents for enterprise SLA contracts.
 *
 * Layer: tree (Pure domain logic — zero I/O)
 *
 * @module tree/contracts/generator/contract-generator-service
 */

import type { EnterpriseContract } from '@/seed/types/enterprise-contracts';
import { PERMITTED_MONTHLY_DOWNTIME_FORMATTED } from './types';
import { formatUsd } from './clause-builder';

const CONTRACT_HTML_LABELS = {
  vi: {
    heading: 'HỢP ĐỒNG DỊCH VỤ ĐIỆN TOÁN DOANH NGHIỆP & CAM KẾT SLA',
    contractNumber: 'Số hợp đồng',
    status: 'Trạng thái',
    effectiveDate: 'Ngày hiệu lực',
    expirationDate: 'Ngày kết thúc',
    termsVersion: 'Phiên bản điều khoản',
    orgId: 'Tổ chức khách hàng',
    section1Title: '1. Định Mức Dung Lượng & Biểu Phí',
    metric: 'Chỉ tiêu',
    value: 'Giá trị',
    monthlyMcu: 'Dung lượng MCU hàng tháng',
    unitPrice: 'Đơn vị tính đơn giá ưu đãi',
    discount: 'chiết khấu',
    billingCadence: 'Chu kỳ thanh toán',
    monthlyCommitment: 'Cam kết phí hàng tháng',
    annualCommitment: 'Cam kết phí cả năm',
    section2Title: '2. Cam Kết SLA 99.9% & Biểu Bồi Thường',
    monthlyUptime: 'Mức độ sẵn sàng',
    creditRemedy: 'Tỷ lệ hoàn tiền tín dụng',
    slaMet: 'Đạt cam kết SLA',
    cycleCredit: 'tín dụng chu kỳ',
    section3Title: '3. Xác Thực Chữ Ký Điện Tử SHA-256',
    digest: 'Mã băm toàn vẹn',
    customerSigTitle: 'Chữ ký Khách Hàng Doanh Nghiệp',
    signer: 'Người ký',
    sigHash: 'Mã chữ ký',
    platformSigTitle: 'Chữ ký Nền Tảng Sophia AI Factory',
    counterSigHash: 'Mã chữ ký',
  },
  en: {
    heading: 'ENTERPRISE COMPUTE SERVICE & SLA AGREEMENT',
    contractNumber: 'Contract #',
    status: 'Status',
    effectiveDate: 'Effective Date',
    expirationDate: 'Expiration Date',
    termsVersion: 'Terms Version',
    orgId: 'Organization ID',
    section1Title: '1. Capacity Commitment & Rates',
    metric: 'Metric',
    value: 'Value',
    monthlyMcu: 'Monthly MCU Allocation',
    unitPrice: 'Contracted Unit Price',
    discount: 'discount',
    billingCadence: 'Billing Cadence',
    monthlyCommitment: 'Monthly Commitment',
    annualCommitment: 'Annual Commitment',
    section2Title: '2. 99.9% Uptime SLA & Service Credit Remedies',
    monthlyUptime: 'Monthly Uptime',
    creditRemedy: 'Service Credit Remedy',
    slaMet: 'SLA Target Met',
    cycleCredit: 'cycle credit',
    section3Title: '3. Cryptographic Signatures (SHA-256)',
    digest: 'Canonical SHA-256 Digest',
    customerSigTitle: 'Customer Digital Signature',
    signer: 'Signer',
    sigHash: 'Signature Hash',
    platformSigTitle: 'Sophia AI Factory Platform Counter-Signature',
    counterSigHash: 'Counter-Signature Hash',
  },
} as const;

function buildSlaCommitmentCopy(locale: 'vi' | 'en', slaUptimePercent: number): string {
  if (locale === 'vi') {
    return `Sophia AI Factory cam kết thời gian hoạt động tối thiểu <strong>${slaUptimePercent}%</strong>. Thời gian gián đoạn tối đa cho phép là <strong>${PERMITTED_MONTHLY_DOWNTIME_FORMATTED}</strong> mỗi tháng.`;
  }
  return `Sophia AI Factory commits to <strong>${slaUptimePercent}%</strong> monthly uptime. Maximum permitted unscheduled downtime is <strong>${PERMITTED_MONTHLY_DOWNTIME_FORMATTED}</strong> per month.`;
}

/**
 * Generate clean, responsive, print-ready HTML document for the enterprise SLA contract.
 */
export function generateContractHtml(
  contract: EnterpriseContract,
  locale: 'vi' | 'en' = 'vi',
): string {
  const labels = CONTRACT_HTML_LABELS[locale];
  const monthlyUsd = formatUsd(contract.monthlyCommitmentCents);
  const annualUsd = formatUsd(contract.annualCommitmentCents);
  const unitPriceUsd = `$${(contract.unitPricePerMcuCents / 100).toFixed(4)}`;
  const discountDisplay = `${(contract.volumeDiscountPercent * 100).toFixed(0)}%`;
  const slaParagraph = buildSlaCommitmentCopy(locale, contract.slaUptimePercent);

  return `<!DOCTYPE html>
<html lang="${locale}">
<head>
  <meta charset="utf-8" />
  <title>${contract.contractNumber} - Sophia Enterprise SLA</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; line-height: 1.6; color: #111827; padding: 40px; max-width: 800px; margin: 0 auto; }
    h1 { font-size: 22px; color: #0f172a; margin-bottom: 8px; border-bottom: 2px solid #e2e8f0; padding-bottom: 12px; }
    h2 { font-size: 16px; color: #1e293b; margin-top: 24px; margin-bottom: 8px; }
    .badge { display: inline-block; padding: 4px 8px; background: #e0e7ff; color: #3730a3; font-weight: 600; border-radius: 4px; font-size: 12px; }
    .meta-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 16px; margin: 16px 0; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; font-size: 14px; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px; }
    th, td { border: 1px solid #e2e8f0; padding: 8px 12px; text-align: left; }
    th { background: #f1f5f9; font-weight: 600; }
    .code { font-family: monospace; font-size: 12px; background: #f1f5f9; padding: 2px 6px; border-radius: 4px; word-break: break-all; }
    .signature-card { border: 1px solid #cbd5e1; border-radius: 6px; padding: 16px; margin-top: 16px; background: #fafafa; }
  </style>
</head>
<body>
  <h1>${labels.heading}</h1>
  <div class="meta-box">
    <div class="grid">
      <div><strong>${labels.contractNumber}:</strong> ${contract.contractNumber}</div>
      <div><strong>${labels.status}:</strong> <span class="badge">${contract.status.toUpperCase()}</span></div>
      <div><strong>${labels.effectiveDate}:</strong> ${contract.effectiveDate}</div>
      <div><strong>${labels.expirationDate}:</strong> ${contract.expirationDate}</div>
      <div><strong>${labels.termsVersion}:</strong> ${contract.termsVersion}</div>
      <div><strong>${labels.orgId}:</strong> ${contract.orgId}</div>
    </div>
  </div>

  <h2>${labels.section1Title}</h2>
  <table>
    <tr><th>${labels.metric}</th><th>${labels.value}</th></tr>
    <tr><td>${labels.monthlyMcu}</td><td><strong>${contract.mcuCapacityMonthly.toLocaleString()} MCU</strong></td></tr>
    <tr><td>${labels.unitPrice}</td><td>${unitPriceUsd} / MCU (${discountDisplay} ${labels.discount})</td></tr>
    <tr><td>${labels.billingCadence}</td><td>${contract.billingCycle.toUpperCase()}</td></tr>
    <tr><td>${labels.monthlyCommitment}</td><td>${monthlyUsd}</td></tr>
    <tr><td>${labels.annualCommitment}</td><td><strong>${annualUsd}</strong></td></tr>
  </table>

  <h2>${labels.section2Title}</h2>
  <p>${slaParagraph}</p>
  <table>
    <tr><th>${labels.monthlyUptime}</th><th>${labels.creditRemedy}</th></tr>
    <tr><td>&ge; 99.90%</td><td>0% (${labels.slaMet})</td></tr>
    <tr><td>99.00% &ndash; 99.89%</td><td><strong>10%</strong> ${labels.cycleCredit}</td></tr>
    <tr><td>95.00% &ndash; 98.99%</td><td><strong>25%</strong> ${labels.cycleCredit}</td></tr>
    <tr><td>&lt; 95.00%</td><td><strong>50%</strong> ${labels.cycleCredit}</td></tr>
  </table>

  <h2>${labels.section3Title}</h2>
  <p><strong>${labels.digest}:</strong><br/><span class="code">${contract.contractSha256}</span></p>

  <div class="signature-card">
    <strong>${labels.customerSigTitle}:</strong><br/>
    ${labels.signer}: ${contract.customerSignerName || 'N/A'} (${contract.customerSignerTitle || 'N/A'}) &lt;${contract.customerSignerEmail || 'N/A'}&gt;<br/>
    ${labels.sigHash}: <span class="code">${contract.customerSignatureHash || 'PENDING'}</span>
  </div>

  <div class="signature-card">
    <strong>${labels.platformSigTitle}:</strong><br/>
    ${labels.counterSigHash}: <span class="code">${contract.platformSignatureHash || 'PENDING'}</span>
  </div>
</body>
</html>`;
}
