'use client';

import { useTranslations } from 'next-intl';
import { Button, Badge, Card, CardContent, CardFooter } from '@/components/stitch/ui';

interface VideoPreviewProps {
  resultUrl: string;
  jobId: string;
  onDownload: () => void;
  onRetry: () => void;
}

export function VideoPreview({
  resultUrl,
  jobId,
  onDownload,
  onRetry,
}: VideoPreviewProps) {
  const tr = useTranslations('videoStudio');

  return (
    <Card variant="elevated" padding="lg" className="w-full">
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-label-sm font-medium text-on-surface">
            {tr('previewLabel')}
          </span>
          <Badge variant="soft" color="success">
            {tr('statusCompleted')}
          </Badge>
        </div>
        <div className="aspect-video bg-[var(--studio-stage-bg)] rounded-xl overflow-hidden flex items-center justify-center">
          <video
            src={resultUrl}
            controls
            autoPlay
            muted
            playsInline
            className="w-full h-full object-cover"
            aria-label={tr('playVideo')}
          />
        </div>
        <p className="text-body-sm text-outline/70 text-center">
          {jobId}
        </p>
      </CardContent>
      <CardFooter className="space-y-3">
        <Button variant="outline" size="lg" fullWidth onClick={onDownload}>
          ⬇ {tr('downloadMp4')}
        </Button>
        <Button variant="outline" size="lg" fullWidth onClick={onRetry}>
          {tr('errorRetry')}
        </Button>
      </CardFooter>
    </Card>
  );
}
