/**
 * Sophia Cloud Sovereign Threat Registry & 12-Locale Compounding EPC Oracle
 *
 * Implements the 2 Sovereign Moat `/api/mcp` tool executors:
 *   1. `executeIssueSovereignLeaseTool` (`sophia_issue_zai_sovereign_lease`)
 *   2. `executeSyncSovereignOracleTool` (`sophia_sync_zai_sovereign_oracle`)
 *
 * Layer: tree (imports seed + sibling tree modules only)
 * @module tree/mcp-video-agent/sovereign-moat/sovereign-threat-and-epc-oracle
 */

import {
  GLOBAL_VIDEO_LANGUAGE_SPECS,
  GLOBAL_VIDEO_LOCALES,
  type GlobalVideoLocale,
} from '@/seed/i18n/global-video-languages';
import { BLOCKED_INTERMEDIARY_NETWORKS } from '@/tree/affiliate/zai-radar/zai-radar-types';
import { ZAI_VERIFIED_DEALS } from '@/tree/affiliate/zai-radar/zai-verified-index';
import {
  SOVEREIGN_LEASE_CAPABILITIES,
  SOVEREIGN_LEASE_ISSUER,
  SOVEREIGN_LEASE_SCHEMA,
  bytesToHex,
  generateSessionHmacKeyB64Url,
  generateSovereignEd25519KeyPairWebCrypto,
  issueEdgeSovereignLeaseToken,
  normalizeKeyMaterialToB64Url,
  sha256Hex,
  type SovereignEd25519KeyPair,
  type SovereignLeaseCapability,
  type SovereignLeasePayload,
  type SovereignLeaseTier,
} from './sovereign-ed25519-edge';
import {
  SOVEREIGN_UPGRADE_URL,
  isSovereignTier,
  type SovereignGateTier,
} from './sovereign-mcp-access-guard';
import {
  IssueSovereignLeaseInputSchema,
  SyncSovereignOracleInputSchema,
  type AnonymousSentinelSignal,
} from './sovereign-oracle-schemas';

export type SovereignToolExecutionResult<T> =
  | { readonly ok: true; readonly data: T }
  | {
      readonly ok: false;
      readonly code: 'INVALID_PARAMS' | 'TIER_UPGRADE_REQUIRED' | 'EXECUTION_ERROR';
      readonly message: string;
      readonly upgradeUrl?: typeof SOVEREIGN_UPGRADE_URL;
    };

export interface IssueSovereignLeaseContext {
  readonly ownerId: string;
  readonly keyId: string;
  readonly tier: SovereignGateTier;
  readonly privateKeyPkcs8PemOrB64Url?: string;
  readonly publicKeySpkiPemOrB64Url?: string;
  readonly requireConfiguredKey?: boolean;
  readonly nowUnixSec?: number;
}

export interface IssuedSovereignLeaseOutput {
  readonly leaseToken: string;
  readonly leaseId: string;
  readonly issuer: typeof SOVEREIGN_LEASE_ISSUER;
  readonly ownerId: string;
  readonly keyId: string;
  readonly tier: SovereignLeaseTier;
  readonly capabilities: readonly SovereignLeaseCapability[];
  readonly issuedAtUnix: number;
  readonly expiresAtUnix: number;
  readonly ttlHours: number;
  readonly keyMode: 'configured_sovereign_key' | 'ephemeral_worker_key';
  readonly publicKeySpkiB64Url: string | null;
  readonly sessionHmacKeyB64Url: string;
  readonly buildAttestationSha256?: string;
  readonly clientVersion?: string;
}

export interface SyncSovereignOracleContext {
  readonly ownerId: string;
  readonly keyId?: string;
  readonly tier: SovereignGateTier;
  readonly nowUnixSec?: number;
}

export type SovereignThreatSeverity = 'low' | 'medium' | 'high' | 'critical';

export type SovereignThreatCategory =
  | 'intermediary_redirect_trap'
  | 'cross_subdomain_oauth_drop'
  | 'safari_itp_7day_cap'
  | 'predatory_inactivity_forfeiture'
  | 'sentinel_community_warning';

export interface SovereignThreatAdvisory {
  readonly domain: string;
  readonly severity: SovereignThreatSeverity;
  readonly threatCategory: SovereignThreatCategory;
  readonly title: string;
  readonly mitigation: string;
  readonly verifiedDealSlug: string | null;
  readonly requiresPartnerCouponLock: boolean;
  readonly effectiveIosCookieDays: number | null;
  readonly sentinelSignalCount: number;
}

export type RecommendedBridgeMode =
  | 'pinned_comment_vanity_coupon'
  | 'bio_link_direct_trial'
  | 'dual_coupon_and_qr_toast';

export interface LocaleEpcHookPrior {
  readonly locale: GlobalVideoLocale;
  readonly nativeName: string;
  readonly nicheCategory: string;
  readonly priorMeanEpcUsd: number;
  readonly ucb1ConfidenceWeight: number;
  readonly recommendedWinningArchetype: string;
  readonly optimalHookWordRange: { readonly min: number; readonly max: number };
  readonly recommendedBridgeMode: RecommendedBridgeMode;
  readonly nativeSpokenLinkPhrase: string;
}

export interface SyncSovereignOracleOutput {
  readonly oracleVersion: 'sophia.sovereign_oracle.v1';
  readonly generatedAtIso: string;
  readonly ownerId: string;
  readonly tier: SovereignLeaseTier;
  readonly verifiedDirectDealsCount: number;
  readonly blockedIntermediaryNetworks: readonly string[];
  readonly threatAdvisories: readonly SovereignThreatAdvisory[];
  readonly sentinelSignalsIngested: number;
  readonly primaryLocalePrior: LocaleEpcHookPrior;
  readonly globalLocalePriors: readonly LocaleEpcHookPrior[];
  readonly oracleSignatureSha256: string;
}

interface StaticThreatPattern {
  readonly domainFragment: string;
  readonly severity: SovereignThreatSeverity;
  readonly threatCategory: SovereignThreatCategory;
  readonly title: string;
  readonly mitigation: string;
  readonly requiresPartnerCouponLock: boolean;
  readonly effectiveIosCookieDays: number | null;
}

const INTERMEDIARY_DOMAIN_LABEL_SET: ReadonlySet<string> = new Set([
  ...BLOCKED_INTERMEDIARY_NETWORKS,
  'awin1',
  'commissionjunction',
  'flexoffers',
  'tradedoubler',
  'linkshare',
  'pepperjam',
]);

const CURATED_THREAT_PATTERNS: readonly StaticThreatPattern[] = [
  {
    domainFragment: 'jasper.ai',
    severity: 'medium',
    threatCategory: 'safari_itp_7day_cap',
    title: '7-day free trial intersects Safari ITP 7-day JS cookie eviction window',
    mitigation: 'Enforce vanity coupon COPY25 in pinned comment + lower-third toast so iOS buyers still attribute after Day 7.',
    requiresPartnerCouponLock: true,
    effectiveIosCookieDays: 7,
  },
  {
    domainFragment: 'lemlist.com',
    severity: 'high',
    threatCategory: 'cross_subdomain_oauth_drop',
    title: 'www -> app.lemlist.com OAuth signup flow can drop third-party referral cookies',
    mitigation: 'Pair direct FirstPromoter link with partner-bound coupon LEM25 and instruct viewers to apply coupon at checkout.',
    requiresPartnerCouponLock: true,
    effectiveIosCookieDays: 7,
  },
  {
    domainFragment: 'pictory.ai',
    severity: 'medium',
    threatCategory: 'safari_itp_7day_cap',
    title: '14-day free trial exceeds Safari ITP 7-day client-side cookie ceiling',
    mitigation: 'Lead with partner-bound vanity coupon PIC50 and drive immediate trial-to-paid upgrade demo.',
    requiresPartnerCouponLock: true,
    effectiveIosCookieDays: 7,
  },
  {
    domainFragment: 'kinsta.com',
    severity: 'medium',
    threatCategory: 'predatory_inactivity_forfeiture',
    title: 'High-ticket hosting programs periodically enforce quarterly referral activity clauses',
    mitigation: 'Maintain steady monthly Shorts cadence and reconcile vendor portal monthly via sophia_zai_reconcile_direct_usd.',
    requiresPartnerCouponLock: false,
    effectiveIosCookieDays: 7,
  },
];

interface LocalePriorSeed {
  readonly baseEpcUsd: number;
  readonly ucb1Weight: number;
  readonly archetype: string;
  readonly hookMinWords: number;
  readonly hookMaxWords: number;
  readonly bridgeMode: RecommendedBridgeMode;
}

const LOCALE_EPC_PRIORS: Readonly<Record<GlobalVideoLocale, LocalePriorSeed>> = {
  en: { baseEpcUsd: 2.85, ucb1Weight: 0.94, archetype: 'price_switch_live_ui_proof', hookMinWords: 6, hookMaxWords: 14, bridgeMode: 'pinned_comment_vanity_coupon' },
  de: { baseEpcUsd: 2.55, ucb1Weight: 0.91, archetype: 'benchmark_roi_calculator', hookMinWords: 6, hookMaxWords: 13, bridgeMode: 'bio_link_direct_trial' },
  ja: { baseEpcUsd: 2.40, ucb1Weight: 0.89, archetype: 'step_by_step_workflow_proof', hookMinWords: 5, hookMaxWords: 12, bridgeMode: 'dual_coupon_and_qr_toast' },
  fr: { baseEpcUsd: 2.15, ucb1Weight: 0.88, archetype: 'before_after_time_saved', hookMinWords: 6, hookMaxWords: 14, bridgeMode: 'pinned_comment_vanity_coupon' },
  ko: { baseEpcUsd: 2.10, ucb1Weight: 0.87, archetype: 'fast_cut_ui_speedrun', hookMinWords: 5, hookMaxWords: 11, bridgeMode: 'dual_coupon_and_qr_toast' },
  zh: { baseEpcUsd: 1.95, ucb1Weight: 0.86, archetype: 'zero_risk_trial_comparison', hookMinWords: 5, hookMaxWords: 12, bridgeMode: 'dual_coupon_and_qr_toast' },
  es: { baseEpcUsd: 1.65, ucb1Weight: 0.85, archetype: 'founder_handheld_pain_hook', hookMinWords: 7, hookMaxWords: 15, bridgeMode: 'pinned_comment_vanity_coupon' },
  pt: { baseEpcUsd: 1.55, ucb1Weight: 0.84, archetype: 'founder_handheld_pain_hook', hookMinWords: 7, hookMaxWords: 15, bridgeMode: 'pinned_comment_vanity_coupon' },
  vi: { baseEpcUsd: 1.35, ucb1Weight: 0.88, archetype: 'side_by_side_cost_killer', hookMinWords: 7, hookMaxWords: 16, bridgeMode: 'pinned_comment_vanity_coupon' },
  th: { baseEpcUsd: 1.25, ucb1Weight: 0.82, archetype: 'live_demo_one_click_result', hookMinWords: 5, hookMaxWords: 12, bridgeMode: 'dual_coupon_and_qr_toast' },
  id: { baseEpcUsd: 1.10, ucb1Weight: 0.81, archetype: 'budget_saas_hack_demo', hookMinWords: 6, hookMaxWords: 14, bridgeMode: 'pinned_comment_vanity_coupon' },
  hi: { baseEpcUsd: 0.95, ucb1Weight: 0.80, archetype: 'agency_client_delivery_proof', hookMinWords: 6, hookMaxWords: 14, bridgeMode: 'bio_link_direct_trial' },
};

const NICHE_MULTIPLIERS: Readonly<Record<string, number>> = {
  ai_video: 1.28,
  seo: 1.18,
  b2b_outreach: 1.24,
  design: 1.12,
  creator_tools: 1.15,
  hosting: 1.08,
  general_saas: 1.0,
};

let cachedEphemeralKeyPair: SovereignEd25519KeyPair | null = null;

async function getOrCreateEphemeralKeyPair(): Promise<SovereignEd25519KeyPair> {
  if (!cachedEphemeralKeyPair) {
    cachedEphemeralKeyPair = await generateSovereignEd25519KeyPairWebCrypto();
  }
  return cachedEphemeralKeyPair;
}

function normalizeDomain(raw: string): string {
  const withoutScheme = raw.trim().toLowerCase().replace(/^https?:\/\//, '');
  const authority = withoutScheme.split(/[/?#]/)[0] ?? '';
  const withoutUserinfo = authority.includes('@')
    ? authority.slice(authority.lastIndexOf('@') + 1)
    : authority;
  const hostOnly = withoutUserinfo
    .replace(/:\d+$/, '')
    .replace(/^www\./, '')
    .replace(/\.+$/, '');
  if (!hostOnly || !/^[a-z0-9.-]+$/.test(hostOnly) || !hostOnly.includes('.')) {
    return '';
  }
  return hostOnly;
}

function randomHexBytes(byteCount: number): string {
  const buf = new Uint8Array(byteCount);
  globalThis.crypto.getRandomValues(buf);
  return bytesToHex(buf);
}

function resolveNicheMultiplier(nicheCategory: string | undefined): {
  readonly normalizedNiche: string;
  readonly multiplier: number;
} {
  if (!nicheCategory) {
    return { normalizedNiche: 'general_saas', multiplier: 1.0 };
  }
  const key = nicheCategory.trim().toLowerCase().replace(/[\s-]+/g, '_');
  const multiplier = NICHE_MULTIPLIERS[key] ?? 1.05;
  return { normalizedNiche: key || 'general_saas', multiplier };
}

function buildThreatAdvisoriesForDomain(
  domain: string,
  signalsForDomain: readonly AnonymousSentinelSignal[],
): SovereignThreatAdvisory[] {
  const advisories: SovereignThreatAdvisory[] = [];
  const matchedDeal = ZAI_VERIFIED_DEALS.find(
    (deal) => deal.domain.toLowerCase() === domain || domain.endsWith(`.${deal.domain.toLowerCase()}`),
  );
  const verifiedDealSlug = matchedDeal?.slug ?? null;

  const domainLabels = domain.split('.');
  const matchedIntermediary = domainLabels.find((label) =>
    INTERMEDIARY_DOMAIN_LABEL_SET.has(label),
  );
  if (matchedIntermediary) {
    advisories.push({
      domain,
      severity: 'critical',
      threatCategory: 'intermediary_redirect_trap',
      title: `Blocked intermediary marketplace domain detected (${matchedIntermediary})`,
      mitigation: 'Hard-reject intermediary redirects. Route exclusively to Direct-Brand SaaS programs (direct, firstpromoter, rewardful, tolt, promotekit).',
      verifiedDealSlug: null,
      requiresPartnerCouponLock: false,
      effectiveIosCookieDays: 0,
      sentinelSignalCount: signalsForDomain.length,
    });
  }

  for (const pattern of CURATED_THREAT_PATTERNS) {
    if (domain === pattern.domainFragment || domain.endsWith(`.${pattern.domainFragment}`)) {
      advisories.push({
        domain,
        severity: pattern.severity,
        threatCategory: pattern.threatCategory,
        title: pattern.title,
        mitigation: pattern.mitigation,
        verifiedDealSlug,
        requiresPartnerCouponLock: pattern.requiresPartnerCouponLock,
        effectiveIosCookieDays: pattern.effectiveIosCookieDays,
        sentinelSignalCount: signalsForDomain.length,
      });
    }
  }

  if (
    matchedDeal &&
    matchedDeal.freeTrialDays >= 7 &&
    !advisories.some((item) => item.threatCategory === 'safari_itp_7day_cap')
  ) {
    advisories.push({
      domain,
      severity: 'medium',
      threatCategory: 'safari_itp_7day_cap',
      title: `${matchedDeal.brandName} ${matchedDeal.freeTrialDays}-day free trial exceeds Safari ITP 7-day cookie ceiling`,
      mitigation: `Lock attribution with partner-bound vanity coupon ${matchedDeal.recommendedVanityCoupon} in pinned comment and video toast.`,
      verifiedDealSlug,
      requiresPartnerCouponLock: true,
      effectiveIosCookieDays: 7,
      sentinelSignalCount: signalsForDomain.length,
    });
  }

  if (signalsForDomain.length > 0) {
    const signalTypes = Array.from(new Set(signalsForDomain.map((s) => s.signalType)));
    const hasShavingOrCut =
      signalTypes.includes('shaving_suspected') || signalTypes.includes('commission_cut');
    const hasCrossSubdomain = signalTypes.includes('cross_subdomain_drop');
    advisories.push({
      domain,
      severity: hasShavingOrCut ? 'high' : 'medium',
      threatCategory: hasCrossSubdomain
        ? 'cross_subdomain_oauth_drop'
        : 'sentinel_community_warning',
      title: `Anonymous Sentinel reported ${signalTypes.join(', ')} on ${domain}`,
      mitigation: hasCrossSubdomain
        ? 'Enforce partner-bound vanity coupon lock to bypass www -> app OAuth cookie drop and verify payout ledger monthly.'
        : 'Audit portal conversions via sophia_zai_reconcile_direct_usd and shift spend if variance exceeds 15%.',
      verifiedDealSlug,
      requiresPartnerCouponLock: hasCrossSubdomain || hasShavingOrCut,
      effectiveIosCookieDays: signalTypes.includes('cookie_shortened') ? 7 : null,
      sentinelSignalCount: signalsForDomain.length,
    });
  }

  return advisories;
}

export async function executeIssueSovereignLeaseTool(
  rawArgs: unknown,
  context: IssueSovereignLeaseContext,
): Promise<SovereignToolExecutionResult<IssuedSovereignLeaseOutput>> {
  const parsed = IssueSovereignLeaseInputSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return {
      ok: false,
      code: 'INVALID_PARAMS',
      message: parsed.error.issues[0]?.message ?? 'Invalid sophia_issue_zai_sovereign_lease parameters.',
    };
  }

  if (!isSovereignTier(context.tier)) {
    return {
      ok: false,
      code: 'TIER_UPGRADE_REQUIRED',
      upgradeUrl: SOVEREIGN_UPGRADE_URL,
      message: `sophia_issue_zai_sovereign_lease requires ENTERPRISE or MASTER tier (current: ${context.tier}).`,
    };
  }

  try {
    const nowUnixSec = context.nowUnixSec ?? Math.floor(Date.now() / 1000);
    const ttlHours = parsed.data.requestedTtlHours;
    const expiresAtUnix = nowUnixSec + ttlHours * 3600;
    const ownerSlug = context.ownerId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12) || 'tenant';
    const leaseId = `lease_${ownerSlug}_${nowUnixSec}_${randomHexBytes(4)}`;
    const sessionHmacKeyB64Url = generateSessionHmacKeyB64Url();

    const configuredPrivateKey = context.privateKeyPkcs8PemOrB64Url?.trim() ?? '';
    let signingPrivateKey: string;
    let publicKeySpkiB64Url: string | null;
    let keyMode: 'configured_sovereign_key' | 'ephemeral_worker_key';

    if (configuredPrivateKey.length > 0) {
      signingPrivateKey = configuredPrivateKey;
      const rawPub = context.publicKeySpkiPemOrB64Url?.trim() ?? '';
      publicKeySpkiB64Url = rawPub.length > 0 ? normalizeKeyMaterialToB64Url(rawPub) : null;
      keyMode = 'configured_sovereign_key';
    } else if (context.requireConfiguredKey === true) {
      return {
        ok: false,
        code: 'EXECUTION_ERROR',
        message: 'Configured Ed25519 Sovereign signing key is required but missing.',
      };
    } else {
      const ephemeral = await getOrCreateEphemeralKeyPair();
      signingPrivateKey = ephemeral.privateKeyPkcs8B64Url;
      publicKeySpkiB64Url = ephemeral.publicKeySpkiB64Url;
      keyMode = 'ephemeral_worker_key';
    }

    const payload: SovereignLeasePayload = {
      schema: SOVEREIGN_LEASE_SCHEMA,
      leaseId,
      issuer: SOVEREIGN_LEASE_ISSUER,
      ownerId: context.ownerId,
      keyId: context.keyId,
      tier: context.tier,
      capabilities: [...SOVEREIGN_LEASE_CAPABILITIES],
      issuedAtUnix: nowUnixSec,
      expiresAtUnix,
      ...(parsed.data.buildAttestationSha256
        ? { buildAttestationSha256: parsed.data.buildAttestationSha256.toLowerCase() }
        : {}),
      sessionHmacKeyB64Url,
    };

    const leaseToken = await issueEdgeSovereignLeaseToken(payload, signingPrivateKey);

    return {
      ok: true,
      data: {
        leaseToken,
        leaseId,
        issuer: SOVEREIGN_LEASE_ISSUER,
        ownerId: context.ownerId,
        keyId: context.keyId,
        tier: context.tier,
        capabilities: payload.capabilities,
        issuedAtUnix: nowUnixSec,
        expiresAtUnix,
        ttlHours,
        keyMode,
        publicKeySpkiB64Url,
        sessionHmacKeyB64Url,
        ...(payload.buildAttestationSha256
          ? { buildAttestationSha256: payload.buildAttestationSha256 }
          : {}),
        ...(parsed.data.clientVersion ? { clientVersion: parsed.data.clientVersion } : {}),
      },
    };
  } catch (err) {
    return {
      ok: false,
      code: 'EXECUTION_ERROR',
      message: err instanceof Error ? err.message : 'Failed to issue Sovereign Ed25519 lease.',
    };
  }
}

export async function executeSyncSovereignOracleTool(
  rawArgs: unknown,
  context: SyncSovereignOracleContext,
): Promise<SovereignToolExecutionResult<SyncSovereignOracleOutput>> {
  const parsed = SyncSovereignOracleInputSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return {
      ok: false,
      code: 'INVALID_PARAMS',
      message: parsed.error.issues[0]?.message ?? 'Invalid sophia_sync_zai_sovereign_oracle parameters.',
    };
  }

  if (!isSovereignTier(context.tier)) {
    return {
      ok: false,
      code: 'TIER_UPGRADE_REQUIRED',
      upgradeUrl: SOVEREIGN_UPGRADE_URL,
      message: `sophia_sync_zai_sovereign_oracle requires ENTERPRISE or MASTER tier (current: ${context.tier}).`,
    };
  }

  const nowUnixSec = context.nowUnixSec ?? Math.floor(Date.now() / 1000);
  if (!Number.isFinite(nowUnixSec) || nowUnixSec <= 0) {
    return {
      ok: false,
      code: 'INVALID_PARAMS',
      message: 'nowUnixSec must be a positive finite Unix timestamp.',
    };
  }
  const generatedAtIso = new Date(nowUnixSec * 1000).toISOString();

  const signalsByDomain = new Map<string, AnonymousSentinelSignal[]>();
  let sentinelSignalsIngested = 0;
  for (const signal of parsed.data.anonymousSentinelSignals) {
    const normalized = normalizeDomain(signal.domain);
    if (!normalized) continue;
    const bucket = signalsByDomain.get(normalized) ?? [];
    bucket.push(signal);
    signalsByDomain.set(normalized, bucket);
    sentinelSignalsIngested += 1;
  }

  const candidateDomains = new Set<string>();
  for (const rawDomain of parsed.data.domains) {
    const normalized = normalizeDomain(rawDomain);
    if (normalized) candidateDomains.add(normalized);
  }
  for (const domain of signalsByDomain.keys()) {
    candidateDomains.add(domain);
  }
  if (candidateDomains.size === 0) {
    for (const pattern of CURATED_THREAT_PATTERNS) {
      candidateDomains.add(pattern.domainFragment);
    }
  }

  const threatAdvisories: SovereignThreatAdvisory[] = [];
  for (const domain of candidateDomains) {
    const domainSignals = signalsByDomain.get(domain) ?? [];
    threatAdvisories.push(...buildThreatAdvisoriesForDomain(domain, domainSignals));
  }

  const { normalizedNiche, multiplier } = resolveNicheMultiplier(parsed.data.nicheCategory);
  const globalLocalePriors: LocaleEpcHookPrior[] = GLOBAL_VIDEO_LOCALES.map((locale) => {
    const spec = GLOBAL_VIDEO_LANGUAGE_SPECS[locale];
    const seed = LOCALE_EPC_PRIORS[locale];
    return {
      locale,
      nativeName: spec.nativeName,
      nicheCategory: normalizedNiche,
      priorMeanEpcUsd: Number((seed.baseEpcUsd * multiplier).toFixed(2)),
      ucb1ConfidenceWeight: seed.ucb1Weight,
      recommendedWinningArchetype: seed.archetype,
      optimalHookWordRange: { min: seed.hookMinWords, max: seed.hookMaxWords },
      recommendedBridgeMode: seed.bridgeMode,
      nativeSpokenLinkPhrase: spec.spokenLinkPhrase,
    };
  });

  const primaryLocalePrior =
    globalLocalePriors.find((item) => item.locale === parsed.data.locale) ?? globalLocalePriors[0]!;

  const unsignedSnapshot = {
    oracleVersion: 'sophia.sovereign_oracle.v1' as const,
    generatedAtIso,
    ownerId: context.ownerId,
    tier: context.tier,
    verifiedDirectDealsCount: ZAI_VERIFIED_DEALS.length,
    blockedIntermediaryNetworks: [...BLOCKED_INTERMEDIARY_NETWORKS],
    threatAdvisories,
    sentinelSignalsIngested,
    primaryLocalePrior,
    globalLocalePriors,
  };

  const oracleSignatureSha256 = await sha256Hex(JSON.stringify(unsignedSnapshot));

  return {
    ok: true,
    data: {
      ...unsignedSnapshot,
      oracleSignatureSha256,
    },
  };
}
