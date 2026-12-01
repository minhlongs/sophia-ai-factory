'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { createRepurposeAction } from '@/app/actions/repurpose-action';
import { Card, CardContent, CardHeader, CardTitle } from '@/seed/components/ui/card';
import { Button } from '@/seed/components/ui/button';
import { Badge } from '@/seed/components/ui/badge';
import { Input } from '@/seed/components/ui/input';
import { toast } from 'sonner';
import {
  formatU21Timestamp,
  type U21Locale,
} from '@/components/stitch/v2/u21/u21-contract';

export interface RepurposeJob {
  id: string;
  sourceVideoId: string;
  userId: string;
  status: string;
  createdAt: string | number | null;
  updatedAt?: string | number | null;
}

interface RawRepurposeJob {
  id?: string;
  sourceVideoId?: string;
  source_video_id?: string;
  userId?: string;
  user_id?: string;
  status?: string;
  createdAt?: string | number | null;
  created_at?: string | number | null;
  updatedAt?: string | number | null;
  updated_at?: string | number | null;
}

function normalizeRepurposeJob(raw: RawRepurposeJob): RepurposeJob {
  return {
    id: raw.id ?? '',
    sourceVideoId: raw.sourceVideoId ?? raw.source_video_id ?? '',
    userId: raw.userId ?? raw.user_id ?? '',
    status: raw.status ?? 'pending',
    createdAt: raw.createdAt ?? raw.created_at ?? null,
    updatedAt: raw.updatedAt ?? raw.updated_at ?? null,
  };
}

const STATUS_COPY: Record<
  U21Locale,
  Record<string, { label: string; variant: 'default' | 'secondary' | 'outline' | 'destructive' }>
> = {
  vi: {
    pending: { label: 'Chờ xử lý', variant: 'secondary' },
    analyzing: { label: 'Đang phân tích', variant: 'default' },
    processing: { label: 'Đang xử lý', variant: 'default' },
    clips_ready: { label: 'Sẵn sàng clip', variant: 'outline' },
    completed: { label: 'Hoàn tất', variant: 'outline' },
    failed: { label: 'Thất bại', variant: 'destructive' },
  },
  en: {
    pending: { label: 'Pending', variant: 'secondary' },
    analyzing: { label: 'Analyzing', variant: 'default' },
    processing: { label: 'Processing', variant: 'default' },
    clips_ready: { label: 'Clips Ready', variant: 'outline' },
    completed: { label: 'Completed', variant: 'outline' },
    failed: { label: 'Failed', variant: 'destructive' },
  },
};

export function RepurposeWorkflowClient({
  jobs: initialJobs,
  locale = 'vi',
}: {
  jobs: RepurposeJob[];
  userId: string;
  locale?: U21Locale;
}) {
  const t = useTranslations('dashboard.repurpose');
  const [sourceVideoId, setSourceVideoId] = useState('');
  const [jobs, setJobs] = useState<RepurposeJob[]>(() =>
    initialJobs.map(normalizeRepurposeJob)
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  async function createJob() {
    const trimmed = sourceVideoId.trim();
    if (!trimmed) {
      const msg = t('enter_video_id');
      setErrorMessage(msg);
      setSuccessMessage(null);
      toast.error(msg);
      return;
    }
    setErrorMessage(null);
    setSuccessMessage(null);
    startTransition(async () => {
      try {
        const result = await createRepurposeAction(trimmed);
        if (!result.success) {
          throw new Error(result.error || t('create_failed'));
        }
        setSourceVideoId('');
        const okMsg = t('job_created', { id: String(result.data.jobId) });
        setSuccessMessage(okMsg);
        toast.success(okMsg);
        const listRes = await fetch('/api/repurpose/jobs');
        if (listRes.ok) {
          const listData = (await listRes.json().catch(() => ({}))) as {
            jobs?: RawRepurposeJob[];
          };
          setJobs((listData.jobs ?? []).map(normalizeRepurposeJob));
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : t('create_failed');
        setErrorMessage(msg);
        toast.error(msg);
      }
    });
  }

  const statusMap = STATUS_COPY[locale];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t('create_repurpose')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-3">
            <Input
              value={sourceVideoId}
              onChange={(e) => setSourceVideoId(e.target.value)}
              placeholder={t('video_id_placeholder') ?? 'Video ID or URL'}
              disabled={isPending}
            />
            <Button onClick={createJob} disabled={isPending} className="min-h-[44px]">
              {isPending ? '...' : t('create')}
            </Button>
          </div>
          {errorMessage && (
            <p role="alert" className="text-sm text-destructive">
              {errorMessage}
            </p>
          )}
          {successMessage && (
            <p role="status" className="text-sm text-secondary">
              {successMessage}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('recent_jobs')}</CardTitle>
        </CardHeader>
        <CardContent>
          {jobs.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              {t('no_jobs') ?? 'No repurpose jobs yet'}
            </p>
          ) : (
            <div className="space-y-3">
              {jobs.map((job) => {
                const statusInfo = statusMap[job.status.toLowerCase()] ?? {
                  label: job.status,
                  variant: 'secondary' as const,
                };
                return (
                  <div
                    key={job.id}
                    className="flex items-center justify-between p-3 rounded-lg border border-border/50"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                        <span className="font-mono text-xs">{job.sourceVideoId}</span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formatU21Timestamp(job.createdAt, locale)}
                      </p>
                    </div>
                    <div className="text-xs text-muted-foreground font-mono">{job.id.slice(0, 8)}</div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}