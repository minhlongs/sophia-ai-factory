import * as React from 'react';
import { useTranslations } from 'next-intl';

interface RoiStatusBadgeProps {
  status: 'winner' | 'culled' | 'pending';
  className?: string;
}

export function RoiStatusBadge({ status, className = '' }: RoiStatusBadgeProps) {
  const t = useTranslations('Growth');

  let bgColor = 'bg-surface-container-high text-on-surface-variant';
  let dotColor = 'bg-outline';

  if (status === 'winner') {
    bgColor = 'bg-tertiary-container text-on-tertiary-container';
    dotColor = 'bg-tertiary';
  } else if (status === 'culled') {
    bgColor = 'bg-error-container text-on-error-container';
    dotColor = 'bg-error';
  } else if (status === 'pending') {
    bgColor = 'bg-primary-container text-on-primary-container';
    dotColor = 'bg-primary';
  }

  const labelKey = `status_${status}`;
  const label = t.has(labelKey) ? t(labelKey) : status.charAt(0).toUpperCase() + status.slice(1);

  return (
    <div className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${bgColor} ${className}`}>
      <span className={`mr-1.5 h-2 w-2 rounded-full ${dotColor}`} aria-hidden="true" />
      {label}
    </div>
  );
}
