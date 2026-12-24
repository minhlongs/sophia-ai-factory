'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/seed/components/ui/card';
import { Button } from '@/seed/components/ui/button';
import { Badge } from '@/seed/components/ui/badge';
import { toast } from 'sonner';

interface ScheduleJob {
  id: string;
  videoId: string;
  target: string;
  provider: string;
  status: string;
  caption: string | null;
  scheduledAt: number;
  createdAt: number;
  retryCount: number;
}

export function ScheduleManagementClient({
  workspaceId,
  initialJobs,
}: {
  workspaceId: string;
  initialJobs: ScheduleJob[];
}) {
  const t = useTranslations('dashboard.publish');
  const locale = useLocale();
  const [jobs, setJobs] = useState<ScheduleJob[]>(initialJobs);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<{ jobId: string; message: string } | null>(null);

  async function cancelJob(jobId: string) {
    if (cancellingId !== null) return;
    setCancellingId(jobId);
    setCancelError((prev) => (prev?.jobId === jobId ? null : prev));

    try {
      const res = await fetch('/api/publish/queue', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId, workspaceId }),
      });
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        const message = payload.error || t('cancel_failed');
        setCancelError({ jobId, message });
        toast.error(message);
        return;
      }
      setJobs((prev) => prev.filter((j) => j.id !== jobId));
      setCancelError(null);
      toast.success(t('cancelled'));
    } catch {
      const message = t('cancel_failed');
      setCancelError({ jobId, message });
      toast.error(message);
    } finally {
      setCancellingId(null);
    }
  }

  function formatDate(unixSec: number) {
    const dateLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
    const timeZone = locale === 'vi' ? 'Asia/Ho_Chi_Minh' : 'UTC';
    return new Intl.DateTimeFormat(dateLocale, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone,
    }).format(new Date(unixSec * 1000));
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>{t('scheduled_publishes')}</CardTitle>
        </CardHeader>
        <CardContent>
          {jobs.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              {t('no_scheduled') ?? 'No scheduled publications'}
            </p>
          ) : (
            <div className="space-y-3">
              {jobs.map((job) => {
                const isCancelling = cancellingId === job.id;
                const rowError = cancelError?.jobId === job.id ? cancelError.message : null;
                return (
                  <div
                    key={job.id}
                    className="rounded-lg border border-border/50 p-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary">{job.provider}</Badge>
                          <span className="font-medium">{job.target}</span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(job.scheduledAt)}
                          {job.retryCount > 0 && ` · ${t('retries', { count: job.retryCount })}`}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="min-h-[44px] min-w-[44px] px-4"
                        disabled={cancellingId !== null}
                        aria-busy={isCancelling}
                        onClick={() => void cancelJob(job.id)}
                      >
                        {isCancelling ? (
                          <span className="inline-flex items-center gap-1.5">
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            <span>{t('loading')}</span>
                          </span>
                        ) : (
                          t('cancel')
                        )}
                      </Button>
                    </div>
                    {rowError && (
                      <div
                        role="alert"
                        className="mt-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                      >
                        {rowError}
                      </div>
                    )}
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