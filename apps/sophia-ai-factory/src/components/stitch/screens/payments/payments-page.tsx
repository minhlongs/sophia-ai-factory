'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Search, Filter, Download, CreditCard, Calendar, Clock, RotateCcw, AlertCircle } from 'lucide-react';
import { DashboardLayout, Card, StatCard, type StatCardIconColor, Button, Input } from '@/components/stitch';
import { PaymentsTableSection } from './payments-table-section';

export interface PaymentItem {
  id: string;
  orderId?: string;
  invoiceId?: string | null;
  date: string;
  customer: string;
  email: string;
  amount: string;
  status: 'paid' | 'pending' | 'refunded' | 'failed';
  /**
   * Strictly compliant with Sophia AI Factory Constitution:
   * Primary: NOWPayments USDT (TRC20/ERC20)
   * Backup Domestic: PayOS (VietQR)
   * PayPal & Stripe customer billing are BANNED.
   */
  method: 'NOWPayments (USDT)' | 'PayOS (VietQR)' | 'NOWPayments' | 'PayOS' | string;
}

export interface PaymentSummaryStat {
  label: string;
  value: string;
  change: string;
  trend: 'up' | 'down' | 'neutral';
}

export interface PaymentsPageProps {
  initialPayments?: PaymentItem[];
  initialStats?: PaymentSummaryStat[];
  loadError?: string;
}

export const DEFAULT_ZERO_STATS: PaymentSummaryStat[] = [
  { label: 'Total Paid', value: '$0.00', change: '0%', trend: 'neutral' },
  { label: 'This Month', value: '$0.00', change: '0%', trend: 'neutral' },
  { label: 'Pending', value: '$0.00', change: '0 items', trend: 'neutral' },
  { label: 'Refunded', value: '$0.00', change: '0%', trend: 'neutral' },
];

export const EMPTY_PAYMENTS: PaymentItem[] = [];

export default function PaymentsPage({
  initialPayments,
  initialStats,
  loadError,
}: PaymentsPageProps = {}) {
  const t = useTranslations('stitch.payments');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PaymentItem['status']>('all');

  const localizedDefaultStats: PaymentSummaryStat[] = [
    { label: t('totalPaid'), value: '$0.00', change: '0%', trend: 'neutral' },
    { label: t('thisMonth'), value: '$0.00', change: '0%', trend: 'neutral' },
    { label: t('pending'), value: '$0.00', change: '0 items', trend: 'neutral' },
    { label: t('refunded'), value: '$0.00', change: '0%', trend: 'neutral' },
  ];

  const errorStats: PaymentSummaryStat[] = [
    { label: t('totalPaid'), value: '—', change: '—', trend: 'neutral' },
    { label: t('thisMonth'), value: '—', change: '—', trend: 'neutral' },
    { label: t('pending'), value: '—', change: '—', trend: 'neutral' },
    { label: t('refunded'), value: '—', change: '—', trend: 'neutral' },
  ];

  const paymentsList = initialPayments ?? EMPTY_PAYMENTS;
  const statsList = loadError ? errorStats : (initialStats ?? localizedDefaultStats);

  const filteredPayments = paymentsList.filter((item) => {
    const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
    const matchesSearch =
      item.customer.toLowerCase().includes(search.toLowerCase()) ||
      item.email.toLowerCase().includes(search.toLowerCase()) ||
      item.method.toLowerCase().includes(search.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const handleExportCsv = () => {
    const header = 'id,date,customer,email,amount,status,method\n';
    const csvRows = filteredPayments
      .map((p) => [p.orderId ?? p.id, p.date, p.customer, p.email, p.amount, p.status, p.method].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([header + csvRows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sophia-payments-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const cycleFilter = () => {
    const order: Array<'all' | PaymentItem['status']> = ['all', 'paid', 'pending', 'refunded', 'failed'];
    setStatusFilter((prev) => order[(order.indexOf(prev) + 1) % order.length]);
  };

  return (
    <DashboardLayout
      title={t('title')}
      subtitle={t('subtitle')}
      actions={
        <Button variant="outline" onClick={handleExportCsv} iconLeft={<Download className="w-4 h-4" />}>
          {t('export')}
        </Button>
      }
    >
      {loadError ? (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold">{t('loadErrorTitle')}</p>
            <p className="text-destructive/90">{loadError || t('loadErrorDesc')}</p>
          </div>
        </div>
      ) : null}

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {statsList.map((stat, idx) => {
          const icons = [CreditCard, Calendar, Clock, RotateCcw];
          const colors: StatCardIconColor[] = ['indigo', 'emerald', 'amber', 'rose'];
          const Icon = icons[idx] || CreditCard;
          const color = colors[idx] || 'primary';

          return (
            <StatCard
              key={idx}
              label={stat.label}
              value={stat.value}
              icon={Icon}
              iconColor={color}
              trend={{
                value: stat.change,
                isPositive: stat.trend === 'up',
                isNeutral: stat.trend === 'neutral',
              }}
            />
          );
        })}
      </div>

      {/* Search & Filter */}
      <Card className="mb-xl" padding="md">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative w-full sm:w-auto sm:flex-1 sm:max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
            <Input
              placeholder={t('searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 h-10 w-full"
            />
          </div>
          <Button variant="outline" size="md" onClick={cycleFilter} iconLeft={<Filter className="w-4 h-4" />} className="w-full sm:w-auto">
            {t('filter')}: {statusFilter.toUpperCase()}
          </Button>
        </div>
      </Card>

      {/* Payments Table / Clean Empty State */}
      <PaymentsTableSection payments={filteredPayments} />
    </DashboardLayout>
  );
}
