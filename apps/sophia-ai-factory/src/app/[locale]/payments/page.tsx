import { cookies, headers } from 'next/headers';
import PaymentsPage, { type PaymentItem, type PaymentSummaryStat } from '@/components/stitch/screens/payments/payments-page';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { resolveRequestWorkspace } from '@/seed/auth/workspace-access';
import { enforceCommercialFeatureForUser } from '@/seed/config/enforce-commercial-feature-server';
import { getD1 } from '@/seed/db/client';
import { logger } from '@/seed/utils/logger-utility';
import { toError } from '@/seed/utils/to-error';

export const dynamic = 'force-dynamic';

interface PaymentAggregateRow {
  total_count: number;
  paid_cents: number;
  month_cents: number;
  pending_cents: number;
  refunded_cents: number;
  pending_count: number;
  refunded_count: number;
}

interface PendingOrderRow {
  order_id: string;
  created_at: string | null;
  amount_usd_cents: number;
  status: string;
  tier: string | null;
  payment_method: string | null;
  customer_email: string | null;
  invoice_id: string | null;
  invoice_legal_name: string | null;
  contract_number: string | null;
}

export default async function PaymentsRoute() {
  const user = await getCurrentUser();
  let initialPayments: PaymentItem[] = [];
  let initialStats: PaymentSummaryStat[] | undefined;
  let loadError: string | undefined;

  if (user) {
    try {
      const db = await getD1();
      if (!db) {
        loadError = 'Unable to connect to the billing database. Please try again later.';
      } else {
        const [cookieStore, headerStore, invoiceGate] = await Promise.all([
          cookies(),
          headers(),
          enforceCommercialFeatureForUser(user.id, 'multi_tenant_saas_billing'),
        ]);

        const workspace = await resolveRequestWorkspace({
          userId: user.id,
          db,
          cookies: cookieStore,
          headers: headerStore,
        });

        if (!workspace.ok) {
          loadError = workspace.error;
        } else {
          const workspaceId = workspace.workspaceId;
          const canViewInvoices = invoiceGate.ok;
          const monthPrefix = new Date().toISOString().slice(0, 7);

          const [aggregateRow, rowsResult] = await Promise.all([
            db
              .prepare(
                `SELECT
                  COUNT(*) AS total_count,
                  COALESCE(SUM(CASE WHEN po.status IN ('paid', 'completed', 'finished') THEN po.amount_usd_cents ELSE 0 END), 0) AS paid_cents,
                  COALESCE(SUM(CASE WHEN po.status IN ('paid', 'completed', 'finished') AND substr(COALESCE(po.created_at, ''), 1, 7) = ?3 THEN po.amount_usd_cents ELSE 0 END), 0) AS month_cents,
                  COALESCE(SUM(CASE WHEN po.status = 'pending' THEN po.amount_usd_cents ELSE 0 END), 0) AS pending_cents,
                  COALESCE(SUM(CASE WHEN po.status = 'refunded' THEN po.amount_usd_cents ELSE 0 END), 0) AS refunded_cents,
                  COALESCE(SUM(CASE WHEN po.status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_count,
                  COALESCE(SUM(CASE WHEN po.status = 'refunded' THEN 1 ELSE 0 END), 0) AS refunded_count
                FROM pending_orders po
                LEFT JOIN invoices i ON i.id = po.invoice_id
                LEFT JOIN enterprise_contracts ec ON ec.id = po.contract_id
                WHERE (
                  ((po.invoice_id IS NOT NULL OR po.contract_id IS NOT NULL) AND COALESCE(i.org_id, ec.org_id) = ?2)
                  OR (po.invoice_id IS NULL AND po.contract_id IS NULL AND po.user_id = ?1)
                )`
              )
              .bind(user.id, workspaceId, monthPrefix)
              .first<PaymentAggregateRow>(),
            db
              .prepare(
                `SELECT
                  po.order_id,
                  po.created_at,
                  po.amount_usd_cents,
                  po.status,
                  po.tier,
                  po.payment_method,
                  po.customer_email,
                  i.id AS invoice_id,
                  i.legal_name AS invoice_legal_name,
                  ec.contract_number AS contract_number
                FROM pending_orders po
                LEFT JOIN invoices i ON i.id = po.invoice_id
                LEFT JOIN enterprise_contracts ec ON ec.id = po.contract_id
                WHERE (
                  ((po.invoice_id IS NOT NULL OR po.contract_id IS NOT NULL) AND COALESCE(i.org_id, ec.org_id) = ?2)
                  OR (po.invoice_id IS NULL AND po.contract_id IS NULL AND po.user_id = ?1)
                )
                ORDER BY po.created_at DESC
                LIMIT 50`
              )
              .bind(user.id, workspaceId)
              .all<PendingOrderRow>(),
          ]);

          const rows = rowsResult.results ?? [];

          initialPayments = rows.map((r) => {
            const normalizedStatus: PaymentItem['status'] =
              r.status === 'paid' || r.status === 'completed' || r.status === 'finished'
                ? 'paid'
                : r.status === 'refunded'
                  ? 'refunded'
                  : r.status === 'failed'
                    ? 'failed'
                    : 'pending';

            return {
              id: r.order_id,
              orderId: r.order_id,
              invoiceId: canViewInvoices && r.invoice_id ? r.invoice_id : null,
              date: r.created_at || '',
              customer: r.invoice_legal_name || r.contract_number || r.tier || 'Subscription',
              email: r.customer_email || user.email || '',
              amount: `$${((r.amount_usd_cents || 0) / 100).toFixed(2)}`,
              status: normalizedStatus,
              method: r.payment_method || 'NOWPayments',
            };
          });

          const totalCount = aggregateRow?.total_count ?? 0;
          const paidCents = aggregateRow?.paid_cents ?? 0;
          const monthCents = aggregateRow?.month_cents ?? 0;
          const pendingCents = aggregateRow?.pending_cents ?? 0;
          const refundedCents = aggregateRow?.refunded_cents ?? 0;
          const pendingCount = aggregateRow?.pending_count ?? 0;
          const refundedCount = aggregateRow?.refunded_count ?? 0;

          initialStats = [
            { label: 'Total Paid', value: `$${(paidCents / 100).toFixed(2)}`, change: `${totalCount} orders`, trend: paidCents > 0 ? 'up' : 'neutral' },
            { label: 'This Month', value: `$${(monthCents / 100).toFixed(2)}`, change: monthPrefix, trend: monthCents > 0 ? 'up' : 'neutral' },
            { label: 'Pending', value: `$${(pendingCents / 100).toFixed(2)}`, change: `${pendingCount} items`, trend: 'neutral' },
            { label: 'Refunded', value: `$${(refundedCents / 100).toFixed(2)}`, change: `${refundedCount} items`, trend: refundedCents > 0 ? 'down' : 'neutral' },
          ];
        }
      }
    } catch (error) {
      logger.error('[payments] Failed to load payment records', toError(error));
      loadError = 'Unable to load payment records. Please try again later.';
    }
  }

  return (
    <PaymentsPage
      initialPayments={initialPayments}
      initialStats={initialStats}
      loadError={loadError}
    />
  );
}
