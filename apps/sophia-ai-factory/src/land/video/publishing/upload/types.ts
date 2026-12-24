import { createServerClient } from '@/seed/db/client';
import type { PublishingChannel, PublishingJob, ProvenanceInput } from '@/seed/types';
import type { PublishApprovalCompliance } from '@/tree/publishing/approval';
import type { Step } from '../publish-types';

export interface UploadToProviderArgs {
  channel: PublishingChannel;
  accessToken: string;
  videoUrl: string;
  job: PublishingJob;
  db: ReturnType<typeof createServerClient>;
  jobId: string;
  retryCount: number;
  scheduleRetry: (jobId: string, tenantId: string, userId: string, attempt: number, delayMs?: number) => Promise<void>;
  tenantId: string;
  userId: string;
  compliance?: PublishApprovalCompliance;
  provenance?: ProvenanceInput;
}

export interface ProviderUploadContext {
  publishMode?: 'direct' | 'inbox_draft';
  effectivePrivacyLevel?: 'PUBLIC_TO_EVERYONE' | 'MUTUAL_FOLLOW_FRIENDS' | 'SELF_ONLY' | 'INBOX_DRAFT';
  downgradeWarning?: string;
}

export interface PollStatusArgs {
  step: Step;
  tenantId: string;
  provider: string;
  channelId?: string;
  externalPostId: string;
  uploadMeta?: ProviderUploadContext;
}
