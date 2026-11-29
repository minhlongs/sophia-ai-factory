'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Clock, AlertTriangle } from 'lucide-react';
import type { Approval, ApprovalQueueProps } from './types';
import { ApprovalCard } from './card';
import { ApprovalExecutiveHeader } from './approval-executive-header';
import { fetchWorkspaceApprovals, submitApprovalResolution } from './queue-view-api';

export function ApprovalQueue({ workspaceId }: ApprovalQueueProps) {
  const t = useTranslations('approvals');
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<{ id: string; message: string } | null>(null);

  const loadApprovals = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const mapped = await fetchWorkspaceApprovals(workspaceId);
      setApprovals(mapped);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    loadApprovals();
    const timer = setInterval(loadApprovals, 30000);
    return () => clearInterval(timer);
  }, [loadApprovals]);

  const handleResolve = async (approvalId: string, approved: boolean) => {
    setActionId(approvalId);
    setActionError(null);

    const reasonInput = document.getElementById(
      `reason-${approvalId}`
    ) as HTMLTextAreaElement | null;
    const reason = reasonInput?.value?.trim() || undefined;

    try {
      await submitApprovalResolution(approvalId, approved, reason);
      setApprovals((prev) => prev.filter((a) => a.id !== approvalId));
    } catch (err) {
      setActionError({
        id: approvalId,
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setActionId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <ApprovalExecutiveHeader approvals={[]} />
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span className="ml-3 text-sm">Loading approvals…</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <ApprovalExecutiveHeader approvals={[]} />
        <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4" />
            <span>Failed to load approvals</span>
          </div>
          <p className="mt-1">{error}</p>
          <button
            type="button"
            onClick={loadApprovals}
            className="mt-3 rounded-md border border-destructive/30 px-3 py-1.5 text-xs hover:bg-destructive/10"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (approvals.length === 0) {
    return (
      <div className="space-y-4">
        <ApprovalExecutiveHeader approvals={[]} />
        <div className="rounded-lg border border-border bg-card p-8 text-center">
          <Clock className="mx-auto h-10 w-10 text-muted-foreground/50" />
          <h3 className="mt-4 text-lg font-semibold text-foreground">{t('emptyTitle')}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{t('emptyDescription')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ApprovalExecutiveHeader approvals={approvals} />
      {approvals.map((approval) => (
        <ApprovalCard
          key={approval.id}
          approval={approval}
          busy={actionId === approval.id}
          actionError={actionError?.id === approval.id ? actionError.message : null}
          onResolve={handleResolve}
        />
      ))}
    </div>
  );
}
