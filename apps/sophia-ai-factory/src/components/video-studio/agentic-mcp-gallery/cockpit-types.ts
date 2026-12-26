/**
 * ZAi Sovereign Command Cockpit — Structural Types & Deterministic Helpers
 *
 * Self-contained structural contract matching W52-B's server snapshot while
 * remaining 100% standalone-compilable with verified fallback deals from
 * `ZAI_VERIFIED_DEALS` (`@/tree/affiliate/zai-radar`).
 *
 * @module components/video-studio/agentic-mcp-gallery/cockpit-types
 */

import {
  BLOCKED_INTERMEDIARY_NETWORKS,
  ZAI_VERIFIED_DEALS,
} from '@/tree/affiliate/zai-radar';
import { MCP_TOOL_DESCRIPTORS } from '@/tree/mcp-video-agent';

export type ZaiCockpitCookieSafety = 'SAFE' | 'COUPON_LOCK_REQUIRED';

export interface ZaiCockpitSelectableDeal {
  readonly slug: string;
  readonly brandName: string;
  readonly domain: string;
  readonly network: string;
  readonly commissionTerms: string;
  readonly commissionRatePct: number;
  readonly cookieDays: number;
  readonly freeTrialDays: number;
  readonly cookieSafety: ZaiCockpitCookieSafety;
  readonly evBaseUsd: number;
  readonly weightedScore: number;
  readonly recommendedVanityCoupon: string;
  readonly policyDriftWarning?: string | null;
}

export interface ZaiSovereignCockpitSnapshot {
  readonly mcpTotalTools: number;
  readonly activeApiKeyCount: number;
  readonly latestApiKeyPrefix: string | null;
  readonly byokValidatedProviders: readonly string[];
  readonly catalogTotalDeals: number;
  readonly policyDriftCount: number;
  readonly connectedSocialChannels: number;
  readonly isMasterUnlocked: boolean;
  readonly operatorHandle?: string;
  readonly selectableDeals: readonly ZaiCockpitSelectableDeal[];
}

export type ZaiMissionMarketCode =
  | 'US'
  | 'GB'
  | 'DE'
  | 'JP'
  | 'KR'
  | 'VN'
  | 'AU'
  | 'CA'
  | 'FR'
  | 'BR'
  | 'SG'
  | 'IN';

export const ZAI_MISSION_MARKETS: readonly {
  readonly code: ZaiMissionMarketCode;
  readonly labelEn: string;
  readonly labelVi: string;
}[] = [
  { code: 'US', labelEn: 'United States (US)', labelVi: 'Hoa Kỳ (US)' },
  { code: 'GB', labelEn: 'United Kingdom (GB)', labelVi: 'Anh Quốc (GB)' },
  { code: 'DE', labelEn: 'Germany (DE)', labelVi: 'Đức (DE)' },
  { code: 'JP', labelEn: 'Japan (JP)', labelVi: 'Nhật Bản (JP)' },
  { code: 'KR', labelEn: 'South Korea (KR)', labelVi: 'Hàn Quốc (KR)' },
  { code: 'VN', labelEn: 'Vietnam (VN)', labelVi: 'Việt Nam (VN)' },
  { code: 'AU', labelEn: 'Australia (AU)', labelVi: 'Úc (AU)' },
  { code: 'CA', labelEn: 'Canada (CA)', labelVi: 'Canada (CA)' },
  { code: 'FR', labelEn: 'France (FR)', labelVi: 'Pháp (FR)' },
  { code: 'BR', labelEn: 'Brazil (BR)', labelVi: 'Brazil (BR)' },
  { code: 'SG', labelEn: 'Singapore (SG)', labelVi: 'Singapore (SG)' },
  { code: 'IN', labelEn: 'India (IN)', labelVi: 'Ấn Độ (IN)' },
];

export type ZaiByokTierId = 'lean_fal' | 'standard_hybrid' | 'flagship_kling';

export interface ZaiByokTierSpec {
  readonly id: ZaiByokTierId;
  readonly labelEn: string;
  readonly labelVi: string;
  readonly baseUsd: number;
  readonly perHookUsd: number;
}

export const ZAI_BYOK_TIERS: readonly ZaiByokTierSpec[] = [
  {
    id: 'lean_fal',
    labelEn: 'Lean 1-Key FAL',
    labelVi: 'Gọn 1-Key FAL',
    baseUsd: 0.25,
    perHookUsd: 0.18,
  },
  {
    id: 'standard_hybrid',
    labelEn: 'Standard De-AI Hybrid',
    labelVi: 'Chuẩn De-AI Hybrid',
    baseUsd: 0.65,
    perHookUsd: 0.38,
  },
  {
    id: 'flagship_kling',
    labelEn: 'Flagship Kling 4.0',
    labelVi: 'Flagship Kling 4.0',
    baseUsd: 1.45,
    perHookUsd: 0.85,
  },
];

export type ZaiPublishGateId = 'pack_only' | 'telegram_preview' | 'auto_vlm_90';

export const ZAI_PUBLISH_GATES: readonly {
  readonly id: ZaiPublishGateId;
  readonly labelEn: string;
  readonly labelVi: string;
}[] = [
  { id: 'pack_only', labelEn: 'Pack Only', labelVi: 'Chỉ Xuất Gói Pack' },
  {
    id: 'telegram_preview',
    labelEn: '1-Tap @Sophia_Bbot Preview',
    labelVi: 'Duyệt 1 Chạm @Sophia_Bbot',
  },
  {
    id: 'auto_vlm_90',
    labelEn: 'Auto on VLM >= 90 Grade A',
    labelVi: 'Tự Xuất Bản Khi VLM >= 90 (Grade A)',
  },
];

const EXTRA_BANNED_INTERMEDIARIES: readonly string[] = [
  'partnerstack',
  'impact',
  'cj',
  'shareasale',
  'clickbank',
  'awin',
  'rakuten',
  'jvzoo',
  'warriorplus',
  'digistore24',
];

const ALL_BANNED_INTERMEDIARY_TOKENS: readonly string[] = Array.from(
  new Set<string>([...BLOCKED_INTERMEDIARY_NETWORKS, ...EXTRA_BANNED_INTERMEDIARIES]),
);

const PRIVATE_IPV4_RE =
  /^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;

export interface DomainVetoResult {
  readonly blocked: boolean;
  readonly reason: 'intermediary' | 'private_host' | null;
  readonly matchedToken: string | null;
}

export function extractDomainHost(rawInput: string): string {
  const trimmed = rawInput.trim().toLowerCase();
  if (!trimmed) return '';
  try {
    const withProtocol = /^https?:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`;
    return new URL(withProtocol).hostname.toLowerCase();
  } catch {
    return trimmed.replace(/^https?:\/\//, '').split(/[/?#]/)[0] ?? '';
  }
}

export function evaluateCustomDomainVeto(rawInput: string): DomainVetoResult {
  const host = extractDomainHost(rawInput);
  if (!host) {
    return { blocked: false, reason: null, matchedToken: null };
  }

  if (
    host === 'localhost' ||
    host === '::1' ||
    host === '[::1]' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    PRIVATE_IPV4_RE.test(host)
  ) {
    return { blocked: true, reason: 'private_host', matchedToken: host };
  }

  const hostLabels = host.split('.');
  for (const token of ALL_BANNED_INTERMEDIARY_TOKENS) {
    if (
      host === token ||
      hostLabels.includes(token) ||
      host.includes(`${token}.`) ||
      host.includes(`.${token}`)
    ) {
      return { blocked: true, reason: 'intermediary', matchedToken: token };
    }
  }

  return { blocked: false, reason: null, matchedToken: null };
}

export function computeByokCampaignCost(
  tierId: ZaiByokTierId,
  hookCount: number,
): {
  readonly subtotalUsd: number;
  readonly holdbackUsd: number;
  readonly totalUsd: number;
} {
  const spec = ZAI_BYOK_TIERS.find((t) => t.id === tierId) ?? ZAI_BYOK_TIERS[0]!;
  const clampedHooks = Math.min(7, Math.max(3, Math.round(hookCount)));
  const subtotalUsd = Number((spec.baseUsd + clampedHooks * spec.perHookUsd).toFixed(2));
  const holdbackUsd = Number((subtotalUsd * 0.1).toFixed(2));
  const totalUsd = Number((subtotalUsd + holdbackUsd).toFixed(2));
  return { subtotalUsd, holdbackUsd, totalUsd };
}

export function buildDefaultSelectableDeals(): readonly ZaiCockpitSelectableDeal[] {
  return ZAI_VERIFIED_DEALS.map((deal) => ({
    slug: deal.slug,
    brandName: deal.brandName,
    domain: deal.domain,
    network: deal.network,
    commissionTerms: deal.commissionTerms,
    commissionRatePct: deal.commissionRatePct,
    cookieDays: deal.cookieDays,
    freeTrialDays: deal.freeTrialDays,
    cookieSafety:
      deal.cookieDays <= deal.freeTrialDays ||
      (deal.freeTrialDays >= 14 && deal.cookieDays <= 45)
        ? 'COUPON_LOCK_REQUIRED'
        : 'SAFE',
    evBaseUsd: Math.round(deal.evBaseUsd),
    weightedScore: deal.weightedScore,
    recommendedVanityCoupon: deal.recommendedVanityCoupon,
    policyDriftWarning: null,
  }));
}

export function buildDefaultCockpitSnapshot(
  userTier?: string,
): ZaiSovereignCockpitSnapshot {
  const normalizedTier = (userTier ?? '').toUpperCase();
  return {
    mcpTotalTools: MCP_TOOL_DESCRIPTORS.length,
    activeApiKeyCount: 0,
    latestApiKeyPrefix: null,
    byokValidatedProviders: [],
    catalogTotalDeals: 347,
    policyDriftCount: 43,
    connectedSocialChannels: 0,
    isMasterUnlocked: normalizedTier === 'MASTER',
    selectableDeals: buildDefaultSelectableDeals(),
  };
}
