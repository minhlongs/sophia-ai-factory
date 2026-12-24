'use client';

import { useTranslations } from 'next-intl';
import { AlertCircle } from 'lucide-react';
import { Button, Card, CardContent } from '@/components/stitch/ui';

interface FailureStateProps {
  error: string;
  onRetry: () => void;
  onBack: () => void;
}

export function FailureState({ error, onRetry, onBack }: FailureStateProps) {
  const tr = useTranslations('videoStudio');

  return (
    <Card
      variant="outlined"
      padding="lg"
      className="w-full border-destructive"
      role="alert"
      aria-live="polite"
    >
      <CardContent className="flex flex-col items-start gap-4">
        <div className="flex items-start gap-3 w-full">
          <AlertCircle className="h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
          <div className="flex-1">
            <h3 className="text-label-sm font-semibold text-destructive">
              {tr('errorTitle')}
            </h3>
            <p className="mt-xs text-body-sm text-outline">
              {error || tr('errorContactSupport')}
            </p>
          </div>
        </div>
        <div className="w-full space-y-2">
          <Button variant="destructive" size="lg" fullWidth onClick={onRetry}>
            {tr('errorRetry')}
          </Button>
          <Button variant="outline" size="lg" fullWidth onClick={onBack}>
            {tr('backToDashboard')}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
