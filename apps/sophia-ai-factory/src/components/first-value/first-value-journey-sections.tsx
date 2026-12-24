'use client';

/**
 * Presentational sections and pilot mode helpers for `FirstValueJourneyClient`.
 *
 * @module components/first-value/first-value-journey-sections
 */

import { useTranslations } from 'next-intl';
import type { FirstValueCostPreview } from '@/seed/ai/cost/first-value-cost-preview';
import type { PilotStatusSnapshot } from '@/seed/pilot/pilot-access-policy';
import type { DurableFirstValueReview } from '@/tree/first-value/first-value-review-repo';
import { AffiliateCampaignStudio } from './affiliate-studio/affiliate-campaign-studio';
import type { FirstValueAccountHandlers, StatusResponse } from './first-value-journey-hooks';
import { ZeroKeyPreviewStudio, type PreviewHandoffSnapshot } from './zero-key-preview-studio';

export function CostPreviewBox({ costPreview }: { readonly costPreview: FirstValueCostPreview }) {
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

export interface CostFormProps {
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

export function CostPreviewSection(props: CostFormProps) {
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

export function resolvePilotModes(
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

export function getLivePreflightStatus(
  effectiveByokConfigured: boolean,
  consentAccepted: boolean | undefined,
): string {
  if (!effectiveByokConfigured) return 'KEY_NOT_CONFIGURED';
  if (!consentAccepted) return 'CONSENT_REQUIRED';
  return 'COMMERCIAL_PREFLIGHT_READY';
}

export function getStandardPreflightStatus(
  effectiveByokConfigured: boolean,
  isLivePilot: boolean,
): string {
  if (!effectiveByokConfigured) return 'KEY_NOT_CONFIGURED';
  if (!isLivePilot) return 'LIVE_ACCESS_NOT_GRANTED';
  return 'COMMERCIAL_PREFLIGHT_READY';
}

export function LivePilotHandoffBanner({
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

export function StandardHandoffBanner({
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

export function LivePilotJourneySurface({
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
  readonly postAction: (
    body: Record<string, unknown>,
    idempotencyKey?: string,
  ) => Promise<Record<string, unknown> | null>;
  readonly loadStatus: () => Promise<void>;
  readonly accountHandlers: FirstValueAccountHandlers;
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

export function SimulatedJourneyHeader({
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
