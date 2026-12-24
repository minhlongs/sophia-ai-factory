'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button, Card, CardContent, CardFooter } from '@/components/stitch/ui';

interface CostEstimateDisplayProps {
  cost: { estimatedCostUsd: number | null; authorized: boolean; reason: string | null };
  onConfirm: (confirmed: boolean) => void;
  onBack: () => void;
}

export function CostEstimateDisplay({
  cost,
  onConfirm,
  onBack,
}: CostEstimateDisplayProps) {
  const tr = useTranslations('videoStudio');
  const [confirmed, setConfirmed] = useState(false);

  const amount = cost.estimatedCostUsd ?? 0;
  const authorized = cost.authorized;
  const canConfirm = authorized && confirmed && amount > 0;

  return (
    <Card variant="elevated" padding="lg" className="w-full">
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-label-sm font-medium text-on-surface">
            {tr('estimatedCost')}
          </span>
          <span className="text-lg font-semibold text-on-surface">
            ${amount.toFixed(2)}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-body-sm text-outline/70">{tr('costPerVideo')}</span>
          <span className="text-body-sm text-outline/70">{tr('paidByYou')}</span>
        </div>
        {!authorized && (
          <div className="flex items-start gap-2 p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl">
            <span className="shrink-0 text-amber-800 dark:text-amber-400">⚠</span>
            <span className="text-body-sm text-outline">
              {cost.reason || tr('costAuthRequired')}
            </span>
          </div>
        )}
        <div className="flex items-start gap-3">
          <input
            type="checkbox"
            id="confirm-spending"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            disabled={!authorized}
            className="w-4 h-4 shrink-0 mt-0.5"
          />
          <label
            htmlFor="confirm-spending"
            className="text-body-sm text-on-surface cursor-pointer select-none"
          >
            {tr('confirmSpending')} — ${amount.toFixed(2)}
          </label>
        </div>
      </CardContent>
      <CardFooter className="space-y-3">
        <Button
          variant="primary"
          size="lg"
          fullWidth
          disabled={!canConfirm}
          onClick={() => onConfirm(true)}
        >
          {tr('generateButton')}
        </Button>
        <Button variant="outline" size="lg" fullWidth onClick={onBack}>
          {tr('confirmSpending')}
        </Button>
      </CardFooter>
    </Card>
  );
}
