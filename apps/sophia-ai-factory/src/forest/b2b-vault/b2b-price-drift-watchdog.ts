/**
 * 24/7 B2B Stack Price-Drift & Commission-Change Watchdog Dispatcher (Circuit A2).
 *
 * Joins verified `watch_price_drift = 1` leads (across all tiers including `tier_c_hobby`)
 * against the Master 347 Policy Change History Ledger, dispatches post-signup drift alert
 * emails with RFC 8058 1-click unsubscribe headers and an optional HMAC-signed replacement
 * recommendation on downgrades/closures, and deduplicates via `notified_drift_keys_json`.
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
  appendNotifiedDriftKeyToLead,
  listVerifiedPriceDriftWatchdogLeads,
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
  return map;
}

interface MatchedDriftCandidate {
  readonly watchedSlug: string;
  readonly event: ZaiPolicyChangeHistoryEvent;
}

function findNextUnnotifiedDriftForLead(
  lead: B2bStackLeadRecord,
  eventsByDomain: Map<string, ZaiPolicyChangeHistoryEvent[]>,
): MatchedDriftCandidate | null {
  const leadCreatedMs = Date.parse(lead.createdAt);
  if (!Number.isFinite(leadCreatedMs)) return null;
  const alreadyNotified = new Set(lead.notifiedDriftKeys);

  for (const slug of lead.watchedSlugs) {
    const program = getCuratedSaasProgramBySlug(slug);
    if (!program) continue;
    const domain = normalizeProgramDomain(program.brandDomain);
    const domainEvents = eventsByDomain.get(domain);
    if (!domainEvents || domainEvents.length === 0) continue;

    for (const evt of domainEvents) {
      const detectedMs = Date.parse(evt.detectedAtIso);
      if (!Number.isFinite(detectedMs) || detectedMs < leadCreatedMs) continue;
      if (alreadyNotified.has(evt.dedupeKey)) continue;
      return { watchedSlug: slug, event: evt };
    }
  }
  return null;
}

function buildWatchdogEmailContent(params: {
  readonly event: ZaiPolicyChangeHistoryEvent;
  readonly replacementName: string | null;
  readonly replacementOwnedEmailUrl: string | null;
  readonly unsubscribeUrl: string;
}): { readonly subject: string; readonly html: string; readonly text: string } {
  const { event, replacementName, replacementOwnedEmailUrl, unsubscribeUrl } = params;
  const subject = `[Stack Watchdog] Policy/Pricing Drift Detected: ${event.brandName}`;
  const safeBrand = escapeHtml(event.brandName);
  const safeSummary = escapeHtml(event.summaryEn);
  const isSafeEvidenceHref = /^https?:\/\//i.test(event.evidenceUrl.trim());
  const safeEvidenceUrl = escapeHtml(event.evidenceUrl);
  const evidenceHtml = isSafeEvidenceHref
    ? `<p><strong>Evidence source:</strong> <a href="${safeEvidenceUrl}">${safeEvidenceUrl}</a></p>`
    : `<p><strong>Evidence source:</strong> ${safeEvidenceUrl}</p>`;

  const replacementHtml =
    replacementName && replacementOwnedEmailUrl
      ? `<p><strong>Recommended #1 Verified Alternative:</strong> <a href="${escapeHtml(replacementOwnedEmailUrl)}" style="display:inline-block;padding:10px 16px;background:#4338ca;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600">Inspect ${escapeHtml(replacementName)} Benchmark</a></p>`
      : '';

  const html = [
    `<div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;line-height:1.5">`,
    `<p style="font-size:12px;color:#475569;text-transform:uppercase;letter-spacing:0.06em">24/7 B2B SaaS Stack Watchdog Alert</p>`,
    `<h2 style="margin:8px 0">${safeBrand} — Verified Terms or Pricing Change</h2>`,
    `<p>${safeSummary}</p>`,
    evidenceHtml,
    replacementHtml,
    `<hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0" />`,
    `<p style="font-size:12px;color:#64748b">You opted in to 24/7 Price-Drift Alerts. <a href="${escapeHtml(unsubscribeUrl)}">1-Click Unsubscribe</a>.</p>`,
    `</div>`,
  ]
    .filter(Boolean)
    .join('\n');

  const text = [
    `[Stack Watchdog] ${event.brandName} — Policy/Pricing Drift Detected`,
    event.summaryEn,
    `Evidence URL: ${event.evidenceUrl}`,
    replacementName && replacementOwnedEmailUrl
      ? `Recommended #1 Alternative (${replacementName}): ${replacementOwnedEmailUrl}`
      : '',
    `1-Click Unsubscribe: ${unsubscribeUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  return { subject, html, text };
}

async function resolveReplacementForDrift(params: {
  readonly lead: B2bStackLeadRecord;
  readonly event: ZaiPolicyChangeHistoryEvent;
  readonly liveOverlays: Readonly<Record<string, ZaiMaster347LiveOverlay>>;
  readonly baseUrl: string;
  readonly hmacSecret?: string;
}): Promise<{
  readonly slug: string | null;
  readonly name: string | null;
  readonly ownedEmailUrl: string | null;
}> {
  if (!isDowngradeOrClosureEvent(params.event)) {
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
  const ownedEmailUrl = `${params.baseUrl}/en/review/${encodeURIComponent(top.program.slug)}?src=owned_email&lid=${encodeURIComponent(params.lead.leadId)}&sig=${sig}`;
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
    const matched = findNextUnnotifiedDriftForLead(lead, eventsByDomain);
    if (!matched) {
      skipped += 1;
      continue;
    }

    try {
      const replacement = await resolveReplacementForDrift({
        lead,
        event: matched.event,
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

      const content = buildWatchdogEmailContent({
        event: matched.event,
        replacementName: replacement.name,
        replacementOwnedEmailUrl: replacement.ownedEmailUrl,
        unsubscribeUrl,
      });

      const claimed = await appendNotifiedDriftKeyToLead(
        db,
        lead.leadId,
        tenantScopeId,
        matched.event.dedupeKey,
        nowIso,
      );
      if (!claimed) {
        skipped += 1;
        continue;
      }

      const emailResult = await sendEmail({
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
          { name: 'slug', value: matched.watchedSlug },
        ],
      });

      if (!emailResult.success) {
        errors += 1;
        continue;
      }

      alertsSent += 1;
      dispatches.push({
        leadId: lead.leadId,
        email: lead.email,
        watchedSlug: matched.watchedSlug,
        dedupeKey: matched.event.dedupeKey,
        verdict: matched.event.verdict,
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
