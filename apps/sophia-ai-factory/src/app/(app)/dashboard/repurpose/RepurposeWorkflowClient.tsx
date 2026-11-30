'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { createRepurposeAction } from '@/app/actions/repurpose-action';
import { Card, CardContent, CardHeader, CardTitle } from '@/seed/components/ui/card';
import { Button } from '@/seed/components/ui/button';
import { Badge } from '@/seed/components/ui/badge';
import { Input } from '@/seed/components/ui/input';
import { toast } from 'sonner';

interface RepurposeJob {
  id: string;
  sourceVideoId: string;
  userId: string;
  status: string;
  createdAt: number;
  updatedAt: number;
}

const STATUS_COPY: Record<string, { label: string; variant: 'default' | 'secondary' | 'outline' | 'destructive' }> = {
  pending: { label: 'Pending', variant: 'secondary' },
  processing: { label: 'Processing', variant: 'default' },
  completed: { label: 'Completed', variant: 'outline' },
  failed: { label: 'Failed', variant: 'destructive' },
};

export function RepurposeWorkflowClient({ jobs: initialJobs }: { jobs: RepurposeJob[]; userId: string }) {
  const t = useTranslations('dashboard.repurpose');
  const [sourceVideoId, setSourceVideoId] = useState('');
  const [jobs, setJobs] = useState<RepurposeJob[]>(initialJobs);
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
          const listData = (await listRes.json().catch(() => ({}))) as { jobs?: RepurposeJob[] };
          setJobs(listData.jobs ?? []);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : t('create_failed');
        setErrorMessage(msg);
        toast.error(msg);
      }
    });
  }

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
            <p role="status" className="text-sm text-emerald-600 dark:text-emerald-400">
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
                const statusInfo = STATUS_COPY[job.status] ?? { label: job.status, variant: 'secondary' as const };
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
                        {new Date(job.createdAt * 1000).toLocaleString()}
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