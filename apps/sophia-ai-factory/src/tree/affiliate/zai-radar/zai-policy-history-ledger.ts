/**
 * ZAi MASTER 347 Zero-Migration D1 Policy Change History Ledger & Rolling Re-Verifier
 *
 * Persists live overlay terms, immutable policy-change history events, and
 * rolling sweep cursor in the existing `tenant_settings` table under
 * `tenant_id = '__global_zai_cache__'` (zero D1 schema migrations).
 *
 * Layer: tree/affiliate/zai-radar
 * @module tree/affiliate/zai-radar/zai-policy-history-ledger
 */

import type { D1Database } from '@/seed/db/client';
import type { fetchRejectRedirects } from '@/seed/security/fetch-reject-redirects';
import {
  isBlockedIntermediaryMarketplace,
  type ZaiDecisionBand,
  type ZaiRadarDeal,
} from './zai-radar-types';
import { probeSaasDomainEdgeSafe } from './zai-domain-probe';
import { ZAI_GLOBAL_CACHE_TENANT_ID } from './zai-tenant-store';
import {
  ZAI_MASTER_347_CATALOG,
  ZAI_MASTER_347_INITIAL_DRIFT_EVENTS,
  computeMaster347BucketCounts,
  findMaster347CatalogItem,
  sanitizeMasterBrandPortalUrl,
  type ZaiMaster347CatalogItem,
  type ZaiMasterAuditBucket,
  type ZaiPolicyChangeDetectedBy,
  type ZaiPolicyChangeHistoryEvent,
  type ZaiPolicyChangeVerdict,
} from './zai-master-347-catalog';

export const ZAI_MASTER_347_LIVE_OVERLAY_NAMESPACE = 'zai_master_347_live_overlay_v1';
export const ZAI_MASTER_347_POLICY_HISTORY_NAMESPACE = 'zai_master_347_policy_history_v1';
export const ZAI_MASTER_347_SWEEP_CURSOR_NAMESPACE = 'zai_master_347_sweep_cursor_v1';
export const ZAI_POLICY_HISTORY_MAX_EVENTS = 500;

export interface ZaiMaster347LiveOverlay {
  readonly domain: string;
  readonly lastVerifiedAtIso: string;
  readonly commissionRatePct: number | null;
  readonly cookieDays: number | null;
  readonly decision: ZaiDecisionBand;
  readonly auditBucket: ZaiMasterAuditBucket;
  readonly platform: string;
  readonly commissionSummary: string;
  readonly hasPolicyDrift: boolean;
  readonly driftSummary: string | null;
  readonly evidenceUrl: string;
  readonly evidenceSha256: string | null;
}

export interface ZaiMaster347SweepCursor {
  readonly nextIndex: number;
  readonly lastSweepAtIso: string | null;
}

export interface HydratedMaster347Catalog {
  readonly items: readonly ZaiMaster347CatalogItem[];
  readonly policyHistory: readonly ZaiPolicyChangeHistoryEvent[];
  readonly liveOverlays: Readonly<Record<string, ZaiMaster347LiveOverlay>>;
  readonly lastSweepAtIso: string | null;
  readonly bucketCounts: Readonly<Record<ZaiMasterAuditBucket, number>>;
}

export type ReauditMasterDomainResult =
  | {
      readonly ok: true;
      readonly updatedItem: ZaiMaster347CatalogItem;
      readonly changed: boolean;
      readonly newEvent: ZaiPolicyChangeHistoryEvent | null;
      readonly policyHistoryForDomain: readonly ZaiPolicyChangeHistoryEvent[];
    }
  | {
      readonly ok: false;
      readonly code: string;
      readonly message: string;
    };

export interface Rolling347SweepResult {
  readonly sweptCount: number;
  readonly changedCount: number;
  readonly cursorNextIndex: number;
  readonly lastSweepAtIso: string;
  readonly newEvents: readonly ZaiPolicyChangeHistoryEvent[];
}

interface LiveOverlayEnvelope {
  readonly overlays: Record<string, ZaiMaster347LiveOverlay>;
}

interface PolicyHistoryEnvelope {
  readonly events: ZaiPolicyChangeHistoryEvent[];
}

function normalizeDomainKey(raw: string): string {
  return (
    raw
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .split(/[/?#]/)[0] ?? ''
  );
}

async function readGlobalSettingJson<T>(
  db: D1Database | null,
  namespace: string,
): Promise<T | null> {
  if (!db) return null;
  try {
    const row = await db
      .prepare('SELECT value FROM tenant_settings WHERE tenant_id = ? AND namespace = ? LIMIT 1')
      .bind(ZAI_GLOBAL_CACHE_TENANT_ID, namespace)
      .first<{ value?: string | null }>();
    if (!row?.value) return null;
    return JSON.parse(row.value) as T;
  } catch {
    return null;
  }
}

async function writeGlobalSettingJson(
  db: D1Database | null,
  namespace: string,
  payload: unknown,
): Promise<void> {
  if (!db) return;
  await db
    .prepare(
      `INSERT INTO tenant_settings (id, tenant_id, namespace, value, schema_version, updated_at)
       VALUES (?, ?, ?, ?, 1, CURRENT_TIMESTAMP)
       ON CONFLICT(tenant_id, namespace) DO UPDATE SET
         value = excluded.value,
         updated_at = CURRENT_TIMESTAMP`,
    )
    .bind(crypto.randomUUID(), ZAI_GLOBAL_CACHE_TENANT_ID, namespace, JSON.stringify(payload))
    .run();
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function loadMaster347LiveOverlays(
  db: D1Database | null,
): Promise<Record<string, ZaiMaster347LiveOverlay>> {
  const parsed = await readGlobalSettingJson<Partial<LiveOverlayEnvelope>>(
    db,
    ZAI_MASTER_347_LIVE_OVERLAY_NAMESPACE,
  );
  if (!parsed || typeof parsed.overlays !== 'object' || parsed.overlays === null) {
    return {};
  }
  const result: Record<string, ZaiMaster347LiveOverlay> = {};
  for (const [key, val] of Object.entries(parsed.overlays)) {
    if (val && typeof val.domain === 'string' && typeof val.lastVerifiedAtIso === 'string') {
      result[normalizeDomainKey(key)] = val;
    }
  }
  return result;
}

async function loadPersistedPolicyHistoryEvents(
  db: D1Database | null,
): Promise<ZaiPolicyChangeHistoryEvent[]> {
  const parsed = await readGlobalSettingJson<Partial<PolicyHistoryEnvelope>>(
    db,
    ZAI_MASTER_347_POLICY_HISTORY_NAMESPACE,
  );
  if (!parsed || !Array.isArray(parsed.events)) return [];
  return parsed.events.filter(
    (evt): evt is ZaiPolicyChangeHistoryEvent =>
      Boolean(
        evt &&
          typeof evt.dedupeKey === 'string' &&
          typeof evt.domain === 'string' &&
          typeof evt.detectedAtIso === 'string',
      ),
  );
}

function mergeAndSortPolicyHistory(
  persisted: readonly ZaiPolicyChangeHistoryEvent[],
): ZaiPolicyChangeHistoryEvent[] {
  const byDedupe = new Map<string, ZaiPolicyChangeHistoryEvent>();
  for (const initEvt of ZAI_MASTER_347_INITIAL_DRIFT_EVENTS) {
    byDedupe.set(initEvt.dedupeKey, initEvt);
  }
  for (const liveEvt of persisted) {
    byDedupe.set(liveEvt.dedupeKey, liveEvt);
  }
  return Array.from(byDedupe.values())
    .sort((a, b) => {
      const cmp = b.detectedAtIso.localeCompare(a.detectedAtIso);
      return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
    })
    .slice(0, ZAI_POLICY_HISTORY_MAX_EVENTS);
}

export async function loadMaster347PolicyHistory(
  db: D1Database | null,
): Promise<readonly ZaiPolicyChangeHistoryEvent[]> {
  const persisted = await loadPersistedPolicyHistoryEvents(db);
  return mergeAndSortPolicyHistory(persisted);
}

export async function loadMaster347SweepCursor(
  db: D1Database | null,
): Promise<ZaiMaster347SweepCursor> {
  const parsed = await readGlobalSettingJson<Partial<ZaiMaster347SweepCursor>>(
    db,
    ZAI_MASTER_347_SWEEP_CURSOR_NAMESPACE,
  );
  const nextIndex =
    typeof parsed?.nextIndex === 'number' && Number.isFinite(parsed.nextIndex) && parsed.nextIndex >= 0
      ? Math.floor(parsed.nextIndex)
      : 0;
  const lastSweepAtIso =
    typeof parsed?.lastSweepAtIso === 'string' ? parsed.lastSweepAtIso : null;
  return { nextIndex, lastSweepAtIso };
}

function applyOverlayToItem(
  item: ZaiMaster347CatalogItem,
  overlay: ZaiMaster347LiveOverlay | undefined,
): ZaiMaster347CatalogItem {
  if (!overlay) return item;
  return {
    ...item,
    lastVerifiedAtIso: overlay.lastVerifiedAtIso,
    commissionRatePct: overlay.commissionRatePct,
    cookieDays: overlay.cookieDays,
    decision: overlay.decision,
    auditBucket: overlay.auditBucket,
    platform: overlay.platform,
    commissionSummary: overlay.commissionSummary,
    hasPolicyDrift: overlay.hasPolicyDrift,
    driftSummary: overlay.driftSummary,
    evidenceUrl: overlay.evidenceUrl,
    evidenceSha256: overlay.evidenceSha256,
  };
}

export async function getHydratedMaster347Catalog(
  db: D1Database | null,
): Promise<HydratedMaster347Catalog> {
  const [liveOverlays, persistedEvents, cursor] = await Promise.all([
    loadMaster347LiveOverlays(db),
    loadPersistedPolicyHistoryEvents(db),
    loadMaster347SweepCursor(db),
  ]);

  const items = ZAI_MASTER_347_CATALOG.map((item) =>
    applyOverlayToItem(item, liveOverlays[normalizeDomainKey(item.domain)]),
  );
  const policyHistory = mergeAndSortPolicyHistory(persistedEvents);
  const bucketCounts = computeMaster347BucketCounts(items);

  return {
    items,
    policyHistory,
    liveOverlays,
    lastSweepAtIso: cursor.lastSweepAtIso,
    bucketCounts,
  };
}

export async function ingestExternalPolicyHistoryEvents(
  db: D1Database | null,
  incomingEvents: readonly ZaiPolicyChangeHistoryEvent[],
  incomingOverlays?: readonly ZaiMaster347LiveOverlay[],
): Promise<{
  readonly ingestedCount: number;
  readonly skippedDuplicates: number;
  readonly totalEvents: number;
}> {
  const existingPersisted = await loadPersistedPolicyHistoryEvents(db);
  const knownKeys = new Set<string>([
    ...ZAI_MASTER_347_INITIAL_DRIFT_EVENTS.map((e) => e.dedupeKey),
    ...existingPersisted.map((e) => e.dedupeKey),
  ]);

  let ingestedCount = 0;
  let skippedDuplicates = 0;
  const nextPersisted = [...existingPersisted];

  for (const evt of incomingEvents) {
    if (!evt.dedupeKey || knownKeys.has(evt.dedupeKey)) {
      skippedDuplicates += 1;
      continue;
    }
    knownKeys.add(evt.dedupeKey);
    nextPersisted.push(evt);
    ingestedCount += 1;
  }

  const trimmedPersisted = nextPersisted
    .sort((a, b) => b.detectedAtIso.localeCompare(a.detectedAtIso))
    .slice(0, ZAI_POLICY_HISTORY_MAX_EVENTS);

  if (db && ingestedCount > 0) {
    await writeGlobalSettingJson(db, ZAI_MASTER_347_POLICY_HISTORY_NAMESPACE, {
      events: trimmedPersisted,
    } satisfies PolicyHistoryEnvelope);
  }

  if (db && incomingOverlays && incomingOverlays.length > 0) {
    const currentOverlays = await loadMaster347LiveOverlays(db);
    for (const overlay of incomingOverlays) {
      const key = normalizeDomainKey(overlay.domain);
      if (key) currentOverlays[key] = overlay;
    }
    await writeGlobalSettingJson(db, ZAI_MASTER_347_LIVE_OVERLAY_NAMESPACE, {
      overlays: currentOverlays,
    } satisfies LiveOverlayEnvelope);
  }

  const merged = mergeAndSortPolicyHistory(trimmedPersisted);
  return {
    ingestedCount,
    skippedDuplicates,
    totalEvents: merged.length,
  };
}

interface DiffEvaluation {
  readonly changed: boolean;
  readonly verdict: ZaiPolicyChangeVerdict;
  readonly isCritical: boolean;
  readonly nextDecision: ZaiMaster347CatalogItem['decision'];
  readonly nextAuditBucket: ZaiMasterAuditBucket;
  readonly summaryVi: string;
  readonly summaryEn: string;
}

const LOGIN_SUBDOMAIN_RE = /^(?:app|accounts|my|auth|dashboard|console)\./i;

function normalizeCandidateDedupeKey(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    const path = parsed.pathname === '/' ? '' : parsed.pathname;
    return `${parsed.origin.toLowerCase()}${path}${parsed.search}`;
  } catch {
    return rawUrl.trim().toLowerCase().replace(/\/+$/, '');
  }
}

function toPublicFirstPartyUrl(rawUrl: string, domain: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  const baseDomain = normalizeDomainKey(domain);
  if (!baseDomain) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    const isSameOrSubdomain = host === baseDomain || host.endsWith(`.${baseDomain}`);
    if (!isSameOrSubdomain || LOGIN_SUBDOMAIN_RE.test(host)) return null;
    return `${parsed.origin.toLowerCase()}${parsed.pathname || '/'}${parsed.search}`;
  } catch {
    return null;
  }
}

export function buildReauditCandidateUrls(current: ZaiMaster347CatalogItem): string[] {
  const baseDomain = normalizeDomainKey(current.domain);
  const candidates: string[] = [];
  const seen = new Set<string>();

  const pushUnique = (url: string | null) => {
    if (!url) return;
    const key = normalizeCandidateDedupeKey(url);
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push(url);
  };

  pushUnique(toPublicFirstPartyUrl(current.evidenceUrl, current.domain));
  if (baseDomain) {
    pushUnique(`https://${baseDomain}`);
  }
  const sanitizedProgram = sanitizeMasterBrandPortalUrl(
    current.programUrl,
    current.evidenceUrl,
    current.domain,
  );
  pushUnique(toPublicFirstPartyUrl(sanitizedProgram, current.domain));

  return candidates;
}

function buildDiffVerdict(params: {
  readonly current: ZaiMaster347CatalogItem;
  readonly probed: ZaiRadarDeal;
  readonly networkSwitchedToBanned: boolean;
  readonly rateDropped: boolean;
  readonly rateUpgraded: boolean;
  readonly cookieShortened: boolean;
  readonly cookieChanged: boolean;
  readonly nextDecision: ZaiMaster347CatalogItem['decision'];
  readonly nextAuditBucket: ZaiMasterAuditBucket;
}): DiffEvaluation {
  const { current, probed, nextDecision, nextAuditBucket } = params;
  const prevRate = current.commissionRatePct;
  const newRate = probed.commissionRatePct;
  const prevCookie = current.cookieDays;
  const newCookie = probed.cookieDays;

  if (params.networkSwitchedToBanned) {
    return {
      changed: true,
      verdict: 'network_switched',
      isCritical: true,
      nextDecision: 'REJECT',
      nextAuditBucket: 'POLICY_BLOCKED',
      summaryVi: `${current.brandName} chuyển sang sàn trung gian bị cấm (${probed.network}) — tự động khóa REJECT.`,
      summaryEn: `${current.brandName} switched to banned intermediary marketplace (${probed.network}) — auto-blocked as REJECT.`,
    };
  }
  if (params.rateDropped) {
    const dropPp = (prevRate ?? 0) - newRate;
    return {
      changed: true,
      verdict: 'terms_cut',
      isCritical: dropPp >= 5 || nextDecision === 'REJECT',
      nextDecision,
      nextAuditBucket,
      summaryVi: `${current.brandName} giảm hoa hồng từ ${prevRate}% xuống ${newRate}% (Decision: ${current.decision} -> ${nextDecision}).`,
      summaryEn: `${current.brandName} cut commission rate from ${prevRate}% to ${newRate}% (Decision: ${current.decision} -> ${nextDecision}).`,
    };
  }
  if (params.cookieShortened) {
    const cutDays = (prevCookie ?? 0) - newCookie;
    return {
      changed: true,
      verdict: 'cookie_shortened',
      isCritical: cutDays >= 15,
      nextDecision,
      nextAuditBucket,
      summaryVi: `${current.brandName} rút ngắn cookie từ ${prevCookie} ngày xuống ${newCookie} ngày.`,
      summaryEn: `${current.brandName} shortened cookie window from ${prevCookie}d to ${newCookie}d.`,
    };
  }
  if (params.rateUpgraded) {
    return {
      changed: true,
      verdict: 'terms_upgraded',
      isCritical: false,
      nextDecision,
      nextAuditBucket,
      summaryVi: `${current.brandName} tăng hoa hồng từ ${prevRate}% lên ${newRate}% (Decision: ${current.decision} -> ${nextDecision}).`,
      summaryEn: `${current.brandName} upgraded commission rate from ${prevRate}% to ${newRate}% (Decision: ${current.decision} -> ${nextDecision}).`,
    };
  }
  if (params.cookieChanged) {
    return {
      changed: true,
      verdict: 'terms_upgraded',
      isCritical: false,
      nextDecision,
      nextAuditBucket,
      summaryVi: `${current.brandName} kéo dài cookie từ ${prevCookie} ngày lên ${newCookie} ngày.`,
      summaryEn: `${current.brandName} extended cookie window from ${prevCookie}d to ${newCookie}d.`,
    };
  }
  return {
    changed: true,
    verdict: 'decision_changed',
    isCritical: nextDecision === 'REJECT' && current.decision !== 'REJECT',
    nextDecision,
    nextAuditBucket,
    summaryVi: `${current.brandName} đổi phân loại từ ${current.decision} sang ${nextDecision} (${probed.commissionTerms}).`,
    summaryEn: `${current.brandName} decision changed from ${current.decision} to ${nextDecision} (${probed.commissionTerms}).`,
  };
}

function evaluatePolicyDiff(
  current: ZaiMaster347CatalogItem,
  probed: ZaiRadarDeal,
): DiffEvaluation {
  const networkSwitchedToBanned =
    isBlockedIntermediaryMarketplace(probed.network) &&
    current.platform.toLowerCase() !== probed.network.toLowerCase();

  const hasVerifiedRate = probed.hasVerifiedRate !== false;
  const hasVerifiedCookie = probed.hasVerifiedCookie !== false;

  const prevRate = current.commissionRatePct;
  const newRate = probed.commissionRatePct;
  const rateChanged = hasVerifiedRate && prevRate !== null && newRate !== prevRate;
  const rateDropped = rateChanged && newRate < prevRate;
  const rateUpgraded = rateChanged && newRate > prevRate;

  const prevCookie = current.cookieDays;
  const newCookie = probed.cookieDays;
  const cookieChanged = hasVerifiedCookie && prevCookie !== null && newCookie !== prevCookie;
  const cookieShortened = cookieChanged && newCookie < prevCookie;

  const suppressUnverifiedDecisionDrift =
    !hasVerifiedRate &&
    prevRate !== null &&
    !networkSwitchedToBanned &&
    !probed.hardRejectReason;

  const decisionChanged = !suppressUnverifiedDecisionDrift && probed.decision !== current.decision;
  const changed = networkSwitchedToBanned || rateChanged || cookieChanged || decisionChanged;

  if (!changed) {
    return {
      changed: false,
      verdict: 'terms_drift',
      isCritical: false,
      nextDecision: current.decision,
      nextAuditBucket: current.auditBucket,
      summaryVi: '',
      summaryEn: '',
    };
  }

  const nextDecision: ZaiMaster347CatalogItem['decision'] = networkSwitchedToBanned
    ? 'REJECT'
    : suppressUnverifiedDecisionDrift
      ? current.decision
      : probed.decision;

  const nextAuditBucket: ZaiMasterAuditBucket = networkSwitchedToBanned
    ? 'POLICY_BLOCKED'
    : suppressUnverifiedDecisionDrift
      ? current.auditBucket
      : probed.decision;

  return buildDiffVerdict({
    current,
    probed,
    networkSwitchedToBanned,
    rateDropped,
    rateUpgraded,
    cookieShortened,
    cookieChanged,
    nextDecision,
    nextAuditBucket,
  });
}

function buildNextOverlay(params: {
  readonly current: ZaiMaster347CatalogItem;
  readonly probed: ZaiRadarDeal;
  readonly diff: DiffEvaluation;
  readonly nowIso: string;
  readonly currentSha256: string;
}): ZaiMaster347LiveOverlay {
  const { current, probed, diff, nowIso, currentSha256 } = params;
  if (!diff.changed) {
    return {
      domain: current.domain,
      lastVerifiedAtIso: nowIso,
      commissionRatePct: current.commissionRatePct,
      cookieDays: current.cookieDays,
      decision: current.decision,
      auditBucket: current.auditBucket,
      platform: current.platform,
      commissionSummary: current.commissionSummary,
      hasPolicyDrift: current.hasPolicyDrift,
      driftSummary: current.driftSummary,
      evidenceUrl: probed.evidenceUrl || current.evidenceUrl,
      evidenceSha256: currentSha256,
    };
  }
  const effectiveRatePct =
    probed.hasVerifiedRate === false ? current.commissionRatePct : probed.commissionRatePct;
  const effectiveCookieDays =
    probed.hasVerifiedCookie === false ? current.cookieDays : probed.cookieDays;
  const effectiveCommissionSummary =
    probed.hasVerifiedRate === false ? current.commissionSummary : probed.commissionTerms;

  return {
    domain: current.domain,
    lastVerifiedAtIso: nowIso,
    commissionRatePct: effectiveRatePct,
    cookieDays: effectiveCookieDays,
    decision: diff.nextDecision,
    auditBucket: diff.nextAuditBucket,
    platform: probed.network,
    commissionSummary: effectiveCommissionSummary,
    hasPolicyDrift: true,
    driftSummary: diff.summaryEn,
    evidenceUrl: probed.evidenceUrl || current.evidenceUrl,
    evidenceSha256: currentSha256,
  };
}

async function buildLivePolicyChangeEvent(params: {
  readonly current: ZaiMaster347CatalogItem;
  readonly probed: ZaiRadarDeal;
  readonly diff: DiffEvaluation;
  readonly detectedBy: ZaiPolicyChangeDetectedBy;
  readonly nowIso: string;
  readonly currentSha256: string;
}): Promise<ZaiPolicyChangeHistoryEvent | null> {
  const { current, probed, diff, detectedBy, nowIso, currentSha256 } = params;
  if (!diff.changed) return null;
  const effectiveRatePct =
    probed.hasVerifiedRate === false ? current.commissionRatePct : probed.commissionRatePct;
  const effectiveCookieDays =
    probed.hasVerifiedCookie === false ? current.cookieDays : probed.cookieDays;
  const dedupeKey = `${detectedBy}:${current.domain}:${diff.verdict}:${effectiveRatePct}:${effectiveCookieDays}:${diff.nextDecision}:${probed.network}`;
  const idHash = (await sha256Hex(dedupeKey)).slice(0, 12);
  return {
    id: `evt_live_${idHash}`,
    dedupeKey,
    domain: current.domain,
    brandName: current.brandName,
    sourceSheet: current.sourceSheet,
    detectedAtIso: nowIso,
    detectedBy,
    verdict: diff.verdict,
    isCritical: diff.isCritical,
    previousDecision: current.decision,
    newDecision: diff.nextDecision,
    previousRatePct: current.commissionRatePct,
    newRatePct: effectiveRatePct,
    previousCookieDays: current.cookieDays,
    newCookieDays: effectiveCookieDays,
    summaryVi: diff.summaryVi,
    summaryEn: diff.summaryEn,
    evidenceUrl: probed.evidenceUrl || current.evidenceUrl,
    previousSha256: current.evidenceSha256,
    currentSha256,
  };
}

export async function reauditMasterCatalogDomain(
  db: D1Database | null,
  domainOrSlug: string,
  options?: {
    readonly detectedBy?: ZaiPolicyChangeDetectedBy;
    readonly fetchFn?: typeof fetchRejectRedirects;
    readonly nowIso?: string;
  },
): Promise<ReauditMasterDomainResult> {
  const hydrated = await getHydratedMaster347Catalog(db);
  const current = findMaster347CatalogItem(domainOrSlug, hydrated.items);
  if (!current) {
    return {
      ok: false,
      code: 'NOT_FOUND',
      message: `Domain or slug "${domainOrSlug}" not found in MASTER 347 catalog.`,
    };
  }

  const nowIso = options?.nowIso ?? new Date().toISOString();
  const detectedBy = options?.detectedBy ?? 'master_manual_reaudit';
  const candidates = buildReauditCandidateUrls(current);
  const rootFallbackUrl = `https://${normalizeDomainKey(current.domain)}`;
  const primaryCandidate = candidates[0] ?? rootFallbackUrl;

  let probe = await probeSaasDomainEdgeSafe(primaryCandidate, {
    fetchFn: options?.fetchFn,
    nowIso,
  });

  if (
    !probe.ok &&
    (probe.code === 'ZAI_FETCH_FAILED' || probe.code === 'ZAI_ROBOTS_DISALLOWED') &&
    normalizeCandidateDedupeKey(primaryCandidate) !== normalizeCandidateDedupeKey(rootFallbackUrl)
  ) {
    const fallbackProbe = await probeSaasDomainEdgeSafe(rootFallbackUrl, {
      fetchFn: options?.fetchFn,
      nowIso,
    });
    if (fallbackProbe.ok) {
      probe = fallbackProbe;
    }
  }

  if (!probe.ok) {
    return { ok: false, code: probe.code, message: probe.message };
  }

  const probed = probe.deal;
  const currentSha256 = await sha256Hex(
    `${probed.network}|${probed.commissionRatePct}|${probed.cookieDays}|${probed.decision}|${probe.excerpt.slice(0, 512)}`,
  );
  const diff = evaluatePolicyDiff(current, probed);
  const nextOverlay = buildNextOverlay({ current, probed, diff, nowIso, currentSha256 });
  const newEvent = await buildLivePolicyChangeEvent({
    current,
    probed,
    diff,
    detectedBy,
    nowIso,
    currentSha256,
  });

  if (db) {
    const overlays = await loadMaster347LiveOverlays(db);
    overlays[normalizeDomainKey(current.domain)] = nextOverlay;
    await writeGlobalSettingJson(db, ZAI_MASTER_347_LIVE_OVERLAY_NAMESPACE, {
      overlays,
    } satisfies LiveOverlayEnvelope);
    if (newEvent) {
      await ingestExternalPolicyHistoryEvents(db, [newEvent]);
    }
  }

  const updatedItem = applyOverlayToItem(current, nextOverlay);
  const fullHistory = db
    ? await loadMaster347PolicyHistory(db)
    : mergeAndSortPolicyHistory(newEvent ? [newEvent] : []);
  const normDomain = normalizeDomainKey(current.domain);
  const policyHistoryForDomain = fullHistory.filter(
    (evt) => normalizeDomainKey(evt.domain) === normDomain,
  );

  return {
    ok: true,
    updatedItem,
    changed: diff.changed,
    newEvent,
    policyHistoryForDomain,
  };
}

const SWEEP_BUCKET_PRIORITY: Readonly<Record<ZaiMasterAuditBucket, number>> = {
  PRIORITY: 0,
  TEST: 1,
  RESEARCH: 2,
  REJECT: 3,
  POLICY_BLOCKED: 4,
  MANUAL_SNAPSHOT: 5,
  UNREACHABLE: 6,
};

export function buildPrioritySweepQueue(
  items: readonly ZaiMaster347CatalogItem[] = ZAI_MASTER_347_CATALOG,
): readonly ZaiMaster347CatalogItem[] {
  const seen = new Set<string>();
  const uniqueScored: ZaiMaster347CatalogItem[] = [];
  const sorted = [...items].sort((a, b) => {
    const pDiff = SWEEP_BUCKET_PRIORITY[a.auditBucket] - SWEEP_BUCKET_PRIORITY[b.auditBucket];
    if (pDiff !== 0) return pDiff;
    return b.weightedScore - a.weightedScore;
  });
  for (const item of sorted) {
    if (
      item.auditBucket === 'POLICY_BLOCKED' ||
      item.auditBucket === 'MANUAL_SNAPSHOT' ||
      item.auditBucket === 'UNREACHABLE'
    ) {
      continue;
    }
    const key = normalizeDomainKey(item.domain);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    uniqueScored.push(item);
  }
  return uniqueScored;
}

export async function runRolling347PolicyReverifySweep(
  db: D1Database | null,
  options?: {
    readonly batchSize?: number;
    readonly nowMs?: number;
    readonly fetchFn?: typeof fetchRejectRedirects;
  },
): Promise<Rolling347SweepResult> {
  const batchSize = Math.min(20, Math.max(1, Math.floor(options?.batchSize ?? 8)));
  const nowMs = options?.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();

  const [hydrated, cursor] = await Promise.all([
    getHydratedMaster347Catalog(db),
    loadMaster347SweepCursor(db),
  ]);
  const queue = buildPrioritySweepQueue(hydrated.items);
  if (queue.length === 0) {
    return {
      sweptCount: 0,
      changedCount: 0,
      cursorNextIndex: 0,
      lastSweepAtIso: nowIso,
      newEvents: [],
    };
  }

  const startIndex = cursor.nextIndex % queue.length;
  const newEvents: ZaiPolicyChangeHistoryEvent[] = [];
  let sweptCount = 0;
  let changedCount = 0;

  for (let i = 0; i < batchSize; i += 1) {
    const target = queue[(startIndex + i) % queue.length];
    if (!target) continue;
    const res = await reauditMasterCatalogDomain(db, target.domain, {
      detectedBy: 'sophia_edge_cron',
      fetchFn: options?.fetchFn,
      nowIso,
    });
    sweptCount += 1;
    if (res.ok && res.changed && res.newEvent) {
      changedCount += 1;
      newEvents.push(res.newEvent);
    }
  }

  const cursorNextIndex = (startIndex + batchSize) % queue.length;
  await writeGlobalSettingJson(db, ZAI_MASTER_347_SWEEP_CURSOR_NAMESPACE, {
    nextIndex: cursorNextIndex,
    lastSweepAtIso: nowIso,
  } satisfies ZaiMaster347SweepCursor);

  return {
    sweptCount,
    changedCount,
    cursorNextIndex,
    lastSweepAtIso: nowIso,
    newEvents,
  };
}
