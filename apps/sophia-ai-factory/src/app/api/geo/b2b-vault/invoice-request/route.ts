/**
 * POST /api/geo/b2b-vault/invoice-request
 *
 * Persists a B2B Pure-USD Commercial Software License Invoice Request into D1
 * (`b2b_usd_invoice_requests`), permanently locking the 90-day `partner_ref_code`,
 * and dispatches a Pure-USD acknowledgement email via Cloudflare Email Service.
 *
 * @module app/api/geo/b2b-vault/invoice-request/route
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getD1 } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { checkRateLimit, getClientIdentifier } from '@/seed/security/rate-limiting-middleware';
import { sendEmail } from '@/tree/email/sender';
import {
  classifyB2bLeadEmail,
  resolveEditorialSurfaceBranding,
} from '@/tree/affiliate/b2b-vault';
import { createB2bUsdInvoiceRequest } from '@/forest/b2b-vault';

const INVOICE_REQUEST_SCHEMA = z.object({
  workEmail: z.string().trim().min(3).max(254),
  companyName: z.string().trim().min(2).max(120),
  tierCode: z.enum(['BASIC', 'PREMIUM', 'ENTERPRISE', 'MASTER']),
  billingRail: z.enum(['payoneer_ach_card', 'swift_usd_wire']).default('payoneer_ach_card'),
  intent: z.string().trim().max(80).optional(),
  partnerRef: z.string().trim().regex(/^[a-zA-Z0-9_-]{1,64}$/).optional(),
  notes: z.string().trim().max(500).optional(),
  locale: z.enum(['vi', 'en']).optional().default('en'),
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

function buildInvoiceAckEmail(params: {
  readonly locale: 'vi' | 'en';
  readonly invoiceRequestId: string;
  readonly companyName: string;
  readonly tierCode: string;
  readonly billingRail: string;
  readonly partnerRefCode: string | null;
}) {
  const isVi = params.locale === 'vi';
  const railLabel =
    params.billingRail === 'swift_usd_wire'
      ? 'International SWIFT USD Wire'
      : 'Payoneer B2B Billing (US ACH 1% / Corporate Card)';
  const subject = isVi
    ? `[Sophia AI Factory] Đã tiếp nhận yêu cầu Hóa đơn B2B Pure USD (${params.invoiceRequestId})`
    : `[Sophia AI Factory] B2B Pure-USD Invoice Request Received (${params.invoiceRequestId})`;
  const html = [
    `<div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;line-height:1.55">`,
    `<p style="font-size:12px;color:#475569;text-transform:uppercase;letter-spacing:0.06em">Sophia AI Factory • B2B Commercial Software License (Pure USD)</p>`,
    `<h2 style="margin:8px 0">${escapeHtml(isVi ? 'Xác Nhận Tiếp Nhận Yêu Cầu Hóa Đơn B2B USD' : 'B2B Pure-USD Invoice Request Confirmed')}</h2>`,
    `<ul style="padding-left:18px">`,
    `<li><strong>Request ID:</strong> <code>${escapeHtml(params.invoiceRequestId)}</code></li>`,
    `<li><strong>Organization:</strong> ${escapeHtml(params.companyName)}</li>`,
    `<li><strong>License Tier:</strong> ${escapeHtml(params.tierCode)}</li>`,
    `<li><strong>Pure-USD Settlement Rail:</strong> ${escapeHtml(railLabel)}</li>`,
    params.partnerRefCode ? `<li><strong>Partner Attribution:</strong> <code>${escapeHtml(params.partnerRefCode)}</code></li>` : '',
    `</ul>`,
    `<p style="font-size:13px;color:#475569">${escapeHtml(isVi ? 'Đội ngũ cấp phép B2B sẽ gửi hóa đơn USD chính thức kèm Hợp đồng bản quyền phần mềm thương mại trong vòng 24 giờ làm việc.' : 'Our B2B licensing desk will issue your official Pure-USD commercial invoice and software license agreement within 1 business day.')}</p>`,
    `</div>`,
  ].filter(Boolean).join('\n');

  const text = [
    `Sophia AI Factory — B2B Commercial Software License (Pure USD)`,
    `Request ID: ${params.invoiceRequestId}`,
    `Organization: ${params.companyName}`,
    `License Tier: ${params.tierCode}`,
    `Settlement Rail: ${railLabel}`,
    params.partnerRefCode ? `Partner Attribution: ${params.partnerRefCode}` : '',
  ].filter(Boolean).join('\n');

  return { subject, html, text };
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const clientIp = getClientIdentifier(request);
  const rl = await checkRateLimit(clientIp, {
    identifier: 'geo_b2b_invoice_request',
    maxRequests: 10,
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

  const parsed = INVOICE_REQUEST_SCHEMA.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: 'Validation failed.', details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const emailCheck = classifyB2bLeadEmail(data.workEmail);
  if (!emailCheck.ok) {
    return NextResponse.json(
      { ok: false, code: emailCheck.code, error: emailCheck.message },
      { status: 400 },
    );
  }

  const db = await getD1();
  if (!db) {
    return NextResponse.json({ ok: false, error: 'Database unavailable.' }, { status: 503 });
  }

  const branding = resolveEditorialSurfaceBranding(request.headers.get('host'));
  const partnerRefCode = data.partnerRef ?? resolveCookiePartnerRef(request);
  let saved;
  try {
    saved = await createB2bUsdInvoiceRequest(db, {
      tenantScopeId: branding.tenantScopeId,
      workEmail: emailCheck.normalizedEmail,
      emailDomain: emailCheck.emailDomain,
      isWorkEmail: emailCheck.isWorkEmail,
      companyName: data.companyName,
      tierCode: data.tierCode,
      billingRail: data.billingRail,
      intent: data.intent,
      partnerRefCode,
      notes: data.notes ?? null,
    });
  } catch (err) {
    logger.warn('[b2b-vault/invoice-request] Failed to persist invoice request', {
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json(
      { ok: false, error: 'Failed to record invoice request.' },
      { status: 500 },
    );
  }

  const ack = buildInvoiceAckEmail({
    locale: data.locale,
    invoiceRequestId: saved.invoiceRequestId,
    companyName: saved.companyName,
    tierCode: saved.tierCode,
    billingRail: saved.billingRail,
    partnerRefCode: saved.partnerRefCode,
  });

  let emailDispatched = false;
  try {
    const res = await sendEmail({
      to: saved.workEmail,
      subject: ack.subject,
      html: ack.html,
      text: ack.text,
      tags: [
        { name: 'category', value: 'b2b_usd_invoice_request' },
        { name: 'tier', value: saved.tierCode },
      ],
    });
    emailDispatched = res.success;
  } catch (err) {
    logger.warn('[b2b-vault/invoice-request] Failed to send acknowledgement email', {
      invoiceRequestId: saved.invoiceRequestId,
      error: err instanceof Error ? err.message : String(err),
    });
    emailDispatched = false;
  }

  return NextResponse.json(
    {
      ok: true,
      invoiceRequestId: saved.invoiceRequestId,
      tierCode: saved.tierCode,
      partnerRefCode: saved.partnerRefCode,
      emailDispatched,
    },
    { status: 201 },
  );
}
