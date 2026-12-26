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
  createSafePublicRedirectFollower,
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

export {
  ZAI_MASTER_347_CATALOG,
  ZAI_MASTER_347_COHORT_COUNTS,
  ZAI_MASTER_347_INITIAL_DRIFT_EVENTS,
  computeMaster347BucketCounts,
  findMaster347CatalogItem,
  sanitizeMasterBrandPortalUrl,
  toZaiRadarDealFromMasterItem,
} from './zai-master-347-catalog';

export type {
  ZaiMaster347CatalogItem,
  ZaiMasterAuditBucket,
  ZaiMasterSourceSheet,
  ZaiPolicyChangeDetectedBy,
  ZaiPolicyChangeHistoryEvent,
  ZaiPolicyChangeVerdict,
} from './zai-master-347-catalog';

export {
  ZAI_MASTER_347_LIVE_OVERLAY_NAMESPACE,
  ZAI_MASTER_347_POLICY_HISTORY_NAMESPACE,
  ZAI_MASTER_347_SWEEP_CURSOR_NAMESPACE,
  ZAI_POLICY_HISTORY_MAX_EVENTS,
  buildPrioritySweepQueue,
  buildReauditCandidateUrls,
  getHydratedMaster347Catalog,
  ingestExternalPolicyHistoryEvents,
  loadMaster347LiveOverlays,
  loadMaster347PolicyHistory,
  loadMaster347SweepCursor,
  reauditMasterCatalogDomain,
  runRolling347PolicyReverifySweep,
} from './zai-policy-history-ledger';

export type {
  HydratedMaster347Catalog,
  ReauditMasterDomainResult,
  Rolling347SweepResult,
  ZaiMaster347LiveOverlay,
  ZaiMaster347SweepCursor,
} from './zai-policy-history-ledger';
