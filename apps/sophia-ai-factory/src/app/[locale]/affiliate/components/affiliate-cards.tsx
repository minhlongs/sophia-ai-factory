import React from 'react';

export function StatCard({
  icon,
  value,
  label,
}: {
  icon: React.ReactNode;
  value: string;
  label: string;
}) {
  return (
    <div className="rounded-card border border-outline-variant/30 bg-surface-container p-6 text-center space-y-2">
      <div className="inline-flex p-2.5 rounded-xl bg-primary/15 text-primary">{icon}</div>
      <div className="font-headline text-2xl font-bold tabular-nums text-on-surface">{value}</div>
      <div className="text-sm text-on-surface-variant">{label}</div>
    </div>
  );
}

export function StepCard({
  step,
  title,
  description,
}: {
  step?: number;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-card border border-outline-variant/30 bg-surface-container p-6 space-y-2">
      {step !== undefined && (
        <div className="w-8 h-8 rounded-full bg-primary/15 text-primary text-sm font-bold tabular-nums flex items-center justify-center mb-3">
          {step}
        </div>
      )}
      <h3 className="font-headline font-semibold text-lg text-on-surface">{title}</h3>
      <p className="text-sm text-on-surface-variant leading-relaxed">{description}</p>
    </div>
  );
}
