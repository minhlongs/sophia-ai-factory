'use client';

/**
 * Interactive client surface for the BASIC First-Value Journey & Private Beta.
 *
 * Calls /api/first-value over HTTP with CSRF headers and stable idempotency keys.
 *
 * @module components/first-value/first-value-journey-client
 */

import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { useTranslations } from 'next-intl';
import type { AffiliateStudioSnapshot } from '@/land/first-value/pilot-affiliate-studio-revenue';
import type { FirstValueCostPreview } from '@/seed/ai/cost/first-value-cost-preview';
import type { ScriptOutput } from '@/seed/ai/script-generator';
import { getCsrfHeaders } from '@/seed/security/use-csrf-token';
import type { HonestValidationReceipt } from '@/tree/byok/honest-validation-receipt';
import type { DurableFirstValueReview } from '@/tree/first-value/first-value-review-repo';
import type { PilotStatusSnapshot } from '@/seed/pilot/pilot-access-policy';
import { AffiliateCampaignStudio } from './affiliate-studio/affiliate-campaign-studio';
import { FirstValueByokCard } from './first-value-byok-card';
import type { PilotFeedbackCategory } from './first-value-feedback-card';
import { FirstValueReviewPanel } from './first-value-review-panel';
import { ZeroKeyPreviewStudio, type PreviewHandoffSnapshot } from './zero-key-preview-studio';
import type {
  SupportRequestKind,
  SupportSubmissionReceipt,
} from './first-value-support-card';

interface StatusResponse {
  readonly byokConfigured: boolean;
  readonly configuredProviders: readonly string[];
  readonly receipt: HonestValidationReceipt | null;
  readonly recentReviews: readonly DurableFirstValueReview[];
  readonly pilot?: PilotStatusSnapshot;
  readonly affiliateStudio?: AffiliateStudioSnapshot;
}

function CostPreviewBox({ costPreview }: { readonly costPreview: FirstValueCostPreview }) {
  const t = useTranslations('firstValue');
  return (
    <div className="mt-4 rounded-lg border border-border bg-muted/40 p-3 text-xs">
      {costPreview.status === 'COST_ESTIMATE_AVAILABLE' ? (
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div>
            <dt className="text-muted-foreground">{t('costEstimated')}</dt>
            <dd className="font-mono font-semibold text-foreground">
              ${costPreview.estimatedCostRangeUsd.minUsd.toFixed(6)} – $
              {costPreview.estimatedCostRangeUsd.maxUsd.toFixed(6)} USD
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t('costSource')}</dt>
            <dd className="truncate font-mono text-foreground">{costPreview.priceSource}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t('costTimestamp')}</dt>
            <dd className="font-mono text-foreground">{costPreview.priceUpdatedAt}</dd>
          </div>
        </dl>
      ) : (
        <div>
          <div className="font-semibold text-amber-600 dark:text-amber-400">
            {t('costUnavailableTitle')} ({costPreview.status})
          </div>
          <p className="mt-1 text-muted-foreground">{t('costUnavailableDesc')}</p>
        </div>
      )}
    </div>
  );
}

interface CostFormProps {
  readonly topic: string;
  readonly audience: string;
  readonly durationSec: number;
  readonly model: string;
  readonly modelLocked: boolean;
  readonly busy: boolean;
  readonly topicInvalid: boolean;
  readonly audienceInvalid: boolean;
  readonly canPreview: boolean;
  readonly canCreate: boolean;
  readonly costPreview: FirstValueCostPreview | null;
  readonly onTopicChange: (v: string) => void;
  readonly onAudienceChange: (v: string) => void;
  readonly onDurationChange: (v: number) => void;
  readonly onModelChange: (v: string) => void;
  readonly onPreviewCost: () => void;
  readonly onCreateReview: () => void;
}

function CostPreviewSection(props: CostFormProps) {
  const t = useTranslations('firstValue');
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h2 className="mb-4 text-base font-semibold text-foreground">
        {props.modelLocked ? t('pilotBriefTitle') : t('costTitle')}
      </h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          {t('topicLabel')}
          <input
            value={props.topic}
            required
            maxLength={500}
            aria-invalid={props.topicInvalid}
            aria-describedby={props.topicInvalid ? 'first-value-topic-error' : undefined}
            onChange={(e) => props.onTopicChange(e.target.value)}
            className="rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground"
          />
          {props.topicInvalid && (
            <span id="first-value-topic-error" role="alert" className="text-xs text-destructive">
              {t('topicRequired')}
            </span>
          )}
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          {t('audienceLabel')}
          <input
            value={props.audience}
            required
            maxLength={300}
            aria-invalid={props.audienceInvalid}
            aria-describedby={props.audienceInvalid ? 'first-value-audience-error' : undefined}
            onChange={(e) => props.onAudienceChange(e.target.value)}
            className="rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground"
          />
          {props.audienceInvalid && (
            <span id="first-value-audience-error" role="alert" className="text-xs text-destructive">
              {t('audienceRequired')}
            </span>
          )}
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          {t('durationLabel')}
          <input
            type="number"
            min={10}
            max={300}
            value={props.durationSec}
            onChange={(e) => props.onDurationChange(Number(e.target.value))}
            className="rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          {props.modelLocked ? t('pilotModelLockedLabel') : t('modelLabel')}
          <input
            value={props.model}
            readOnly={props.modelLocked}
            onChange={(e) => {
              if (!props.modelLocked) props.onModelChange(e.target.value);
            }}
            className="rounded-lg border border-input bg-background px-3 py-2 font-mono text-sm text-foreground read-only:opacity-80"
          />
        </label>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          disabled={props.busy || !props.canPreview}
          onClick={props.onPreviewCost}
          className="rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
        >
          {props.busy ? t('loading') : t('previewCostBtn')}
        </button>
        <button
          type="button"
          disabled={props.busy || !props.canCreate}
          onClick={props.onCreateReview}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
        >
          {props.busy
            ? t('loading')
            : props.modelLocked
              ? t('pilotGenerateBtn')
              : t('createReviewBtn')}
        </button>
      </div>
      {props.costPreview && <CostPreviewBox costPreview={props.costPreview} />}
    </section>
  );
}

function resolvePilotModes(
  status: StatusResponse | null,
  initialPilotMode: boolean,
) {
  const pilot = status?.pilot ?? null;
  const isLivePilot = pilot ? Boolean(pilot.liveInferenceEnabled) : initialPilotMode;
  const isCustomerByokPilot = pilot
    ? Boolean(
        isLivePilot &&
          (pilot.financingMode === 'CUSTOMER_BYOK' || pilot.fundingMode === 'customer_byok'),
      )
    : initialPilotMode;
  const effectiveByokConfigured = isCustomerByokPilot
    ? Boolean(pilot?.byokKeyConfigured ?? status?.byokConfigured)
    : Boolean(status?.byokConfigured);
  return { pilot, isLivePilot, isCustomerByokPilot, effectiveByokConfigured };
}

function getLivePreflightStatus(
  effectiveByokConfigured: boolean,
  consentAccepted: boolean | undefined,
): string {
  if (!effectiveByokConfigured) return 'KEY_NOT_CONFIGURED';
  if (!consentAccepted) return 'CONSENT_REQUIRED';
  return 'COMMERCIAL_PREFLIGHT_READY';
}

function getStandardPreflightStatus(
  effectiveByokConfigured: boolean,
  isLivePilot: boolean,
): string {
  if (!effectiveByokConfigured) return 'KEY_NOT_CONFIGURED';
  if (!isLivePilot) return 'LIVE_ACCESS_NOT_GRANTED';
  return 'COMMERCIAL_PREFLIGHT_READY';
}

function LivePilotHandoffBanner({
  handoffSnapshot,
  effectiveByokConfigured,
  consentAccepted,
  busy,
  canCreate,
  onCreateReview,
  onCancel,
}: {
  readonly handoffSnapshot: PreviewHandoffSnapshot;
  readonly effectiveByokConfigured: boolean;
  readonly consentAccepted: boolean | undefined;
  readonly busy: boolean;
  readonly canCreate: boolean;
  readonly onCreateReview: () => void;
  readonly onCancel: () => void;
}) {
  return (
    <div
      data-testid="preview-byok-handoff-banner"
      className="rounded-xl border border-primary/40 bg-primary/5 p-4 text-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="font-semibold text-foreground">
            Đã mang nguyên chủ đề và kịch bản Preview sang luồng thương mại (Revision #{handoffSnapshot.revision})
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Trạng thái preflight: {getLivePreflightStatus(effectiveByokConfigured, consentAccepted)}{' '}
            • Ngôn ngữ: {handoffSnapshot.contentLanguage.toUpperCase()} • Phê duyệt cục bộ không thay thế phê duyệt thương mại.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="live-pilot-create-review-from-handoff-btn"
            disabled={busy || !canCreate}
            onClick={onCreateReview}
            className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            Tạo bản duyệt thương mại từ kịch bản Preview
          </button>
          <button
            type="button"
            data-testid="preview-handoff-cancel-btn"
            onClick={onCancel}
            className="rounded-full border border-border px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Hủy &amp; quay lại bản xem thử
          </button>
        </div>
      </div>
      <pre
        data-testid="preview-handoff-script-ref"
        className="mt-2 max-h-36 overflow-auto whitespace-pre-wrap rounded-lg border border-border bg-background/80 p-2.5 text-xs text-foreground"
      >
        {handoffSnapshot.scriptText}
      </pre>
    </div>
  );
}

function StandardHandoffBanner({
  handoffSnapshot,
  effectiveByokConfigured,
  isLivePilot,
  onCancel,
}: {
  readonly handoffSnapshot: PreviewHandoffSnapshot;
  readonly effectiveByokConfigured: boolean;
  readonly isLivePilot: boolean;
  readonly onCancel: () => void;
}) {
  return (
    <section
      data-testid="preview-byok-handoff-banner"
      className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            Đã chuyển nội dung từ Preview Studio (Rev #{handoffSnapshot.revision} • {handoffSnapshot.provenance})
          </h3>
          <p className="text-xs text-muted-foreground">
            Trạng thái preflight: {getStandardPreflightStatus(effectiveByokConfigured, isLivePilot)} • Ngôn ngữ: {handoffSnapshot.contentLanguage.toUpperCase()} • Phê duyệt cục bộ không thay thế phê duyệt thương mại.
          </p>
        </div>
        <button
          type="button"
          data-testid="preview-handoff-cancel-btn"
          onClick={onCancel}
          className="min-h-[40px] rounded-full border border-border bg-background px-3.5 text-xs font-medium text-foreground"
        >
          Hủy &amp; quay lại Preview
        </button>
      </div>
      <pre
        data-testid="preview-handoff-script-ref"
        className="whitespace-pre-wrap rounded-xl border border-border bg-background p-3 text-xs text-foreground"
      >
        {handoffSnapshot.scriptText}
      </pre>
    </section>
  );
}

function useFirstValueReviewHandlers(params: {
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
  readonly postAction: (body: Record<string, unknown>, idempotencyKey?: string) => Promise<Record<string, unknown> | null>;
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

function useFirstValueAccountHandlers(params: {
  readonly orgId: string;
  readonly pilot: PilotStatusSnapshot | null;
  readonly activeReview: DurableFirstValueReview | null;
  readonly postAction: (body: Record<string, unknown>, idempotencyKey?: string) => Promise<Record<string, unknown> | null>;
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

async function postFirstValueApiAction(params: {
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

function LivePilotJourneySurface({
  orgId,
  pilot,
  status,
  activeReview,
  effectiveByokConfigured,
  busy,
  errorMessage,
  errorPrefix,
  handoffSnapshot,
  canCreate,
  postAction,
  loadStatus,
  accountHandlers,
  onCreateReview,
  onUpgradeToByok,
  onCancelHandoff,
}: {
  readonly orgId: string;
  readonly pilot: PilotStatusSnapshot | null;
  readonly status: StatusResponse | null;
  readonly activeReview: DurableFirstValueReview | null;
  readonly effectiveByokConfigured: boolean;
  readonly busy: boolean;
  readonly errorMessage: string | null;
  readonly errorPrefix: string;
  readonly handoffSnapshot: PreviewHandoffSnapshot | null;
  readonly canCreate: boolean;
  readonly postAction: (body: Record<string, unknown>, idempotencyKey?: string) => Promise<Record<string, unknown> | null>;
  readonly loadStatus: () => Promise<void>;
  readonly accountHandlers: ReturnType<typeof useFirstValueAccountHandlers>;
  readonly onCreateReview: () => void;
  readonly onUpgradeToByok: (snapshot: PreviewHandoffSnapshot) => void;
  readonly onCancelHandoff: () => void;
}) {
  return (
    <div className="flex flex-col gap-6">
      <ZeroKeyPreviewStudio orgId={orgId} onUpgradeToByok={onUpgradeToByok} />
      {handoffSnapshot && (
        <LivePilotHandoffBanner
          handoffSnapshot={handoffSnapshot}
          effectiveByokConfigured={effectiveByokConfigured}
          consentAccepted={pilot?.consentAccepted}
          busy={busy}
          canCreate={canCreate}
          onCreateReview={onCreateReview}
          onCancel={onCancelHandoff}
        />
      )}
      <AffiliateCampaignStudio
        orgId={orgId}
        pilot={pilot}
        studio={status?.affiliateStudio ?? null}
        fallbackReview={activeReview}
        byokConfigured={effectiveByokConfigured}
        receipt={status?.receipt ?? null}
        busy={busy}
        errorMessage={errorMessage}
        errorPrefix={errorPrefix}
        postAction={postAction}
        onReloadStatus={loadStatus}
        onAcceptPilotTerms={accountHandlers.handleAcceptPilotTerms}
        onSavePilotKey={accountHandlers.handleSavePilotKey}
        onClearPilotKey={accountHandlers.handleClearPilotKey}
        onSubmitFeedback={accountHandlers.handleSubmitFeedback}
        onSubmitSupportRequest={accountHandlers.handleSubmitSupportRequest}
      />
    </div>
  );
}

function SimulatedJourneyHeader({
  errorMessage,
  handoffSnapshot,
  effectiveByokConfigured,
  isLivePilot,
  onCancelHandoff,
}: {
  readonly errorMessage: string | null;
  readonly handoffSnapshot: PreviewHandoffSnapshot | null;
  readonly effectiveByokConfigured: boolean;
  readonly isLivePilot: boolean;
  readonly onCancelHandoff: () => void;
}) {
  const t = useTranslations('firstValue');
  return (
    <>
      <div className="rounded-xl border border-amber-500/40 bg-muted/40 p-4">
        <div className="font-mono text-xs font-semibold text-amber-600 dark:text-amber-400">
          {t('simulatedBadge')}
        </div>
        <p className="mt-1 text-sm text-foreground">{t('simulatedNotice')}</p>
      </div>

      {errorMessage && (
        <div role="alert" className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
          <strong>{t('errorPrefix')}:</strong> {errorMessage}
        </div>
      )}

      {handoffSnapshot ? (
        <StandardHandoffBanner
          handoffSnapshot={handoffSnapshot}
          effectiveByokConfigured={effectiveByokConfigured}
          isLivePilot={isLivePilot}
          onCancel={onCancelHandoff}
        />
      ) : null}
    </>
  );
}

function computeCanCreateReview(params: {
  readonly orgId: string;
  readonly isLivePilot: boolean;
  readonly isCustomerByokPilot: boolean;
  readonly effectiveByokConfigured: boolean;
  readonly pilot: PilotStatusSnapshot | null;
  readonly status: StatusResponse | null;
  readonly inputsValid: boolean;
}): boolean {
  const { orgId, isLivePilot, isCustomerByokPilot, effectiveByokConfigured, pilot, status, inputsValid } = params;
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
