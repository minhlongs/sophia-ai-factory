/**
 * Tier 3 Legal & Brand Firewall — Single Source of Truth.
 *
 * Isolates Sophia AI Factory's customer-facing legal operator identity,
 * published legal document versions, and non-Vietnam USDT jurisdiction
 * disclosure from upstream engineering/holding brands.
 *
 * Layer: seed (foundational config — zero upward imports).
 * @module seed/config/legal-brand-firewall
 */

export const SOPHIA_LEGAL_OPERATOR_NAME = 'Sophia AI Factory' as const;
export const SOPHIA_TERMS_VERSION = '2026-12-v2' as const;
export const SOPHIA_PRIVACY_VERSION = '2026-12-v2' as const;

export interface BilingualJurisdictionNotice {
  readonly vi: string;
  readonly en: string;
}

/**
 * Mandatory international B2B commercial USD software licensing jurisdiction disclosure.
 * Clarifies that public Sophia AI Factory operates as Apache-2.0 BYOC + Pure Fiat USD
 * B2B Software Licensing (MoR Card/ACH for recurring plans & B2B Software Export USD
 * Invoice via Payoneer/SWIFT for VIP MASTER & Annual handovers), while legacy automated
 * checkout rails remain on dormant feature-flagged standby under the active VN IP Geo-block.
 */
export const NON_VN_USDT_JURISDICTION_NOTICE: BilingualJurisdictionNotice = {
  vi: 'Phạm vi tài phán thương mại quốc tế (Pure Fiat USD · NO-SaaS BYOC): Bản công khai Sophia AI Factory phát hành theo giấy phép Apache-2.0 BYOC + Bản quyền phần mềm B2B Pure Fiat USD (MoR Card/ACH cho gói định kỳ & Hóa đơn xuất khẩu phần mềm B2B USD qua Payoneer ACH/SWIFT cho gói VIP MASTER & gói năm); các cổng thanh toán tự phục vụ cũ ở trạng thái tắt dự phòng (503) và mọi hợp đồng thương mại quốc tế chỉ áp dụng cho khu vực tài phán ngoài lãnh thổ Việt Nam (non-VN jurisdiction) theo chính sách chặn IP Việt Nam (VN IP Geo-block).',
  en: 'International Commercial Jurisdiction Notice (Pure Fiat USD · NO-SaaS BYOC): The public Sophia AI Factory distribution is an Apache-2.0 BYOC Video Engine + Pure Fiat USD B2B Software Licensing model (MoR Card/ACH for recurring plans and B2B Software Export USD Invoices via Payoneer ACH/SWIFT for VIP MASTER & Annual handovers); legacy automated retail checkout endpoints remain disabled fail-closed (503) on dormant standby, and international commercial engagements apply exclusively to non-Vietnam jurisdictions under the active VN IP Geo-block policy.',
} as const;
