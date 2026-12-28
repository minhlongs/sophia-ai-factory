/**
 * POST /api/geo/b2b-vault/capture
 *
 * Captures a deterministic B2B SaaS TCO & ROI scenario permalink (`/s/[scenarioId]`)
 * and optionally enrolls a buyer into Double-Opt-In 24/7 Price-Drift Alerts & Verified
 * Stack Perks (sending Email #0 via Cloudflare Email Service with RFC 8058 1-click unsubscribe).
 *
 * Security invariants:
 * - Recomputes `leadScore` and `leadTier` strictly server-side (ignores client tampering).
 * - Stores only SHA-256 hash of verify token in D1 (`verify_token_hash`).
 * - Enforces IP rate limiting via `checkRateLimit`.
 * - Scopes all D1 records by `tenant_scope_id`.
 *
 * @module app/api/geo/b2b-vault/capture/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getD1 } from '@/seed/db/client';
import { checkRateLimit, getClientIdentifier } from '@/seed/security/rate-limiting-middleware';
import { sendEmail } from '@/tree/email/sender';
import { formatUsdFromCents } from '@/tree/affiliate/geo-landing/geo-roi-calculator';
import {
  applyWorkEmailLeadScoreBonus,
  classifyB2bLeadEmail,
  computeServerSideScenarioRoi,
  detectTrafficChannel,
  resolveCanonicalVaultOrigin,
  resolveEditorialSurfaceBranding,
  sha256Hex,
  signUnsubscribeToken,
} from '@/tree/affiliate/b2b-vault';
import {
  generateUrlSafeId,
  saveB2bScenario,
  upsertB2bStackLead,
} from '@/forest/b2b-vault';

const CAPTURE_SCHEMA = z.object({
  slug: z.string().trim().min(1).max(120),
  mode: z.enum(['review', 'compare']).default('review'),
  locale: z.enum(['vi', 'en']).default('en'),
  monthlyUnits: z.coerce.number().int().min(1).max(100_000),
  teamSeats: z.coerce.number().int().min(1).max(500),
  hourlyLaborRateCents: z.coerce.number().int().min(500).max(100_000),
  usageMode: z.enum(['one_off', 'scheduled_recurring', 'ai_automation_continuous']),
  email: z.string().trim().max(254).optional(),
  watchPriceDrift: z.boolean().optional().default(true),
  trafficQuerySnapshot: z.record(z.string(), z.string()).optional(),
  creatorRef: z.string().trim().regex(/^[a-zA-Z0-9_-]{1,64}$/).optional(),
});

function sanitizeRefCookie(raw: string | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned.length > 0 ? cleaned : null;
}

function resolveCookiePartnerRef(request: NextRequest): string | null {
  const fromStore =
    request.cookies.get('sophia_ref')?.value ??
    request.cookies.get('affiliate_ref')?.value ??
    request.cookies.get('ref')?.value;
  const parsedFromStore = sanitizeRefCookie(fromStore);
  if (parsedFromStore) return parsedFromStore;

  const rawHeader = request.headers.get('cookie') ?? '';
  for (const part of rawHeader.split(';')) {
    const [rawKey, ...rest] = part.trim().split('=');
    const key = rawKey?.trim();
    if (key === 'sophia_ref' || key === 'affiliate_ref' || key === 'ref') {
      const candidate = sanitizeRefCookie(rest.join('=').trim());
      if (candidate) return candidate;
    }
  }
  return null;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildVerifyHtmlBlock(
  verifyUrl: string | null,
  isVi: boolean,
  watchPriceDrift: boolean,
): string {
  if (!verifyUrl) return '';
  const heading = isVi ? 'Bước Xác Nhận 2 Lớp (Double Opt-In):' : 'Double Opt-In Confirmation Required:';
  const body = isVi
    ? watchPriceDrift
      ? 'Bấm nút bên dưới để kích hoạt cảnh báo biến động giá 24/7 và nhận ưu đãi đối tác xác minh.'
      : 'Bấm nút bên dưới để xác nhận email và nhận ưu đãi đối tác xác minh.'
    : watchPriceDrift
      ? 'Click below to confirm your email and activate 24/7 SaaS Price-Drift Alerts & Verified Stack Perks.'
      : 'Click below to confirm your email and unlock Verified Stack Perks.';
  const cta = isVi ? 'Xác Nhận Email & Kích Hoạt Watchdog' : 'Confirm Email & Activate Watchdog';
  return [
    `<div style="margin:20px 0;padding:16px;border:1px solid #cbd5e1;border-radius:10px;background:#f8fafc">`,
    `<p style="margin:0 0 10px 0"><strong>${escapeHtml(heading)}</strong> ${escapeHtml(body)}</p>`,
    `<a href="${escapeHtml(verifyUrl)}" style="display:inline-block;padding:10px 18px;background:#0f172a;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600">${escapeHtml(cta)}</a>`,
    `</div>`,
  ].join('\n');
}

function getReportEmailCopy(isVi: boolean, brandLabel: string, toolName: string) {
  return isVi
    ? {
        subject: `[${brandLabel}] Báo Cáo TCO ${toolName} & Xác Nhận Cảnh Báo Biến Động Giá`,
        heading: `Báo Cáo TCO & Hòa Vốn: ${toolName}`,
        spendLabel: 'Chi phí SaaS ước tính / tháng',
        savingsLabel: 'Tiết kiệm ròng ước tính / tháng',
        breakEvenLabel: 'Ngày hòa vốn ước tính',
        permalinkCta: 'Mở Link Báo Cáo TCO Chia Sẻ Được',
        unsubPrompt: 'Không muốn nhận thêm thông báo?',
        unsubCta: 'Hủy đăng ký 1 chạm',
      }
    : {
        subject: `[${brandLabel}] Your Board-Ready ${toolName} TCO Report & Price-Drift Watchdog`,
        heading: `Board-Ready TCO & Break-Even Report: ${toolName}`,
        spendLabel: 'Estimated SaaS Spend / mo',
        savingsLabel: 'Estimated Net Monthly Savings',
        breakEvenLabel: 'Estimated Break-Even',
        permalinkCta: 'Open Shareable TCO Permalink',
        unsubPrompt: 'Prefer no further alerts?',
        unsubCta: '1-Click Unsubscribe',
      };
}

function buildDay0ReportEmail(params: {
  readonly locale: 'vi' | 'en';
  readonly brandLabel: string;
  readonly toolName: string;
  readonly permalinkUrl: string;
  readonly verifyUrl: string | null;
  readonly unsubscribeUrl: string;
  readonly spendCents: number;
  readonly savingsCents: number;
  readonly breakEvenDays: number | null;
  readonly watchPriceDrift: boolean;
}): { readonly subject: string; readonly html: string; readonly text: string } {
  const isVi = params.locale === 'vi';
  const copy = getReportEmailCopy(isVi, params.brandLabel, params.toolName);
  const spend = formatUsdFromCents(params.spendCents);
  const savings = formatUsdFromCents(params.savingsCents);
  const breakEven = params.breakEvenDays !== null ? `${params.breakEvenDays}d` : '—';
  const verifyBlock = buildVerifyHtmlBlock(params.verifyUrl, isVi, params.watchPriceDrift);

  const html = [
    `<div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;line-height:1.55">`,
    `<p style="font-size:12px;color:#475569;text-transform:uppercase;letter-spacing:0.06em">${escapeHtml(params.brandLabel)}</p>`,
    `<h2 style="margin:8px 0">${escapeHtml(copy.heading)}</h2>`,
    `<ul style="padding-left:18px">`,
    `<li><strong>${copy.spendLabel}:</strong> ${escapeHtml(spend)}</li>`,
    `<li><strong>${copy.savingsLabel}:</strong> ${escapeHtml(savings)}</li>`,
    `<li><strong>${copy.breakEvenLabel}:</strong> ${escapeHtml(breakEven)}</li>`,
    `</ul>`,
    `<p><a href="${escapeHtml(params.permalinkUrl)}" style="display:inline-block;padding:12px 20px;background:#4338ca;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600">${escapeHtml(copy.permalinkCta)}</a></p>`,
    verifyBlock,
    `<hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0" />`,
    `<p style="font-size:12px;color:#64748b">${escapeHtml(copy.unsubPrompt)} <a href="${escapeHtml(params.unsubscribeUrl)}">${escapeHtml(copy.unsubCta)}</a>.</p>`,
    `</div>`,
  ]
    .filter(Boolean)
    .join('\n');

  const text = [
    `${params.brandLabel} — ${params.toolName}`,
    `Estimated SaaS Spend / mo: ${spend}`,
    `Estimated Net Monthly Savings: ${savings}`,
    `Estimated Break-Even: ${breakEven}`,
    `Shareable Permalink: ${params.permalinkUrl}`,
    params.verifyUrl ? `Confirm Email (Double Opt-In): ${params.verifyUrl}` : '',
    `1-Click Unsubscribe: ${params.unsubscribeUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  return { subject: copy.subject, html, text };
}

async function dispatchDay0ReportEmail(params: {
  readonly to: string;
  readonly unsubscribeUrl: string;
  readonly slug: string;
  readonly emailContent: { readonly subject: string; readonly html: string; readonly text: string };
}): Promise<{ success: boolean; provider: 'cloudflare-email' | 'dry-run' }> {
  try {
    return await sendEmail({
      to: params.to,
      subject: params.emailContent.subject,
      html: params.emailContent.html,
      text: params.emailContent.text,
      headers: {
        'List-Unsubscribe': `<${params.unsubscribeUrl}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      },
      tags: [
        { name: 'category', value: 'b2b_stack_tco_report' },
        { name: 'slug', value: params.slug },
      ],
    });
  } catch {
    return { success: false, provider: 'dry-run' };
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const clientIp = getClientIdentifier(request);
  const rl = await checkRateLimit(clientIp, {
    identifier: 'geo_b2b_vault_capture',
    maxRequests: 20,
    windowSeconds: 60,
  });
  if (!rl.success) {
    return NextResponse.json(
      { ok: false, error: 'Too many requests. Please try again shortly.' },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const parsed = CAPTURE_SCHEMA.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: 'Validation failed.', details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const db = await getD1();
  if (!db) {
    return NextResponse.json(
      { ok: false, error: 'Database unavailable.' },
      { status: 503 },
    );
  }

  const hostHeader = request.headers.get('host');
  const branding = resolveEditorialSurfaceBranding(hostHeader);
  const computed = computeServerSideScenarioRoi({
    slug: data.slug,
    mode: data.mode,
    locale: data.locale,
    monthlyUnits: data.monthlyUnits,
    teamSeats: data.teamSeats,
    hourlyLaborRateCents: data.hourlyLaborRateCents,
    usageMode: data.usageMode,
  });

  const rawEmail = data.email?.trim() ?? '';
  let finalLeadScore = computed.leadScore;
  let finalLeadTier = computed.leadTier;
  let classifiedEmail: Extract<ReturnType<typeof classifyB2bLeadEmail>, { ok: true }> | null = null;

  if (rawEmail.length > 0) {
    const emailCheck = classifyB2bLeadEmail(rawEmail);
    if (!emailCheck.ok) {
      return NextResponse.json(
        { ok: false, code: emailCheck.code, error: emailCheck.message },
        { status: 400 },
      );
    }
    classifiedEmail = emailCheck;
    const boosted = applyWorkEmailLeadScoreBonus(computed.leadScore, emailCheck.isWorkEmail);
    finalLeadScore = boosted.leadScore;
    finalLeadTier = boosted.leadTier;
  }

  const creatorRefCode = data.creatorRef ?? resolveCookiePartnerRef(request);
  const savedScenario = await saveB2bScenario(db, {
    tenantScopeId: branding.tenantScopeId,
    slug: computed.slug,
    mode: data.mode,
    locale: data.locale,
    monthlyUnits: computed.monthlyUnits,
    teamSeats: computed.teamSeats,
    hourlyRateCents: computed.hourlyLaborRateCents,
    usageMode: computed.usageMode,
    estimatedSpendCents: computed.estimatedSpendCents,
    estimatedSavingsCents: computed.estimatedSavingsCents,
    breakEvenDays: computed.breakEvenDays,
    leadScore: finalLeadScore,
    leadTier: finalLeadTier,
    creatorRefCode,
  });

  const permalinkPath = `/${data.locale}/s/${savedScenario.scenarioId}`;

  if (!classifiedEmail) {
    return NextResponse.json(
      {
        ok: true,
        scenarioId: savedScenario.scenarioId,
        permalinkPath,
        leadScore: finalLeadScore,
        leadTier: finalLeadTier,
        emailDispatched: false,
      },
      { status: 201 },
    );
  }

  const rawVerifyToken = generateUrlSafeId(32);
  const verifyTokenHash = await sha256Hex(rawVerifyToken);
  const trafficChannel = detectTrafficChannel(data.trafficQuerySnapshot);

  const lead = await upsertB2bStackLead(db, {
    tenantScopeId: branding.tenantScopeId,
    email: classifiedEmail.normalizedEmail,
    emailDomain: classifiedEmail.emailDomain,
    isWorkEmail: classifiedEmail.isWorkEmail,
    latestScenarioId: savedScenario.scenarioId,
    primaryNiche: computed.primaryNiche,
    watchedSlug: computed.slug,
    leadScore: finalLeadScore,
    leadTier: finalLeadTier,
    firstTrafficChannel: trafficChannel,
    creatorRefCode,
    verifyTokenHash,
    watchPriceDrift: data.watchPriceDrift,
    explicitReOptIn: true,
  });

  if (lead.unsubscribedAt !== null) {
    return NextResponse.json(
      {
        ok: true,
        scenarioId: savedScenario.scenarioId,
        permalinkPath,
        leadId: lead.leadId,
        leadScore: lead.leadScore,
        leadTier: lead.leadTier,
        isWorkEmail: classifiedEmail.isWorkEmail,
        emailDispatched: false,
        doubleOptInRequired: false,
      },
      { status: 201 },
    );
  }

  const origin = resolveCanonicalVaultOrigin(hostHeader);
  const permalinkUrl = `${origin}${permalinkPath}`;
  const verifyUrl = !lead.consentVerified
    ? `${origin}/api/geo/b2b-vault/verify?token=${encodeURIComponent(rawVerifyToken)}&locale=${data.locale}`
    : null;
  const unsubSig = await signUnsubscribeToken(lead.leadId, branding.tenantScopeId);
  const unsubscribeUrl = `${origin}/api/geo/b2b-vault/unsubscribe?lid=${encodeURIComponent(lead.leadId)}&tenant=${encodeURIComponent(branding.tenantScopeId)}&sig=${unsubSig}`;

  const emailContent = buildDay0ReportEmail({
    locale: data.locale,
    brandLabel: branding.brandName,
    toolName: computed.brandName,
    permalinkUrl,
    verifyUrl,
    unsubscribeUrl,
    spendCents: computed.estimatedSpendCents,
    savingsCents: computed.estimatedSavingsCents,
    breakEvenDays: computed.breakEvenDays,
    watchPriceDrift: data.watchPriceDrift,
  });

  const emailResult = await dispatchDay0ReportEmail({
    to: classifiedEmail.normalizedEmail,
    unsubscribeUrl,
    slug: computed.slug,
    emailContent,
  });

  return NextResponse.json(
    {
      ok: true,
      scenarioId: savedScenario.scenarioId,
      permalinkPath,
      leadId: lead.leadId,
      leadScore: lead.leadScore,
      leadTier: lead.leadTier,
      isWorkEmail: classifiedEmail.isWorkEmail,
      emailDispatched: emailResult.success,
      emailProvider: emailResult.provider,
      doubleOptInRequired: !lead.consentVerified,
    },
    { status: 201 },
  );
}
