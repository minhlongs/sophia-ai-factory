'use client';

/**
 * Modular section views for AiProducerSuiteCard (keeps every component under 120 lines).
 * Strictly semantic CSS tokens (0 raw hex literals) & min-h-[44px] touch targets.
 */

import {
  AI_PRODUCER_PRESET_IDS,
  SPEECH_ENHANCE_PROFILE_IDS,
  VIDEO_BRAND_TEMPLATE_PRESET_IDS,
  type AiProducerExecutionPlan,
  type AiProducerPresetId,
  type SpeechEnhanceProfileId,
  type VideoBrandTemplatePresetId,
} from '@/tree/video/ai-producer';
import type { AiProducerSuiteCopy } from './ai-producer-suite-copy';

export type SaveStatus = 'idle' | 'loading' | 'success' | 'error';

export function ProducerDirectorSection({
  locale,
  copy,
  directiveText,
  planApplied,
  compiledPlan,
  onDirectiveChange,
  onSelectRecipe,
  onApplyPlan,
}: {
  readonly locale: 'vi' | 'en';
  readonly copy: AiProducerSuiteCopy;
  readonly directiveText: string;
  readonly planApplied: boolean;
  readonly compiledPlan: AiProducerExecutionPlan;
  readonly onDirectiveChange: (next: string) => void;
  readonly onSelectRecipe: (presetId: AiProducerPresetId) => void;
  readonly onApplyPlan: () => void;
}) {
  return (
    <div className="space-y-3 rounded-xl border border-border bg-background/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-foreground">{copy.producerSectionTitle}</h4>
        {planApplied ? (
          <span
            role="status"
            className="inline-flex items-center rounded-full border border-primary/40 bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary"
          >
            {copy.appliedPlanBadge}
          </span>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="ai-producer-directive"
          className="block text-xs font-medium text-muted-foreground"
        >
          {copy.directiveLabel}
        </label>
        <textarea
          id="ai-producer-directive"
          rows={2}
          value={directiveText}
          onChange={(event) => onDirectiveChange(event.target.value)}
          placeholder={copy.directivePlaceholder}
          className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          {copy.quickRecipesLabel}:
        </span>
        {AI_PRODUCER_PRESET_IDS.map((presetId) => (
          <button
            key={presetId}
            type="button"
            onClick={() => onSelectRecipe(presetId)}
            className="min-h-[44px] rounded-full border border-border bg-card px-3.5 text-xs font-medium text-foreground transition hover:border-primary/50 hover:bg-primary/5 focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            {copy.presetLabels[presetId]}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-border bg-muted/40 p-3 text-xs">
        <div className="mb-1.5 font-medium text-muted-foreground">{copy.previewLabel}</div>
        <p className="text-foreground">
          {locale === 'vi' ? compiledPlan.summaryVi : compiledPlan.summaryEn}
        </p>
        <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-muted-foreground sm:grid-cols-3">
          <div>
            <dt className="inline">{copy.planSummaryLabels.pause}: </dt>
            <dd className="inline font-mono tabular-nums text-foreground">
              {compiledPlan.maxPauseMs}ms
            </dd>
          </div>
          <div>
            <dt className="inline">{copy.planSummaryLabels.audio}: </dt>
            <dd className="inline font-mono text-foreground">
              {compiledPlan.speechEnhanceProfile}
            </dd>
          </div>
          <div>
            <dt className="inline">{copy.planSummaryLabels.broll}: </dt>
            <dd className="inline font-mono text-foreground">{compiledPlan.brollDensity}</dd>
          </div>
          <div>
            <dt className="inline">{copy.planSummaryLabels.captions}: </dt>
            <dd className="inline font-mono text-foreground">{compiledPlan.captionStyle}</dd>
          </div>
          <div>
            <dt className="inline">{copy.planSummaryLabels.pack}: </dt>
            <dd className="inline font-mono text-foreground">{compiledPlan.targetPack}</dd>
          </div>
          <div>
            <dt className="inline">{copy.planSummaryLabels.coupon}: </dt>
            <dd className="inline font-mono text-foreground">
              {compiledPlan.lockedCoupon ?? copy.planSummaryLabels.noCoupon}
            </dd>
          </div>
        </dl>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onApplyPlan}
          className="min-h-[44px] rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary/40"
        >
          {copy.applyPlanButton}
        </button>
      </div>
    </div>
  );
}

export function EnhanceSpeechSection({
  copy,
  enabled,
  profile,
  onToggle,
  onSelectProfile,
}: {
  readonly copy: AiProducerSuiteCopy;
  readonly enabled: boolean;
  readonly profile: SpeechEnhanceProfileId;
  readonly onToggle: () => void;
  readonly onSelectProfile: (next: SpeechEnhanceProfileId) => void;
}) {
  return (
    <div className="space-y-3 rounded-xl border border-border bg-background/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-foreground">{copy.speechSectionTitle}</h4>
          <p className="text-xs text-muted-foreground">{copy.enhanceSpeechHint}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          onClick={onToggle}
          className={`min-h-[44px] rounded-full border px-4 text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-primary/30 ${
            enabled
              ? 'border-primary bg-primary/10 text-primary'
              : 'border-border bg-card text-muted-foreground'
          }`}
        >
          {copy.enhanceSpeechToggleLabel}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {SPEECH_ENHANCE_PROFILE_IDS.map((profileId) => {
          const active = profile === profileId;
          return (
            <button
              key={profileId}
              type="button"
              aria-pressed={active}
              disabled={!enabled}
              onClick={() => onSelectProfile(profileId)}
              className={`min-h-[44px] rounded-xl border px-3 text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-50 ${
                active
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border bg-card text-foreground hover:border-primary/40'
              }`}
            >
              {copy.speechProfiles[profileId]}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function BrandTemplateSection({
  copy,
  activeTemplateId,
  saveStatus,
  saveMessage,
  onSelectPreset,
  onSave,
}: {
  readonly copy: AiProducerSuiteCopy;
  readonly activeTemplateId: string;
  readonly saveStatus: SaveStatus;
  readonly saveMessage: string | null;
  readonly onSelectPreset: (presetId: VideoBrandTemplatePresetId) => void;
  readonly onSave: () => void;
}) {
  return (
    <div className="space-y-3 rounded-xl border border-border bg-background/60 p-4">
      <h4 className="text-sm font-semibold text-foreground">{copy.brandSectionTitle}</h4>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {VIDEO_BRAND_TEMPLATE_PRESET_IDS.map((presetId) => {
          const active = activeTemplateId === presetId;
          return (
            <button
              key={presetId}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectPreset(presetId)}
              className={`min-h-[44px] rounded-xl border px-3 text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-primary/30 ${
                active
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border bg-card text-foreground hover:border-primary/40'
              }`}
            >
              {copy.brandPresets[presetId]}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-h-[20px] text-xs">
          {saveStatus === 'success' && saveMessage ? (
            <span role="status" className="font-medium text-primary">
              {saveMessage}
            </span>
          ) : null}
          {saveStatus === 'error' && saveMessage ? (
            <span role="alert" className="font-medium text-destructive">
              {saveMessage}
            </span>
          ) : null}
        </div>

        <button
          type="button"
          disabled={saveStatus === 'loading'}
          onClick={onSave}
          className="min-h-[44px] rounded-xl border border-primary bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-60"
        >
          {saveStatus === 'loading' ? copy.savingTemplateButton : copy.saveTemplateButton}
        </button>
      </div>
    </div>
  );
}
