import React from 'react';
import { cn } from '@/tree/components/setup-wizard/wizard-stepper';
import { STATUS_CONFIG } from './types';

interface QueueLegendProps {
  t: (key: string) => string;
}

export function QueueLegend({ t }: QueueLegendProps) {
  return (
    <div className="mt-6 rounded-2xl border border-outline-variant/20 bg-surface-container-low p-4 font-body">
      <h4 className="font-headline text-sm font-medium text-on-surface mb-3">
        {t('legend.title') || 'Status Legend'}
      </h4>
      <div className="flex flex-wrap gap-3 text-sm">
        {Object.entries(STATUS_CONFIG).map(([key, config]) => (
          <span
            key={key}
            className={cn(
              'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border',
              config.bg,
              config.color
            )}
          >
            {config.icon}
            {t(`status.${key}`) || config.label}
          </span>
        ))}
      </div>
    </div>
  );
}
