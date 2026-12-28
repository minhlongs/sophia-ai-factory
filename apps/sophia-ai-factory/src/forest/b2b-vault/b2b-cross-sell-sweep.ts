/**
 * 7-Niche Lifecycle Cross-Sell Sweep Engine.
 *
 * Selects Double-Opt-In verified (`consent_verified = 1`), active (`unsubscribed_at IS NULL`),
 * Whale/Pro (`lead_tier IN ('tier_a_whale', 'tier_b_pro')`) leads strictly within a
 * `tenant_scope_id`, checks Day 3 / Day 7 / Day 14 cadence, builds HMAC-signed `owned_email`
 * links + RFC 8058 1-click unsubscribe headers, dispatches via Cloudflare Email Service
 * (`sendEmail`), and atomically advances `last_cross_sell_stage`.
 *
 * Layer: forest/b2b-vault (imports seed & tree only)
 * @module forest/b2b-vault/b2b-cross-sell-sweep
 */

import type { D1Database } from '@/seed/db/client';
import { sendEmail } from '@/tree/email/sender';
import {
  DEFAULT_OPERATOR_TENANT_SCOPE_ID,
  planAdjacentSaasCrossSells,
  signOwnedEmailChannelToken,
  signUnsubscribeToken,
  type CrossSellStage,
  type PlannedCrossSellRecommendation,
} from '@/tree/affiliate/b2b-vault';
import {
  getCuratedSaasProgramBySlug,
  type CuratedSaasProgram,
} from '@/tree/affiliate/offers/curated-saas-directory';
import { isS2sSignupLockNetwork } from '@/tree/affiliate/zai-radar/zai-economics-engine';
import type { ZaiNetworkSlug } from '@/tree/affiliate/zai-radar/zai-radar-types';
import { loadMaster347LiveOverlays } from '@/tree/affiliate/zai-radar/zai-policy-history-ledger';
import {
  advanceLeadCrossSellStage,
  getB2bScenarioById,
  listEligibleCrossSellLeads,
} from './b2b-stack-vault-repo';
import type { B2bSavedScenarioRecord, B2bStackLeadRecord } from './b2b-stack-vault-schema';

const MS_PER_DAY = 86_400_000;

export interface RunB2bCrossSellSweepOptions {
  readonly tenantScopeId?: string;
  readonly baseUrl?: string;
  readonly hmacSecret?: string;
  readonly limit?: number;
}

export interface CrossSellDispatchReceipt {
  readonly leadId: string;
  readonly email: string;
  readonly stage: CrossSellStage;
  readonly recommendedSlug: string;
  readonly ownedEmailUrl: string;
  readonly unsubscribeUrl: string;
  readonly provider: 'cloudflare-email' | 'dry-run';
}

export interface B2bCrossSellSweepSummary {
  readonly tenantScopeId: string;
  readonly scanned: number;
  readonly sent: number;
  readonly skipped: number;
  readonly errors: number;
  readonly dispatches: readonly CrossSellDispatchReceipt[];
}

export function resolveAdaptiveCrossSellCadenceDays(params: {
  readonly lead: B2bStackLeadRecord;
  readonly scenario: B2bSavedScenarioRecord | null;
  readonly watchedPrograms: readonly CuratedSaasProgram[];
}): readonly [number, number, number] {
  const { lead, scenario, watchedPrograms } = params;

  const isHighVelocityWhale =
    lead.leadTier === 'tier_a_whale' &&
    scenario !== null &&
    (scenario.usageMode === 'ai_automation_continuous' ||
      (scenario.breakEvenDays !== null && scenario.breakEvenDays <= 5));

  const hasShortCookieItpRisk = watchedPrograms.some(
    (p) =>
      !isS2sSignupLockNetwork(p.network as ZaiNetworkSlug) &&
      p.network !== 'direct' &&
      p.cookieDays <= 14,
  );

  return isHighVelocityWhale || hasShortCookieItpRisk ? [2, 5, 9] : [3, 7, 14];
}

function resolveDueStage(
  lead: B2bStackLeadRecord,
  nowMs: number,
  cadenceDays: readonly [number, number, number],
): CrossSellStage | null {
  const createdMs = Date.parse(lead.createdAt);
  if (!Number.isFinite(createdMs)) return null;
  const elapsedDays = (nowMs - createdMs) / MS_PER_DAY;
  const [day1, day2, day3] = cadenceDays;

  if (lead.lastCrossSellStage === 0 && elapsedDays >= day1) return 1;
  if (lead.lastCrossSellStage === 1 && elapsedDays >= day2) return 2;
  if (lead.lastCrossSellStage === 2 && elapsedDays >= day3) return 3;
  return null;
}

function escapeHtmlText(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildCrossSellEmailContent(
  recommendation: PlannedCrossSellRecommendation,
  ownedEmailUrl: string,
  unsubscribeUrl: string,
  scenarioPermalinkUrl: string | null,
): { readonly subject: string; readonly html: string; readonly text: string } {
  const { program } = recommendation;
  const subject = `[Stack Vault] ${recommendation.roleLabelEn}: ${program.name} ($${program.verifiedStartingPriceUsd}/mo)`;
  const safeName = escapeHtmlText(program.name);
  const safeRationale = escapeHtmlText(recommendation.rationaleEn);
  const safePricing = escapeHtmlText(program.pricingSummaryEn);
  const safeCoupon = program.vanityCouponCode ? escapeHtmlText(program.vanityCouponCode) : null;

  const html = [
    `<div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;line-height:1.5">`,
    `<p style="font-size:12px;color:#475569;text-transform:uppercase;letter-spacing:0.06em">${escapeHtmlText(recommendation.roleLabelEn)}</p>`,
    `<h2 style="margin:8px 0">${safeName} — Complementary B2B Stack Layer</h2>`,
    `<p>${safeRationale}</p>`,
    `<p><strong>Verified pricing:</strong> ${safePricing}</p>`,
    safeCoupon ? `<p><strong>Partner code:</strong> <code>${safeCoupon}</code></p>` : '',
    `<p><a href="${escapeHtmlText(ownedEmailUrl)}" style="display:inline-block;padding:12px 20px;background:#4338ca;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600">Inspect ${safeName} Benchmark &amp; Verified Terms</a></p>`,
    scenarioPermalinkUrl
      ? `<p style="font-size:13px"><a href="${escapeHtmlText(scenarioPermalinkUrl)}">Re-open your saved TCO scenario permalink</a></p>`
      : '',
    `<hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0" />`,
    `<p style="font-size:12px;color:#64748b">You confirmed Double Opt-In for B2B Stack Watchdog &amp; Stack Recommendations. <a href="${escapeHtmlText(unsubscribeUrl)}">1-Click Unsubscribe</a>.</p>`,
    `</div>`,
  ]
    .filter(Boolean)
    .join('\n');

  const text = [
    recommendation.roleLabelEn,
    `${program.name} — Complementary B2B Stack Layer`,
    '',
    recommendation.rationaleEn,
    `Verified pricing: ${program.pricingSummaryEn}`,
    program.vanityCouponCode ? `Partner code: ${program.vanityCouponCode}` : '',
    `Inspect benchmark: ${ownedEmailUrl}`,
    scenarioPermalinkUrl ? `Saved TCO scenario: ${scenarioPermalinkUrl}` : '',
    '',
    `1-Click Unsubscribe: ${unsubscribeUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  return { subject, html, text };
}

async function loadWhaleScenarioForLead(
  db: D1Database,
  lead: B2bStackLeadRecord,
  tenantScopeId: string,
): Promise<B2bSavedScenarioRecord | null> {
  if (lead.leadTier !== 'tier_a_whale' || !lead.latestScenarioId) {
    return null;
  }
  return getB2bScenarioById(db, lead.latestScenarioId, tenantScopeId);
}

export async function runB2bStackCrossSellSweep(
  db: D1Database,
  nowMs: number,
  options?: RunB2bCrossSellSweepOptions,
): Promise<B2bCrossSellSweepSummary> {
  const tenantScopeId = options?.tenantScopeId?.trim() || DEFAULT_OPERATOR_TENANT_SCOPE_ID;
  const baseUrl = (options?.baseUrl?.trim() || 'https://aff.mekongmind.com').replace(/\/+$/, '');
  const nowIso = new Date(nowMs).toISOString();

  const [leads, liveOverlays] = await Promise.all([
    listEligibleCrossSellLeads(db, tenantScopeId, options?.limit ?? 100),
    loadMaster347LiveOverlays(db),
  ]);
  let sent = 0;
  let skipped = 0;
  let errors = 0;
  const dispatches: CrossSellDispatchReceipt[] = [];

  for (const lead of leads) {
    const scenario = await loadWhaleScenarioForLead(db, lead, tenantScopeId);
    const watchedPrograms = lead.watchedSlugs
      .map((s) => getCuratedSaasProgramBySlug(s))
      .filter((p): p is CuratedSaasProgram => Boolean(p));
    const cadenceDays = resolveAdaptiveCrossSellCadenceDays({
      lead,
      scenario,
      watchedPrograms,
    });

    const dueStage = resolveDueStage(lead, nowMs, cadenceDays);
    if (!dueStage) {
      skipped += 1;
      continue;
    }

    const plan = planAdjacentSaasCrossSells({
      primaryNiche: lead.primaryNiche,
      watchedSlugs: lead.watchedSlugs,
      leadTier: lead.leadTier,
      consentVerified: lead.consentVerified,
      unsubscribedAt: lead.unsubscribedAt,
      mode: 'drip',
      liveOverlays,
    });

    const recommendation = plan.find((step) => step.stage === dueStage);
    if (!recommendation) {
      skipped += 1;
      continue;
    }

    try {
      const slug = recommendation.program.slug;
      const sig = await signOwnedEmailChannelToken(lead.leadId, slug, options?.hmacSecret);
      const ownedEmailUrl = `${baseUrl}/en/review/${encodeURIComponent(slug)}?src=owned_email&lid=${encodeURIComponent(lead.leadId)}&sig=${sig}`;

      const unsubSig = await signUnsubscribeToken(lead.leadId, tenantScopeId, options?.hmacSecret);
      const unsubscribeUrl = `${baseUrl}/api/geo/b2b-vault/unsubscribe?lid=${encodeURIComponent(lead.leadId)}&tenant=${encodeURIComponent(tenantScopeId)}&sig=${unsubSig}`;
      const scenarioPermalinkUrl = lead.latestScenarioId
        ? `${baseUrl}/en/s/${encodeURIComponent(lead.latestScenarioId)}`
        : null;

      const content = buildCrossSellEmailContent(
        recommendation,
        ownedEmailUrl,
        unsubscribeUrl,
        scenarioPermalinkUrl,
      );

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
          { name: 'category', value: 'b2b_stack_cross_sell' },
          { name: 'stage', value: String(dueStage) },
          { name: 'slug', value: slug },
        ],
      });

      if (!emailResult.success) {
        errors += 1;
        continue;
      }

      const advanced = await advanceLeadCrossSellStage(
        db,
        lead.leadId,
        tenantScopeId,
        dueStage,
        nowIso,
      );
      if (!advanced) {
        skipped += 1;
        continue;
      }

      sent += 1;
      dispatches.push({
        leadId: lead.leadId,
        email: lead.email,
        stage: dueStage,
        recommendedSlug: slug,
        ownedEmailUrl,
        unsubscribeUrl,
        provider: emailResult.provider,
      });
    } catch {
      errors += 1;
    }
  }

  return {
    tenantScopeId,
    scanned: leads.length,
    sent,
    skipped,
    errors,
    dispatches,
  };
}
