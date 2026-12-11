'use client';

/**
 * State action handlers and API helpers for `FirstValueJourneyClient`.
 *
 * @module components/first-value/first-value-journey-hooks
 */

import type { MutableRefObject } from 'react';
import type { AffiliateStudioSnapshot } from '@/land/first-value/pilot-affiliate-studio-revenue';
import type { FirstValueCostPreview } from '@/seed/ai/cost/first-value-cost-preview';
import type { ScriptOutput } from '@/seed/ai/script-generator';
import type { PilotStatusSnapshot } from '@/seed/pilot/pilot-access-policy';
import { getCsrfHeaders } from '@/seed/security/use-csrf-token';
import type { HonestValidationReceipt } from '@/tree/byok/honest-validation-receipt';
import type { DurableFirstValueReview } from '@/tree/first-value/first-value-review-repo';
import type { PilotFeedbackCategory } from './first-value-feedback-card';
import type {
  SupportRequestKind,
  SupportSubmissionReceipt,
} from './first-value-support-card';
import type { PreviewHandoffSnapshot } from './zero-key-preview-studio';

export interface StatusResponse {
  readonly byokConfigured: boolean;
  readonly configuredProviders: readonly string[];
  readonly receipt: HonestValidationReceipt | null;
  readonly recentReviews: readonly DurableFirstValueReview[];
  readonly pilot?: PilotStatusSnapshot;
  readonly affiliateStudio?: AffiliateStudioSnapshot;
}

export async function postFirstValueApiAction(params: {
  readonly orgId: string;
  readonly activeOrgRef: MutableRefObject<string>;
  readonly body: Record<string, unknown>;
  readonly idempotencyKey?: string;
  readonly setBusy: (v: boolean) => void;
  readonly setErrorMessage: (v: string | null) => void;
}): Promise<Record<string, unknown> | null> {
  const { orgId, activeOrgRef, body, idempotencyKey, setBusy, setErrorMessage } = params;
  setBusy(true);
  setErrorMessage(null);
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...getCsrfHeaders(),
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    };
    const res = await fetch('/api/first-value', {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (activeOrgRef.current !== orgId) return null;
    if (!res.ok) {
      setErrorMessage(String(json.error ?? `HTTP ${res.status}`));
      return null;
    }
    return json;
  } catch (err) {
    setErrorMessage(err instanceof Error ? err.message : 'Network error — please retry.');
    return null;
  } finally {
    setBusy(false);
  }
}

export function useFirstValueReviewHandlers(params: {
  readonly orgId: string;
  readonly status: StatusResponse | null;
  readonly pilot: PilotStatusSnapshot | null;
  readonly isLivePilot: boolean;
  readonly activeReview: DurableFirstValueReview | null;
  readonly topic: string;
  readonly audience: string;
  readonly durationSec: number;
  readonly model: string;
  readonly handoffSnapshot: PreviewHandoffSnapshot | null;
  readonly costPreviewTokenRef: MutableRefObject<number>;
  readonly postAction: (
    body: Record<string, unknown>,
    idempotencyKey?: string,
  ) => Promise<Record<string, unknown> | null>;
  readonly loadStatus: () => Promise<void>;
  readonly setCostPreview: (v: FirstValueCostPreview | null) => void;
  readonly setActiveReview: (v: DurableFirstValueReview | null) => void;
  readonly setExportPayload: (v: string | null) => void;
}) {
  const {
    orgId,
    status,
    pilot,
    isLivePilot,
    activeReview,
    topic,
    audience,
    durationSec,
    model,
    handoffSnapshot,
    costPreviewTokenRef,
    postAction,
    loadStatus,
    setCostPreview,
    setActiveReview,
    setExportPayload,
  } = params;

  async function handleCostPreview() {
    if (!topic.trim() || !audience.trim()) return;
    const token = costPreviewTokenRef.current + 1;
    costPreviewTokenRef.current = token;
    const refScript = handoffSnapshot?.scriptText.trim();
    const data = await postAction({
      action: 'cost_preview',
      orgId,
      provider: status?.configuredProviders[0] ?? 'openrouter',
      model: model.trim() ? model.trim() : null,
      topic: topic.trim(),
      audience: audience.trim(),
      durationSec,
      ...(refScript ? { referenceScript: refScript } : {}),
    });
    if (costPreviewTokenRef.current !== token) return;
    if (data?.preview) setCostPreview(data.preview as FirstValueCostPreview);
  }

  async function handleCreateReview() {
    if (!topic.trim() || !audience.trim()) return;
    if (!isLivePilot && !status?.receipt) return;
    if (isLivePilot && !pilot?.consentAccepted) return;
    const key = `fv-create-${crypto.randomUUID()}`;
    const refScript = handoffSnapshot?.scriptText.trim();
    const data = await postAction(
      {
        action: 'create_review',
        orgId,
        missionId: isLivePilot ? `mission_${orgId}_pilot` : `mission_${orgId}_b1`,
        idempotencyKey: key,
        topic: topic.trim(),
        audience: audience.trim(),
        durationSec,
        ...(refScript ? { referenceScript: refScript } : {}),
        provenance: isLivePilot ? 'live_provider' : 'fixture_simulated',
        ...(status?.receipt ? { receipt: status.receipt } : {}),
      },
      key,
    );
    if (data?.review) {
      setActiveReview(data.review as DurableFirstValueReview);
      setExportPayload(null);
      if (isLivePilot) await loadStatus();
    }
  }

  async function handleEditReview(script: ScriptOutput): Promise<boolean> {
    if (!activeReview) return false;
    const key = `fv-edit-${crypto.randomUUID()}`;
    const data = await postAction(
      {
        action: 'edit_review',
        orgId,
        artifactId: activeReview.artifactId,
        expectedVersion: activeReview.version,
        script,
        idempotencyKey: key,
      },
      key,
    );
    if (data?.review) {
      setActiveReview(data.review as DurableFirstValueReview);
      return true;
    }
    return false;
  }

  async function handleDecision(decision: 'accept_review' | 'reject_review', reason?: string) {
    if (!activeReview) return;
    const trimmedReason = reason?.trim();
    const key = `fv-${decision}-${crypto.randomUUID()}`;
    const data = await postAction(
      {
        action: decision,
        orgId,
        artifactId: activeReview.artifactId,
        expectedVersion: activeReview.version,
        explicitUserAction: true,
        ...(trimmedReason ? { reason: trimmedReason } : {}),
        idempotencyKey: key,
      },
      key,
    );
    if (data?.review) setActiveReview(data.review as DurableFirstValueReview);
  }

  async function handleExport(format: 'json' | 'markdown') {
    if (!activeReview) return;
    const key = `fv-export-${crypto.randomUUID()}`;
    const data = await postAction(
      { action: 'private_export', orgId, artifactId: activeReview.artifactId, format, idempotencyKey: key },
      key,
    );
    const exported = data?.export as { content?: unknown } | undefined;
    if (exported?.content !== undefined) {
      setExportPayload(
        typeof exported.content === 'string'
          ? exported.content
          : JSON.stringify(exported.content, null, 2),
      );
    }
  }

  return { handleCostPreview, handleCreateReview, handleEditReview, handleDecision, handleExport };
}

export function useFirstValueAccountHandlers(params: {
  readonly orgId: string;
  readonly pilot: PilotStatusSnapshot | null;
  readonly activeReview: DurableFirstValueReview | null;
  readonly postAction: (
    body: Record<string, unknown>,
    idempotencyKey?: string,
  ) => Promise<Record<string, unknown> | null>;
  readonly loadStatus: () => Promise<void>;
}) {
  const { orgId, pilot, activeReview, postAction, loadStatus } = params;

  async function handleSavePilotKey(apiKey: string): Promise<boolean> {
    const data = await postAction({ action: 'save_byok_key', orgId, apiKey });
    if (data?.byokConfigured) {
      await loadStatus();
      return true;
    }
    return false;
  }

  async function handleClearPilotKey(): Promise<boolean> {
    const data = await postAction({ action: 'clear_byok_key', orgId });
    if (data && data.byokConfigured === false) {
      await loadStatus();
      return true;
    }
    return false;
  }

  async function handleAcceptPilotTerms() {
    if (!pilot) return;
    const data = await postAction({
      action: 'accept_pilot_terms',
      orgId,
      policyVersion: pilot.policyVersion,
      accepted: true,
    });
    if (data?.consent) await loadStatus();
  }

  async function handleSubmitFeedback(input: {
    readonly rating: number;
    readonly category: PilotFeedbackCategory;
    readonly comment: string;
    readonly screenshotDataUrl?: string | null;
  }): Promise<boolean> {
    const data = await postAction({
      action: 'submit_feedback',
      orgId,
      artifactId: activeReview?.artifactId ?? null,
      rating: input.rating,
      category: input.category,
      comment: input.comment,
      screenshotDataUrl: input.screenshotDataUrl,
    });
    return Boolean(data?.feedback);
  }

  async function handleSubmitSupportRequest(input: {
    readonly requestType: SupportRequestKind;
    readonly subject: string;
    readonly details: string;
  }): Promise<SupportSubmissionReceipt | null> {
    const data = await postAction({
      action: 'submit_support_request',
      orgId,
      requestType: input.requestType,
      subject: input.subject,
      message: input.details,
    });
    const ack = data?.acknowledgment as SupportSubmissionReceipt | undefined;
    if (ack?.requestId) {
      await loadStatus();
      return ack;
    }
    return null;
  }

  return {
    handleSavePilotKey,
    handleClearPilotKey,
    handleAcceptPilotTerms,
    handleSubmitFeedback,
    handleSubmitSupportRequest,
  };
}

export type FirstValueAccountHandlers = ReturnType<typeof useFirstValueAccountHandlers>;

export function computeCanCreateReview(params: {
  readonly orgId: string;
  readonly isLivePilot: boolean;
  readonly isCustomerByokPilot: boolean;
  readonly effectiveByokConfigured: boolean;
  readonly pilot: PilotStatusSnapshot | null;
  readonly status: StatusResponse | null;
  readonly inputsValid: boolean;
}): boolean {
  const {
    orgId,
    isLivePilot,
    isCustomerByokPilot,
    effectiveByokConfigured,
    pilot,
    status,
    inputsValid,
  } = params;
  if (!isLivePilot) return Boolean(orgId && status?.receipt && inputsValid);
  const pilotFundingReady = isCustomerByokPilot
    ? effectiveByokConfigured
    : pilot?.fundingMode === 'founder_sponsored';
  return Boolean(
    orgId &&
      inputsValid &&
      pilot?.consentAccepted &&
      pilotFundingReady &&
      pilot.quota.remainingGenerations > 0,
  );
}
