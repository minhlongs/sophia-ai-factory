'use client';

import { useTranslations } from 'next-intl';
import { Button, Badge, Card, CardContent, CardFooter } from '@/components/stitch/ui';
import { StitchProgressMeter } from '@/components/stitch/ui/stitch-progress-meter';
import { Loader2 } from 'lucide-react';

interface GenerationStatusProps {
  jobId: string;
  status: 'pending' | 'processing' | 'completed' | 'failed' | undefined;
  progress: number;
  onRetry: () => void;
}

export function GenerationStatus({
  jobId,
  status,
  progress,
  onRetry,
}: GenerationStatusProps) {
  const tr = useTranslations('videoStudio');

  const statusLabel =
    status === 'processing' ? tr('statusProcessing') : tr('statusPending');

  return (
    <Card variant="elevated" padding="lg" className="w-full">
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-label-sm font-medium text-on-surface">
            {tr('generatingVideo')}
          </span>
          <Badge variant="soft" color="primary">
            {statusLabel}
          </Badge>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-body-sm text-outline">{jobId}</span>
            <span className="text-body-sm font-mono text-outline/70">
              {progress}%
            </span>
          </div>
          <StitchProgressMeter
            valuePct={progress}
            tone="indigo"
            ariaLabel={tr('generating')}
            className="h-2"
          />
        </div>
        <p className="text-body-sm text-outline/70">
          {tr('statusProcessing')}
        </p>
      </CardContent>
      <CardFooter>
        <Button
          variant="outline"
          size="lg"
          fullWidth
          disabled
          onClick={onRetry}
        >
          <Loader2 className="w-4 h-4 animate-spin mr-2" aria-hidden="true" />
          {tr('generating')}
        </Button>
      </CardFooter>
    </Card>
  );
}
