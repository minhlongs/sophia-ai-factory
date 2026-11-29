/**
 * GET /api/user/billing-history — returns tenant-scoped billing history
 * combining user_purchases rows and organization invoices.
 * Query params: filter (all|30|90 days)
 */

import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUserFromHeaders } from '@/seed/auth/better-auth-session';
import { createServerClient } from '@/seed/db/client';
import { globalRateLimiter, createRateLimitResponse } from '@/forest/middleware/rate-limiter';

interface PurchaseRow {
  id: string;
  kind: string;
  sku: string;
  amount_cents: number;
  status: string;
  created_at: number;
  paid_at: number | null;
  source?: 'purchase' | 'invoice';
  invoice_number?: string;
}

interface OrgMemberRow {
  org_id: string;
}

interface InvoiceRow {
  id: string;
  invoice_number: string;
  org_id: string;
  tier: string;
  billing_cycle: string;
  amount_cents: number;
  total_amount_cents: number | null;
  status: string;
  created_at: number | string;
  paid_at: number | string | null;
}

function toEpochSeconds(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? Math.floor(value) : null;
  }
  const numeric = Number(value);
  if (Number.isFinite(numeric)) {
    return Math.floor(numeric);
  }
  const parsedMs = Date.parse(value);
  return Number.isFinite(parsedMs) ? Math.floor(parsedMs / 1000) : null;
}

export async function GET(req: NextRequest) {
  const user = await getCurrentUserFromHeaders(req.headers);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const rl = globalRateLimiter.checkLimit(`billing-history:${user.id}`, { intervalMs: 60_000, maxRequests: 60 });
  if (!rl.allowed) return createRateLimitResponse(rl);

  const { searchParams } = new URL(req.url);
  const filter = searchParams.get('filter') ?? 'all';
  const nowSec = Math.floor(Date.now() / 1000);
  const cutoff =
    filter === '30'
      ? nowSec - 30 * 86400
      : filter === '90'
        ? nowSec - 90 * 86400
        : null;

  const db = createServerClient();

  let purchaseQuery = db
    .from('user_purchases')
    .select('id,kind,sku,amount_cents,status,created_at,paid_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (cutoff !== null) {
    purchaseQuery = purchaseQuery.gte('created_at', cutoff);
  }

  const { data: purchaseData, error: purchaseError } = await purchaseQuery;

  if (purchaseError) {
    return NextResponse.json({ error: 'Failed to fetch billing history' }, { status: 500 });
  }

  const purchases: PurchaseRow[] = ((purchaseData as unknown as PurchaseRow[]) ?? []).map((row) => ({
    ...row,
    source: 'purchase',
  }));

  // Resolve tenant-scoped organizations for the authenticated user
  const { data: memberData, error: memberError } = await db
    .from('org_members')
    .select('org_id')
    .eq('user_id', user.id);

  if (memberError) {
    return NextResponse.json({ error: 'Failed to fetch organization memberships' }, { status: 500 });
  }

  const orgIds = Array.from(
    new Set([
      `org-${user.id}`,
      ...((memberData as unknown as OrgMemberRow[]) ?? [])
        .map((m) => m.org_id)
        .filter((id): id is string => typeof id === 'string' && id.length > 0),
    ]),
  );

  const { data: invoiceData, error: invoiceError } = await db
    .from('invoices')
    .select('id,invoice_number,org_id,tier,billing_cycle,amount_cents,total_amount_cents,status,created_at,paid_at')
    .in('org_id', orgIds);

  if (invoiceError) {
    return NextResponse.json({ error: 'Failed to fetch invoice history' }, { status: 500 });
  }

  const invoiceRows: PurchaseRow[] = ((invoiceData as unknown as InvoiceRow[]) ?? [])
    .map((inv): PurchaseRow => {
      const createdAt = toEpochSeconds(inv.created_at) ?? 0;
      return {
        id: inv.id,
        kind: inv.billing_cycle === 'one_time' ? 'one_time' : 'subscription',
        sku: inv.tier || inv.invoice_number,
        amount_cents: inv.total_amount_cents ?? inv.amount_cents ?? 0,
        status: inv.status,
        created_at: createdAt,
        paid_at: toEpochSeconds(inv.paid_at),
        source: 'invoice',
        invoice_number: inv.invoice_number,
      };
    })
    .filter((row) => cutoff === null || row.created_at >= cutoff);

  const combined = [...purchases, ...invoiceRows].sort((a, b) => b.created_at - a.created_at);

  return NextResponse.json({ purchases: combined });
}
