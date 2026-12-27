/**
 * Canonical Ground-Truth Catalog for Sophia AI Factory AEO/GEO.
 * Consumes PUBLIC_PRODUCT_TRUTH, TIER_CONFIGS, NICHE_SLUGS, and GLOBAL_VIDEO_LOCALES
 * so HTML, Markdown, and JSON-LD stay synchronized with <= 45-word Wave-36 GEO leads.
 * Layer: seed/aeo (zero upward imports).
 */

import { TIER_CONFIGS } from '@/seed/config/tiers/tier-configs';
import { UNIFIED_TIERS } from '@/seed/config/tiers/unified-limits';
import { NICHE_SLUGS } from '@/seed/config/niche-list';
import { PUBLIC_PRODUCT_TRUTH } from '@/seed/config/public-product-truth';
import { GLOBAL_VIDEO_LOCALES } from '@/seed/i18n/global-video-languages';
import type { Tier } from '@/seed/types';
import { getDefaultPublicOrigin } from '@/seed/domain';
import { buildEeatTelemetryProof, DEFAULT_VERIFIED_ISO_DATE } from './eeat-telemetry-proof';
import { buildCoreComparisonRows, buildCoreFaqs, buildCoreHowToSteps } from './ground-truth-copy';
import type { AeoLocale, AgentDiscoveryManifest, DualReadPagePayload } from './aeo-types';

export { GLOBAL_VIDEO_LOCALES, buildCoreComparisonRows };
export const SOPHIA_BASE_URL = getDefaultPublicOrigin();
export const VERIFIED_ISO_DATE = DEFAULT_VERIFIED_ISO_DATE;

const { counts } = PUBLIC_PRODUCT_TRUTH;

export const AFFILIATE_NETWORKS_LIST = [
  'FirstPromoter (Direct SaaS)',
  'Rewardful (Direct SaaS)',
  'Tolt (Direct SaaS)',
  'PromoteKit (Direct SaaS)',
  'Direct SaaS Partner Portal',
  'Custom Direct SaaS Attribution',
] as const;

export const BYOK_PROVIDERS_LIST = [
  'fal.ai (1-Key Unified Primary)',
  'WaveSpeed',
  'Replicate',
  'OpenRouter',
  'Anthropic',
  'ElevenLabs',
  'HeyGen',
] as const;

export function getVerifiedTierSummary(tier: Tier) {
  const cfg = TIER_CONFIGS[tier];
  const unified = UNIFIED_TIERS[tier];
  return {
    tier,
    name: cfg.name,
    priceUsd: cfg.price,
    priceDisplay: cfg.priceDisplay,
    monthlyMcu: unified.mcuMonthly,
    youtubeChannels: cfg.limits.youtubeChannels,
    videoTemplates: cfg.limits.videoTemplates,
    supportMonths: cfg.limits.supportMonths,
  };
}

export function getAllVerifiedTiersSummary() {
  return (['BASIC', 'PREMIUM', 'ENTERPRISE', 'MASTER'] as Tier[]).map(getVerifiedTierSummary);
}

export function buildAgentDiscoveryManifest(): AgentDiscoveryManifest {
  const c = counts;
  return {
    schemaVersion: '2027.1',
    name: PUBLIC_PRODUCT_TRUTH.productName,
    canonicalUrl: SOPHIA_BASE_URL,
    description: `Sophia AI Factory is an Apache-2.0 BYOC 4K product video studio ($0 fee, 1-Key $10 FAL_KEY, ~$${c.pack4kSharedSpineCostUsd} 1-Long + 3-Short pack, ${c.sophiaCloudMcpTools} /api/mcp tools) with 5-Layer ZAiKit OS (${c.zaiCliTopCommands} CLI, ${c.dualTotalMcpTools} Dual MCP, /zai-play ICP gate, 95.5% Safety Shield v3, ${c.verifiedDeepScanDeals} deals).`,
    locales: ['vi', 'en'],
    openApiSpecUrl: `${SOPHIA_BASE_URL}/api/openapi.json`,
    indexNowUrl: `${SOPHIA_BASE_URL}/api/aeo/indexnow`,
    dualReadProtocol: {
      acceptHeader: 'text/markdown',
      markdownSuffix: '.md',
      llmsIndexUrl: `${SOPHIA_BASE_URL}/llms.txt`,
      llmsFullUrl: `${SOPHIA_BASE_URL}/llms-full.txt`,
    },
    billingRails: ['Apache-2.0 BYOC ($0 Platform Fee)', 'Pure Fiat USD B2B Software Licensing (MoR Card/ACH & Payoneer/SWIFT USD Invoice)'],
    byokProviders: [...BYOK_PROVIDERS_LIST],
    affiliateNetworks: [...AFFILIATE_NETWORKS_LIST],
    supportedNicheCount: NICHE_SLUGS.length,
    endpoints: [
      { path: '/context.md', method: 'GET', contentType: 'text/markdown; charset=utf-8', description: 'Creator & AI Video Agent structured brand facts, Never-Say guardrails, and comparison freshness contract', authRequired: false },
      { path: '/llms.txt', method: 'GET', contentType: 'text/plain; charset=utf-8', description: 'llmstxt.org index of Sophia AI Factory architecture, dual-track model, and canonical docs', authRequired: false },
      { path: '/llms-full.txt', method: 'GET', contentType: 'text/markdown; charset=utf-8', description: 'Complete ground-truth documentation, capabilities, and 51 niches', authRequired: false },
      { path: '/.well-known/agent.json', method: 'GET', contentType: 'application/json', description: 'Machine-readable agent capability manifest', authRequired: false },
      { path: '/api/openapi.json', method: 'GET', contentType: 'application/json', description: 'OpenAPI 3.1 public agent action schema', authRequired: false },
      { path: '/api/aeo/markdown', method: 'GET', contentType: 'text/markdown; charset=utf-8', description: 'Dual-Read Markdown projection for any public route', authRequired: false },
      { path: '/api/aeo/indexnow', method: 'GET', contentType: 'text/plain; charset=utf-8', description: 'Deterministic IndexNow key verification endpoint', authRequired: false },
      { path: '/api/mcp', method: 'GET', contentType: 'application/json', description: `Public MCP 2025-03-26 capability metadata for Sophia Video, GEO, Sovereign Lease/Oracle, De-AI VLM QA, C2PA & Marketing Execution bridge (${c.sophiaCloudMcpTools} tools)`, authRequired: false },
      { path: '/api/mcp', method: 'POST', contentType: 'application/json', description: `Bearer <raas_api_key> authenticated MCP 2025-03-26 JSON-RPC 2.0 endpoint exposing ${c.sophiaCloudMcpTools} Sophia Video, GEO, Sovereign Lease/Oracle, De-AI VLM QA, C2PA & Marketing Execution tools`, authRequired: true },
      { path: '/api/version', method: 'GET', contentType: 'application/json', description: 'Edge deployment SHA verification endpoint', authRequired: false },
      { path: '/[locale]/review/[slug]', method: 'GET', contentType: 'text/html; charset=utf-8', description: 'Programmatic GEO Direct-Brand SaaS review hub page (Zero Shopify, bilingual VI/EN)', authRequired: false },
      { path: '/[locale]/review/[slug]/md', method: 'GET', contentType: 'text/markdown; charset=utf-8', description: 'Dual-Read Markdown AI companion for Direct-Brand SaaS review pages', authRequired: false },
      { path: '/[locale]/compare/[slug]', method: 'GET', contentType: 'text/html; charset=utf-8', description: 'Programmatic GEO Direct-Brand SaaS head-to-head comparison hub page', authRequired: false },
      { path: '/[locale]/compare/[slug]/md', method: 'GET', contentType: 'text/markdown; charset=utf-8', description: 'Dual-Read Markdown AI companion for SaaS comparison pages', authRequired: false },
      { path: '/[locale]/best/[category]', method: 'GET', contentType: 'text/html; charset=utf-8', description: 'Programmatic GEO best-in-category Direct-Brand SaaS ranking hub page', authRequired: false },
      { path: '/[locale]/best/[category]/md', method: 'GET', contentType: 'text/markdown; charset=utf-8', description: 'Dual-Read Markdown AI companion for best-in-category SaaS rankings', authRequired: false },
      { path: '/[locale]/deals/[niche]', method: 'GET', contentType: 'text/html; charset=utf-8', description: 'Programmatic GEO Direct-Brand SaaS deals & recurring commission hub page', authRequired: false },
      { path: '/[locale]/deals/[niche]/md', method: 'GET', contentType: 'text/markdown; charset=utf-8', description: 'Dual-Read Markdown AI companion for niche SaaS deals pages', authRequired: false },
    ],
  };
}

export function buildCoreMetrics(isVi: boolean) {
  const { BASIC: basic, PREMIUM: premium, ENTERPRISE: enterprise } = TIER_CONFIGS;
  return [
    { label: isVi ? 'Track 1: Cộng Đồng (Apache-2.0 BYOC)' : 'Track 1: Community (Apache-2.0 BYOC)', value: isVi ? '$0 Phí Nền Tảng' : '$0 Platform Fee', sourceNote: isVi ? `1-Key $10 FAL_KEY · 4-Tab /video-studio · ${counts.sophiaCloudMcpTools} công cụ /api/mcp` : `1-Key $10 FAL_KEY · 4-Tab /video-studio · ${counts.sophiaCloudMcpTools} /api/mcp tools` },
    { label: isVi ? 'Cấu hình Workspace (BASIC / PREMIUM)' : 'Workspace Profiles (BASIC / PREMIUM)', value: `${basic.priceDisplay} · ${premium.priceDisplay}`, sourceNote: isVi ? 'Giới hạn kênh & quota nội bộ trong self-hosted workspace' : 'Internal channel & quota profiles in self-hosted workspaces' },
    { label: isVi ? 'Cấu hình Quy Mô (ENTERPRISE)' : 'Scale Profile (ENTERPRISE)', value: enterprise.priceDisplay, sourceNote: `${enterprise.limits.youtubeChannels} workspace channels` },
    { label: isVi ? 'Track 2: Bàn Giao Turnkey & ZAi MCP Key' : 'Track 2: Turnkey Handover & ZAi MCP Key', value: isVi ? 'Hợp Đồng B2B Trọn Gói' : 'Direct B2B Handover Contract', sourceNote: isVi ? `${counts.zaiCliTopCommands} lệnh ZAi CLI · ${counts.dualTotalMcpTools} Dual MCP (${counts.zaiLocalMcpTools} local + ${counts.sophiaCloudMcpTools} cloud)` : `${counts.zaiCliTopCommands} ZAi CLI · ${counts.dualTotalMcpTools} Dual MCP (${counts.zaiLocalMcpTools} local + ${counts.sophiaCloudMcpTools} cloud)` },
  ];
}

export function buildCorePagePayload(
  surface: 'home' | 'pricing' | 'guide' | 'affiliate' | 'status',
  locale: AeoLocale,
): DualReadPagePayload {
  const isVi = locale === 'vi';
  const pathSuffix = surface === 'home' ? '' : `/${surface}`;
  const c = counts;

  return {
    pageKey: `${surface}-${locale}`,
    surface,
    locale,
    canonicalUrl: `${SOPHIA_BASE_URL}/${locale}${pathSuffix}`,
    title: isVi
      ? `Sophia AI Factory — Động Cơ Video AI & Affiliate BYOC (${surface.toUpperCase()})`
      : `Sophia AI Factory — Open-Source BYOC AI Video & Affiliate Engine (${surface.toUpperCase()})`,
    answerFirstSummary: isVi
      ? `Sophia AI Factory là studio video 4K Apache-2.0 BYOC ($0 phí nền tảng, 1-Key $10 FAL_KEY, gói 1-Long + 3-Short ~$${c.pack4kSharedSpineCostUsd}, ${c.sophiaCloudMcpTools} /api/mcp) kèm 5-Layer ZAiKit OS (${c.zaiCliTopCommands} CLI, ${c.dualTotalMcpTools} Dual MCP, /zai-play) trên ${c.verifiedDeepScanDeals} kèo SaaS trực tiếp.`
      : `Sophia AI Factory is an Apache-2.0 BYOC 4K video studio ($0 fee, 1-Key $10 FAL_KEY, ~$${c.pack4kSharedSpineCostUsd} 1-Long + 3-Short pack, HyperFrames 60fps, ${c.sophiaCloudMcpTools} /api/mcp tools) with 5-Layer ZAiKit OS (${c.zaikitManifestEntries} .claude entries, ${c.zaiCliTopCommands} CLI, ${c.dualTotalMcpTools} Dual MCP, /zai-play) across ${c.verifiedDeepScanDeals} direct SaaS deals.`,
    lastVerifiedIso: VERIFIED_ISO_DATE,
    metrics: buildCoreMetrics(isVi),
    comparisonRows: buildCoreComparisonRows(isVi),
    faqs: buildCoreFaqs(isVi),
    howToSteps: buildCoreHowToSteps(isVi),
    telemetryProof: buildEeatTelemetryProof(),
  };
}
