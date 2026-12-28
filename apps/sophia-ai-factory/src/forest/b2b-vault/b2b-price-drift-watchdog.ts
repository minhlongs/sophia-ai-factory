/**
 * 24/7 B2B Stack Price-Drift & Commission-Change Watchdog Dispatcher (Circuit A2).
 *
 * Joins verified `watch_price_drift = 1` leads (across all tiers including `tier_c_hobby`)
 * against the Master 347 Policy Change History Ledger, batches up to 3 newest unnotified
 * drift events per lead into 1 bilingual (VI/EN) Price-Drift Digest email with RFC 8058
 * 1-click unsubscribe headers and an optional HMAC-signed replacement recommendation on
 * downgrades/closures, and deduplicates atomically via `notified_drift_keys_json`.
 *
 * Layer: forest/b2b-vault (imports seed & tree only)
 * @module forest/b2b-vault/b2b-price-drift-watchdog
 */

import type { D1Database } from '@/seed/db/client';
import { sendEmail } from '@/tree/email/sender';
import {
  DEFAULT_OPERATOR_TENANT_SCOPE_ID,
  normalizeProgramDomain,
  planAdjacentSaasCrossSells,
  signOwnedEmailChannelToken,
  signUnsubscribeToken,
} from '@/tree/affiliate/b2b-vault';
import { getCuratedSaasProgramBySlug } from '@/tree/affiliate/offers/curated-saas-directory';
import {
  loadMaster347LiveOverlays,
  loadMaster347PolicyHistory,
  type ZaiMaster347LiveOverlay,
} from '@/tree/affiliate/zai-radar/zai-policy-history-ledger';
import type { ZaiPolicyChangeHistoryEvent } from '@/tree/affiliate/zai-radar/zai-master-347-catalog';
import {
  appendNotifiedDriftKeysToLead,
  listVerifiedPriceDriftWatchdogLeads,
  removeNotifiedDriftKeysFromLead,
} from './b2b-stack-vault-repo';
import type { B2bStackLeadRecord } from './b2b-stack-vault-schema';

export interface RunB2bPriceDriftWatchdogOptions {
  readonly tenantScopeId?: string;
  readonly baseUrl?: string;
  readonly hmacSecret?: string;
  readonly limit?: number;
}

export interface PriceDriftAlertReceipt {
  readonly leadId: string;
  readonly email: string;
  readonly watchedSlug: string;
  readonly dedupeKey: string;
  readonly bundledDedupeKeys: readonly string[];
  readonly locale: 'vi' | 'en';
  readonly verdict: string;
  readonly replacementSlug: string | null;
  readonly replacementOwnedEmailUrl: string | null;
  readonly unsubscribeUrl: string;
  readonly provider: 'cloudflare-email' | 'dry-run';
}

export interface B2bPriceDriftWatchdogSummary {
  readonly tenantScopeId: string;
  readonly scannedLeads: number;
  readonly alertsSent: number;
  readonly skipped: number;
  readonly errors: number;
  readonly dispatches: readonly PriceDriftAlertReceipt[];
}

const MAX_DRIFT_EVENTS_PER_DIGEST = 3;

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isDowngradeOrClosureEvent(evt: ZaiPolicyChangeHistoryEvent): boolean {
  const verdict = String(evt.verdict).toUpperCase();
  if (
    verdict === 'DOWNGRADED_OR_NERFED' ||
    verdict === 'CLOSED_OR_PAUSED' ||
    verdict === 'TERMS_CUT' ||
    verdict === 'NETWORK_SWITCHED' ||
    verdict === 'COOKIE_SHORTENED' ||
    verdict === 'HOLD_EXTENDED'
  ) {
    return true;
  }
  return evt.newDecision === 'REJECT';
}

function indexPolicyEventsByDomain(
  events: readonly ZaiPolicyChangeHistoryEvent[],
): Map<string, ZaiPolicyChangeHistoryEvent[]> {
  const map = new Map<string, ZaiPolicyChangeHistoryEvent[]>();
  for (const evt of events) {
    if (!Number.isFinite(Date.parse(evt.detectedAtIso))) continue;
    const domain = normalizeProgramDomain(evt.domain);
    if (!domain) continue;
    const list = map.get(domain) ?? [];
    list.push(evt);
    map.set(domain, list);
  }
  for (const list of map.values()) {
    list.sort((a, b) => Date.parse(b.detectedAtIso) - Date.parse(a.detectedAtIso));
  }
  return map;
}

interface MatchedDriftCandidate {
  readonly watchedSlug: string;
  readonly event: ZaiPolicyChangeHistoryEvent;
  readonly detectedMs: number;
}

function findUnnotifiedDriftsForLead(
  lead: B2bStackLeadRecord,
  eventsByDomain: Map<string, ZaiPolicyChangeHistoryEvent[]>,
  maxItems = MAX_DRIFT_EVENTS_PER_DIGEST,
): readonly MatchedDriftCandidate[] {
  const leadCreatedMs = Date.parse(lead.createdAt);
  if (!Number.isFinite(leadCreatedMs)) return [];
  const alreadyNotified = new Set(lead.notifiedDriftKeys);
  const seenKeys = new Set<string>();
  const matches: MatchedDriftCandidate[] = [];

  for (const slug of lead.watchedSlugs) {
    const program = getCuratedSaasProgramBySlug(slug);
    if (!program) continue;
    const domain = normalizeProgramDomain(program.brandDomain);
    const domainEvents = eventsByDomain.get(domain);
    if (!domainEvents || domainEvents.length === 0) continue;

    for (const evt of domainEvents) {
      const detectedMs = Date.parse(evt.detectedAtIso);
      if (!Number.isFinite(detectedMs) || detectedMs < leadCreatedMs) continue;
      if (alreadyNotified.has(evt.dedupeKey) || seenKeys.has(evt.dedupeKey)) continue;
      seenKeys.add(evt.dedupeKey);
      matches.push({ watchedSlug: slug, event: evt, detectedMs });
    }
  }

  matches.sort((a, b) => b.detectedMs - a.detectedMs);
  return matches.slice(0, maxItems);
}

async function resolveLeadScenarioLocale(
  db: D1Database,
  lead: B2bStackLeadRecord,
): Promise<'vi' | 'en'> {
  if (!lead.latestScenarioId) return 'en';
  try {
    const row = await db
      .prepare('SELECT locale FROM b2b_saved_scenarios WHERE scenario_id = ? LIMIT 1')
      .bind(lead.latestScenarioId)
      .first<{ locale?: string }>();
    return row?.locale === 'vi' ? 'vi' : 'en';
  } catch {
    return 'en';
  }
}

function renderEventHtmlCard(
  evt: ZaiPolicyChangeHistoryEvent,
  isVi: boolean,
): string {
  const safeBrand = escapeHtml(evt.brandName);
  const summaryText = isVi ? evt.summaryVi || evt.summaryEn : evt.summaryEn;
  const safeSummary = escapeHtml(summaryText);
  const isSafeHref = /^https?:\/\//i.test(evt.evidenceUrl.trim());
  const safeEvidenceUrl = escapeHtml(evt.evidenceUrl);
  const evidenceLabel = isVi ? 'Nguồn chứng cứ:' : 'Evidence source:';
  const evidenceHtml = isSafeHref
    ? `<p style="margin:6px 0 0 0;font-size:13px"><strong>${evidenceLabel}</strong> <a href="${safeEvidenceUrl}">${safeEvidenceUrl}</a></p>`
    : `<p style="margin:6px 0 0 0;font-size:13px"><strong>${evidenceLabel}</strong> ${safeEvidenceUrl}</p>`;

  return [
    `<div style="margin:12px 0;padding:12px 14px;border:1px solid #e2e8f0;border-radius:10px;background:#f8fafc">`,
    `<p style="margin:0 0 4px 0;font-weight:700">${safeBrand}</p>`,
    `<p style="margin:0">${safeSummary}</p>`,
    evidenceHtml,
    `</div>`,
  ].join('\n');
}

function getWatchdogDigestCopy(
  isVi: boolean,
  count: number,
  primaryBrand: string,
  brandNames: string,
): {
  readonly subject: string;
  readonly eyebrow: string;
  readonly heading: string;
  readonly replacementHeading: string;
  readonly replacementCtaPrefix: string;
  readonly unsubLabel: string;
  readonly footerPrefix: string;
} {
  const isMulti = count > 1;
  if (isVi) {
    return {
      subject: isMulti
        ? `[Stack Watchdog] Tổng hợp ${count} biến động giá/chính sách SaaS: ${brandNames}`
        : `[Stack Watchdog] Phát hiện biến động giá/chính sách: ${primaryBrand}`,
      eyebrow: 'Cảnh Báo Biến Động Giá & Điều Khoản SaaS 24/7',
      heading: isMulti
        ? `${count} Công Cụ Theo Dõi Vừa Thay Đổi Điều Khoản / Giá`
        : `${primaryBrand} — Xác Minh Thay Đổi Điều Khoản hoặc Bảng Giá`,
      replacementHeading: 'Đề xuất thay thế #1 đã xác minh:',
      replacementCtaPrefix: 'Xem Đánh Giá',
      unsubLabel: 'Hủy đăng ký 1 chạm',
      footerPrefix: 'Bạn đã đăng ký Cảnh Báo Biến Động Giá 24/7.',
    };
  }
  return {
    subject: isMulti
      ? `[Stack Watchdog] ${count} SaaS Pricing/Policy Drift Alerts: ${brandNames}`
      : `[Stack Watchdog] Policy/Pricing Drift Detected: ${primaryBrand}`,
    eyebrow: '24/7 B2B SaaS Stack Watchdog Alert',
    heading: isMulti
      ? `${count} Watched Tools Changed Pricing or Partner Terms`
      : `${primaryBrand} — Verified Terms or Pricing Change`,
    replacementHeading: 'Recommended #1 Verified Alternative:',
    replacementCtaPrefix: 'Inspect',
    unsubLabel: '1-Click Unsubscribe',
    footerPrefix: 'You opted in to 24/7 Price-Drift Alerts.',
  };
}

function buildWatchdogDigestContent(params: {
  readonly locale: 'vi' | 'en';
  readonly matches: readonly MatchedDriftCandidate[];
  readonly replacementName: string | null;
  readonly replacementOwnedEmailUrl: string | null;
  readonly unsubscribeUrl: string;
}): { readonly subject: string; readonly html: string; readonly text: string } {
  const isVi = params.locale === 'vi';
  const primary = params.matches[0]!.event;
  const brandNames = params.matches.map((m) => m.event.brandName).join(', ');
  const copy = getWatchdogDigestCopy(isVi, params.matches.length, primary.brandName, brandNames);
  const cardsHtml = params.matches.map((m) => renderEventHtmlCard(m.event, isVi)).join('\n');

  const hasReplacement = Boolean(params.replacementName && params.replacementOwnedEmailUrl);
  const replacementHtml = hasReplacement
    ? `<p><strong>${copy.replacementHeading}</strong> <a href="${escapeHtml(params.replacementOwnedEmailUrl!)}" style="display:inline-block;padding:10px 16px;background:#4338ca;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600">${copy.replacementCtaPrefix} ${escapeHtml(params.replacementName!)}</a></p>`
    : '';
  const footerText = `${copy.footerPrefix} <a href="${escapeHtml(params.unsubscribeUrl)}">${copy.unsubLabel}</a>.`;

  const html = [
    `<div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;line-height:1.5">`,
    `<p style="font-size:12px;color:#475569;text-transform:uppercase;letter-spacing:0.06em">${copy.eyebrow}</p>`,
    `<h2 style="margin:8px 0">${escapeHtml(copy.heading)}</h2>`,
    cardsHtml,
    replacementHtml,
    `<hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0" />`,
    `<p style="font-size:12px;color:#64748b">${footerText}</p>`,
    `</div>`,
  ]
    .filter(Boolean)
    .join('\n');

  const textItems = params.matches.flatMap((m) => [
    `- ${m.event.brandName}: ${isVi ? m.event.summaryVi || m.event.summaryEn : m.event.summaryEn}`,
    `  Evidence URL: ${m.event.evidenceUrl}`,
  ]);
  const text = [
    copy.subject,
    ...textItems,
    hasReplacement
      ? `${copy.replacementHeading} (${params.replacementName!}): ${params.replacementOwnedEmailUrl!}`
      : '',
    `${copy.unsubLabel}: ${params.unsubscribeUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  return { subject: copy.subject, html, text };
}

async function resolveReplacementForDrifts(params: {
  readonly lead: B2bStackLeadRecord;
  readonly locale: 'vi' | 'en';
  readonly matches: readonly MatchedDriftCandidate[];
  readonly liveOverlays: Readonly<Record<string, ZaiMaster347LiveOverlay>>;
  readonly baseUrl: string;
  readonly hmacSecret?: string;
}): Promise<{
  readonly slug: string | null;
  readonly name: string | null;
  readonly ownedEmailUrl: string | null;
}> {
  if (!params.matches.some((m) => isDowngradeOrClosureEvent(m.event))) {
    return { slug: null, name: null, ownedEmailUrl: null };
  }
  const recommendations = planAdjacentSaasCrossSells({
    primaryNiche: params.lead.primaryNiche,
    watchedSlugs: params.lead.watchedSlugs,
    leadTier: params.lead.leadTier === 'tier_c_hobby' ? 'tier_b_pro' : params.lead.leadTier,
    consentVerified: true,
    unsubscribedAt: null,
    mode: 'permalink_preview',
    liveOverlays: params.liveOverlays,
  });
  const top = recommendations[0];
  if (!top) return { slug: null, name: null, ownedEmailUrl: null };

  const sig = await signOwnedEmailChannelToken(
    params.lead.leadId,
    top.program.slug,
    params.hmacSecret,
  );
  const ownedEmailUrl = `${params.baseUrl}/${params.locale}/review/${encodeURIComponent(top.program.slug)}?src=owned_email&lid=${encodeURIComponent(params.lead.leadId)}&sig=${sig}`;
  return {
    slug: top.program.slug,
    name: top.program.name,
    ownedEmailUrl,
  };
}

export async function runB2bPriceDriftWatchdogSweep(
  db: D1Database,
  nowMs: number,
  options?: RunB2bPriceDriftWatchdogOptions,
): Promise<B2bPriceDriftWatchdogSummary> {
  const tenantScopeId = options?.tenantScopeId?.trim() || DEFAULT_OPERATOR_TENANT_SCOPE_ID;
  const baseUrl = (options?.baseUrl?.trim() || 'https://aff.mekongmind.com').replace(/\/+$/, '');
  const nowIso = new Date(nowMs).toISOString();

  const [leads, policyHistory, liveOverlays] = await Promise.all([
    listVerifiedPriceDriftWatchdogLeads(db, tenantScopeId, options?.limit ?? 100),
    loadMaster347PolicyHistory(db),
    loadMaster347LiveOverlays(db),
  ]);

  const eventsByDomain = indexPolicyEventsByDomain(policyHistory);
  let alertsSent = 0;
  let skipped = 0;
  let errors = 0;
  const dispatches: PriceDriftAlertReceipt[] = [];

  for (const lead of leads) {
    const matches = findUnnotifiedDriftsForLead(lead, eventsByDomain);
    if (matches.length === 0) {
      skipped += 1;
      continue;
    }

    try {
      const locale = await resolveLeadScenarioLocale(db, lead);
      const primary = matches[0]!;
      const bundledDedupeKeys = matches.map((m) => m.event.dedupeKey);
      const replacement = await resolveReplacementForDrifts({
        lead,
        locale,
        matches,
        liveOverlays,
        baseUrl,
        hmacSecret: options?.hmacSecret,
      });
      const unsubSig = await signUnsubscribeToken(
        lead.leadId,
        tenantScopeId,
        options?.hmacSecret,
      );
      const unsubscribeUrl = `${baseUrl}/api/geo/b2b-vault/unsubscribe?lid=${encodeURIComponent(lead.leadId)}&tenant=${encodeURIComponent(tenantScopeId)}&sig=${unsubSig}`;

      const content = buildWatchdogDigestContent({
        locale,
        matches,
        replacementName: replacement.name,
        replacementOwnedEmailUrl: replacement.ownedEmailUrl,
        unsubscribeUrl,
      });

      const claimed = await appendNotifiedDriftKeysToLead(
        db,
        lead.leadId,
        tenantScopeId,
        bundledDedupeKeys,
        nowIso,
      );
      if (!claimed) {
        skipped += 1;
        continue;
      }

      let emailResult: { success: boolean; provider: 'cloudflare-email' | 'dry-run' };
      try {
        emailResult = await sendEmail({
          to: lead.email,
          subject: content.subject,
          html: content.html,
          text: content.text,
          headers: {
            'List-Unsubscribe': `<${unsubscribeUrl}>`,
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
          },
          tags: [
            { name: 'category', value: 'b2b_price_drift_watchdog' },
            { name: 'slug', value: primary.watchedSlug },
          ],
        });
      } catch (sendErr) {
        await removeNotifiedDriftKeysFromLead(
          db,
          lead.leadId,
          tenantScopeId,
          bundledDedupeKeys,
          nowIso,
        ).catch(() => false);
        throw sendErr;
      }

      if (!emailResult.success) {
        await removeNotifiedDriftKeysFromLead(
          db,
          lead.leadId,
          tenantScopeId,
          bundledDedupeKeys,
          nowIso,
        ).catch(() => false);
        errors += 1;
        continue;
      }

      alertsSent += 1;
      dispatches.push({
        leadId: lead.leadId,
        email: lead.email,
        watchedSlug: primary.watchedSlug,
        dedupeKey: primary.event.dedupeKey,
        bundledDedupeKeys,
        locale,
        verdict: primary.event.verdict,
        replacementSlug: replacement.slug,
        replacementOwnedEmailUrl: replacement.ownedEmailUrl,
        unsubscribeUrl,
        provider: emailResult.provider,
      });
    } catch {
      errors += 1;
    }
  }

  return {
    tenantScopeId,
    scannedLeads: leads.length,
    alertsSent,
    skipped,
    errors,
    dispatches,
  };
}
