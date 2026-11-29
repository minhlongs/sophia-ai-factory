import { inngest } from '@/seed/inngest/client';
import { executePublishWorkflow } from '@/land/video/publishing/execute';
import { refreshChannelToken } from '@/forest/publishing/oauth-token-refresher';
import type { PublishApprovalStep } from '@/tree/publishing/approval';

export const RETRY_BACKOFF_SCHEDULE_SECONDS = [30, 60, 300, 900, 3600] as const;

export function getBackoffDelaySeconds(attempt: number, delayMs?: number): number {
  if (typeof delayMs === 'number' && Number.isFinite(delayMs) && delayMs > 0) {
    return Math.min(3600, Math.max(30, Math.round(delayMs / 1000)));
  }
  const index = Math.max(0, Math.min(attempt - 1, RETRY_BACKOFF_SCHEDULE_SECONDS.length - 1));
  return RETRY_BACKOFF_SCHEDULE_SECONDS[index];
}

export const publishExecute = inngest.createFunction(
  { id: 'publish-execute', retries: 3 },
  { event: 'publish.scheduled' },
  async ({ event, step, runId }) => {
    const { jobId, tenantId, userId, provenance } = event.data;
    const executionToken =
      typeof runId === 'string' && runId.length > 0
        ? runId
        : event.id
          ? `evt:${event.id}`
          : undefined;
    return executePublishWorkflow({
      jobId,
      tenantId,
      userId,
      provenance,
      eventId: event.id,
      executionToken,
      step,
      // The publish approval gate suspends this job here for a human decision,
      // so it needs the step's emit, await, and run. Inngest types the first
      // two against its whole event map, while the gate names the two
      // publish-approval events as plain strings; narrowing to the shape the
      // gate consumes keeps that union mismatch in one place. Both event names
      // are registered in the map, so the cast only drops compile-time checking
      // of the names, not runtime behaviour.
      eventTools: step as unknown as PublishApprovalStep,
      scheduleRetry: async (jobId, tenantId, userId, attempt, delayMs) => {
        const delaySeconds = getBackoffDelaySeconds(attempt, delayMs);
        await step.sleep(`publish-${jobId}-backoff-${attempt}`, `${delaySeconds}s`);
        await inngest.send({
          id: `publish-${jobId}-retry-${attempt}`,
          name: 'publish.scheduled',
          data: { jobId, tenantId, userId, attempt, ...(provenance ? { provenance } : {}) },
        });
      },
      refreshToken: refreshChannelToken,
    });
  },
);

export const publishTokenRefreshCron = inngest.createFunction(
  { id: 'publish-token-refresh-cron', retries: 1 },
  { cron: '0 * * * *' },
  async ({ step }) => {
    return step.run('refresh-expiring-tokens', async () => {
      const { refreshExpiringTokens } = await import('@/forest/publishing/oauth-token-refresher');
      return refreshExpiringTokens();
    });
  },
);

export const publishSchedulerCron = inngest.createFunction(
  { id: 'publish-scheduler-cron', retries: 1 },
  { cron: '*/5 * * * *' },
  async ({ step }) => {
    return step.run('run-publishing-scheduler', async () => {
      const { runSchedulerCron } = await import('@/forest/publishing/scheduler');
      return runSchedulerCron();
    });
  },
);
