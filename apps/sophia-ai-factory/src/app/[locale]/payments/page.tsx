import PaymentsPage, { type PaymentItem, type PaymentSummaryStat } from '@/components/stitch/screens/payments/payments-page';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { getD1 } from '@/seed/db/client';

export const dynamic = 'force-dynamic';

export default async function PaymentsRoute() {
  const user = await getCurrentUser();
  let initialPayments: PaymentItem[] = [];
  let initialStats: PaymentSummaryStat[] | undefined;

  if (user) {
    const db = await getD1();
    if (db) {
      const rows = await db
        .prepare(
          `SELECT id, created_at, amount_cents, status, plan_tier, payment_provider
           FROM orders WHERE user_id = ?1 ORDER BY created_at DESC LIMIT 50`,
        )
        .bind(user.id)
        .all<{
          id: string;
          created_at: string;
          amount_cents: number;
          status: string;
          plan_tier: string | null;
          payment_provider: string | null;
        }>()
        .then((r) => r.results)
        .catch(() => []);

      initialPayments = rows.map((r) => {
        const normalizedStatus: PaymentItem['status'] =
          r.status === 'paid' || r.status === 'completed'
            ? 'paid'
            : r.status === 'refunded'
              ? 'refunded'
              : r.status === 'failed'
                ? 'failed'
                : 'pending';
        return {
          id: r.id,
          date: r.created_at,
          customer: r.plan_tier || 'Subscription',
          email: user.email || '',
          amount: `$${((r.amount_cents || 0) / 100).toFixed(2)}`,
          status: normalizedStatus,
          method: r.payment_provider || 'NOWPayments',
        };
      });

      const paidCents = rows.filter((r) => r.status === 'paid' || r.status === 'completed').reduce((s, r) => s + (r.amount_cents || 0), 0);
      const pendingCents = rows.filter((r) => r.status === 'pending').reduce((s, r) => s + (r.amount_cents || 0), 0);
      const refundedCents = rows.filter((r) => r.status === 'refunded').reduce((s, r) => s + (r.amount_cents || 0), 0);
      const monthPrefix = new Date().toISOString().slice(0, 7);
      const monthCents = rows
        .filter((r) => (r.status === 'paid' || r.status === 'completed') && String(r.created_at).startsWith(monthPrefix))
        .reduce((s, r) => s + (r.amount_cents || 0), 0);

      initialStats = [
        { label: 'Total Revenue', value: `$${(paidCents / 100).toFixed(2)}`, change: `${rows.length} orders`, trend: paidCents > 0 ? 'up' : 'neutral' },
        { label: 'This Month', value: `$${(monthCents / 100).toFixed(2)}`, change: monthPrefix, trend: monthCents > 0 ? 'up' : 'neutral' },
        { label: 'Pending', value: `$${(pendingCents / 100).toFixed(2)}`, change: `${rows.filter((r) => r.status === 'pending').length} items`, trend: 'neutral' },
        { label: 'Refunded', value: `$${(refundedCents / 100).toFixed(2)}`, change: `${rows.filter((r) => r.status === 'refunded').length} items`, trend: refundedCents > 0 ? 'down' : 'neutral' },
      ];
    }
  }

  return <PaymentsPage initialPayments={initialPayments} initialStats={initialStats} />;
}
