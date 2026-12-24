/**
 * ZAi Multi-Tenant BYOK SaaS Deal Radar — Barrel Export
 *
 * Layer: tree/affiliate/zai-radar
 * @module tree/affiliate/zai-radar
 */

export {
  BLOCKED_INTERMEDIARY_NETWORKS,
  DIRECT_BRAND_SAAS_NETWORKS,
  ZAI_SAFETY_SHIELD_CEILING_PCT,
  isBlockedIntermediaryMarketplace,
  isDirectBrandSaasSettlement,
} from './zai-radar-types';

export type {
  ZaiBlockedIntermediaryNetworkSlug,
  ZaiDecisionBand,
  ZaiDirectBrandNetworkSlug,
  ZaiDomainProbeResult,
  ZaiEmpiricalStats,
  ZaiEvidenceHookPack,
  ZaiFingerprintState,
  ZaiNetworkSlug,
  ZaiPayoutCustodyMode,
  ZaiProbeStopCode,
  ZaiRadarDeal,
  ZaiRecommendedProbeTier,
  ZaiSafetyShieldReport,
  ZaiSettlementModel,
  ZaiTenantCrmEntry,
  ZaiTenantCrmStatus,
} from './zai-radar-types';

export type {
  ZaiEconomicsInput,
  ZaiEconomicsOutput,
  ZaiFingerprintDetection,
  ZaiHookPackInput,
  ZaiNetworkSignature,
  ZaiSignatureKind,
} from './zai-economics-engine';

export {
  ZAI_NETWORK_SIGNATURES,
  buildEvidenceHookPack,
  computeBreakEvenViews4Beat,
  computeRigorousDealEconomics,
  detectNetworkAndFingerprint,
} from './zai-economics-engine';

export { ZAI_VERIFIED_DEALS, findVerifiedZaiDeal } from './zai-verified-index';

export {
  detectAntiBotChallenge,
  isRobotsDisallowed,
  normalizeSaasDomainInput,
  probeSaasDomainEdgeSafe,
  scoreProbedDeal,
} from './zai-domain-probe';

export {
  ZAI_CRM_MAX_ENTRIES,
  ZAI_CRM_NAMESPACE,
  ZAI_DISMISSED_MAX_DOMAINS,
  ZAI_DISMISSED_NAMESPACE,
  ZAI_DOMAIN_CACHE_TTL_MS,
  ZAI_GLOBAL_CACHE_TENANT_ID,
  dismissTenantZaiDomain,
  getCachedZaiDomainProbe,
  listTenantDismissedZaiDomains,
  listTenantZaiCrmEntries,
  normalizeDismissedDomain,
  restoreTenantDismissedZaiDomain,
  setCachedZaiDomainProbe,
  upsertTenantZaiCrmEntry,
} from './zai-tenant-store';
