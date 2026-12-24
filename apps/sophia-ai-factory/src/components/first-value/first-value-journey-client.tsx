'use client';

/**
 * Interactive client surface for the BASIC First-Value Journey & Private Beta.
 *
 * Calls /api/first-value over HTTP with CSRF headers and stable idempotency keys.
 *
 * @module components/first-value/first-value-journey-client
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { FirstValueCostPreview } from '@/seed/ai/cost/first-value-cost-preview';
import type { DurableFirstValueReview } from '@/tree/first-value/first-value-review-repo';
import { FirstValueByokCard } from './first-value-byok-card';
import { FirstValueReviewPanel } from './first-value-review-panel';
import { ZeroKeyPreviewStudio, type PreviewHandoffSnapshot } from './zero-key-preview-studio';
import {
  computeCanCreateReview,
  postFirstValueApiAction,
  useFirstValueAccountHandlers,
  useFirstValueReviewHandlers,
  type StatusResponse,
} from './first-value-journey-hooks';
import {
  CostPreviewSection,
  LivePilotJourneySurface,
  resolvePilotModes,
  SimulatedJourneyHeader,
} from './first-value-journey-sections';

export function FirstValueJourneyClient({
  orgId,
  initialPilotMode = false,
}: {
  readonly orgId: string;
  readonly initialPilotMode?: boolean;
}) {
  const t = useTranslations('firstValue');
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [costPreview, setCostPreview] = useState<FirstValueCostPreview | null>(null);
  const [activeReview, setActiveReview] = useState<DurableFirstValueReview | null>(null);
  const [exportPayload, setExportPayload] = useState<string | null>(null);
  const [topic, setTopic] = useState('SaaS & Crypto Affiliate Campaign Angle');
  const [audience, setAudience] = useState('SaaS Buyers & Digital Teams');
  const [durationSec, setDurationSec] = useState(30);
  const [model, setModel] = useState(
    initialPilotMode ? 'openai/gpt-4o-mini' : 'google/gemini-2-5-flash',
  );
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [handoffSnapshot, setHandoffSnapshot] = useState<PreviewHandoffSnapshot | null>(null);
  const activeOrgRef = useRef(orgId);
  const costPreviewTokenRef = useRef(0);

  const loadStatus = useCallback(async () => {
    const requestOrgId = orgId;
    if (!requestOrgId) return;
    const res = await fetch(`/api/first-value?orgId=${encodeURIComponent(requestOrgId)}`, {
      cache: 'no-store',
    });
    if (!res.ok || activeOrgRef.current !== requestOrgId) return;
    const data = (await res.json()) as StatusResponse;
    if (activeOrgRef.current !== requestOrgId) return;
    setStatus(data);
    if (data.pilot?.liveInferenceEnabled && data.pilot.modelId) {
      setModel(data.pilot.modelId);
    }
    setActiveReview((prev) => prev ?? data.recentReviews[0] ?? null);
  }, [orgId]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    activeOrgRef.current = orgId;
    costPreviewTokenRef.current += 1;
    setHandoffSnapshot(null);
    setCostPreview(null);
    setTopic('SaaS & Crypto Affiliate Campaign Angle');
    setAudience('SaaS Buyers & Digital Teams');
    setDurationSec(30);
    setActiveReview(null);
    setExportPayload(null);
    setStatus(null);
  }, [orgId]);

  const postAction = (body: Record<string, unknown>, idempotencyKey?: string) =>
    postFirstValueApiAction({ orgId, activeOrgRef, body, idempotencyKey, setBusy, setErrorMessage });

  const { pilot, isLivePilot, isCustomerByokPilot, effectiveByokConfigured } =
    resolvePilotModes(status, initialPilotMode);

  const accountHandlers = useFirstValueAccountHandlers({
    orgId,
    pilot,
    activeReview,
    postAction,
    loadStatus,
  });

  const reviewHandlers = useFirstValueReviewHandlers({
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
  });

  const topicInvalid = topic.trim().length === 0;
  const audienceInvalid = audience.trim().length === 0;
  const inputsValid = !topicInvalid && !audienceInvalid;
  const canCreate = computeCanCreateReview({
    orgId,
    isLivePilot,
    isCustomerByokPilot,
    effectiveByokConfigured,
    pilot,
    status,
    inputsValid,
  });

  function resetCostPreviewAndUpdate<T>(setter: (val: T) => void, val: T) {
    costPreviewTokenRef.current += 1;
    setter(val);
    setCostPreview(null);
  }

  function handlePreviewUpgradeHandoff(snapshot: PreviewHandoffSnapshot) {
    if (snapshot.orgId !== orgId) return;
    costPreviewTokenRef.current += 1;
    setHandoffSnapshot(snapshot);
    setTopic(snapshot.topic);
    setAudience(snapshot.audience);
    setDurationSec(snapshot.durationSec);
    setCostPreview(null);
  }

  if (isLivePilot) {
    return (
      <LivePilotJourneySurface
        orgId={orgId}
        pilot={pilot}
        status={status}
        activeReview={activeReview}
        effectiveByokConfigured={effectiveByokConfigured}
        busy={busy}
        errorMessage={errorMessage}
        errorPrefix={t('errorPrefix')}
        handoffSnapshot={handoffSnapshot}
        canCreate={canCreate}
        postAction={postAction}
        loadStatus={loadStatus}
        accountHandlers={accountHandlers}
        onCreateReview={() => void reviewHandlers.handleCreateReview()}
        onUpgradeToByok={handlePreviewUpgradeHandoff}
        onCancelHandoff={() => setHandoffSnapshot(null)}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <SimulatedJourneyHeader
        errorMessage={errorMessage}
        handoffSnapshot={handoffSnapshot}
        effectiveByokConfigured={effectiveByokConfigured}
        isLivePilot={isLivePilot}
        onCancelHandoff={() => setHandoffSnapshot(null)}
      />

      <FirstValueByokCard
        byokConfigured={effectiveByokConfigured}
        receipt={status?.receipt ?? null}
        isCustomerByokPilot={isCustomerByokPilot}
        busy={busy}
        onSavePilotKey={accountHandlers.handleSavePilotKey}
        onClearPilotKey={accountHandlers.handleClearPilotKey}
      />

      <CostPreviewSection
        topic={topic}
        audience={audience}
        durationSec={durationSec}
        model={model}
        modelLocked={isLivePilot}
        busy={busy}
        topicInvalid={topicInvalid}
        audienceInvalid={audienceInvalid}
        canPreview={Boolean(orgId && inputsValid)}
        canCreate={canCreate}
        costPreview={costPreview}
        onTopicChange={(v) => resetCostPreviewAndUpdate(setTopic, v)}
        onAudienceChange={(v) => resetCostPreviewAndUpdate(setAudience, v)}
        onDurationChange={(v) => resetCostPreviewAndUpdate(setDurationSec, v)}
        onModelChange={(v) => resetCostPreviewAndUpdate(setModel, v)}
        onPreviewCost={() => void reviewHandlers.handleCostPreview()}
        onCreateReview={() => void reviewHandlers.handleCreateReview()}
      />

      <ZeroKeyPreviewStudio orgId={orgId} onUpgradeToByok={handlePreviewUpgradeHandoff} />

      <FirstValueReviewPanel
        review={activeReview}
        busy={busy}
        exportPayload={exportPayload}
        onAccept={() => reviewHandlers.handleDecision('accept_review')}
        onReject={(reason) => reviewHandlers.handleDecision('reject_review', reason)}
        onExport={reviewHandlers.handleExport}
        onEdit={reviewHandlers.handleEditReview}
      />
    </div>
  );
}
