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
 * Mandatory international digital-asset payment jurisdiction disclosure.
 * Clarifies that NOWPayments (USDT) is restricted to non-Vietnam jurisdictions
 * under the active VN IP Geo-block policy and is not a retail USDT solicitation
 * to residents within Vietnam's territory.
 */
export const NON_VN_USDT_JURISDICTION_NOTICE: BilingualJurisdictionNotice = {
  vi: 'Phạm vi tài phán quốc tế (NO-SaaS BYOC): Bản công khai Sophia AI Factory phát hành theo giấy phép Apache-2.0 BYOC + Gói Bàn Giao Turnkey SOPs & ZAi MCP Key; cổng thanh toán bán lẻ tự động tắt mặc định (503) và mọi giao dịch quốc tế chỉ áp dụng cho khu vực tài phán ngoài lãnh thổ Việt Nam (non-VN jurisdiction) theo chính sách chặn IP Việt Nam (VN IP Geo-block).',
  en: 'International Jurisdiction Notice (NO-SaaS BYOC): The public Sophia AI Factory distribution is an Apache-2.0 BYOC Video Engine + Turnkey SOPs & ZAi MCP Key; public automated retail checkout is disabled fail-closed (503) by default, and any international commercial engagements apply exclusively to non-Vietnam jurisdictions (non-VN jurisdiction) under the active VN IP Geo-block policy.',
} as const;
