import React from 'react';
import { Sparkles } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ApiKeyInput } from '@/tree/components/setup-wizard/api-key-input';
import { ValidationReceiptCard } from '@/tree/components/setup-wizard/validation-receipt-card';
import { SocialRelayByokCard } from '@/tree/components/setup-wizard/social-relay-byok-card';
import { ByokHelpTip } from '@/components/onboarding/byok-help-tip';
import type { ApiKeysStepProps } from './api-keys/types';
import { ExtraProviders } from './api-keys/extra-providers';
import { MultiCloudFailoverSection } from './api-keys/multi-cloud-failover-section';
import { hasMinimumRequiredByokKey } from './use-setup-wizard-actions';

export * from './api-keys/types';

const OPTIONAL_OVERRIDE_FIELDS = [
  {
    id: 'elevenlabs',
    i18nKey: 'elevenlabs',
    key: 'ELEVENLABS_API_KEY',
    provider: 'elevenlabs',
    helpTip: 'elevenlabs' as const,
    badgeOverride: null,
  },
  {
    id: 'heygen',
    i18nKey: 'heygen',
    key: 'HEYGEN_API_KEY',
    provider: 'heygen',
    helpTip: null,
    badgeOverride: 'Tùy chọn phụ / Legacy Optional — Đã thay bằng 1-Key KOL Trung Quốc Kling/OmniHuman',
  },
] as const;

export function ApiKeysStep({
  config,
  updateConfig,
  verifyKey,
  status,
  errors,
  latencies,
  receipts,
  savedProviders = [],
  onRevokeProvider,
  revokingProvider,
  saveError,
  isSaving,
  onNext,
  onBack,
}: ApiKeysStepProps) {
  const t = useTranslations('setupWizard.apiKeys');
  const actions = useTranslations('setupWizard.actions');
  const hasFalKey = Boolean(config.FAL_API_KEY?.trim() || savedProviders.includes('fal-ai'));
  const hasRequiredKey = hasMinimumRequiredByokKey(config, savedProviders);

  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-right-4 duration-300">
      <div>
        <h2 className="text-xl font-bold text-foreground tracking-tight">{t('title')}</h2>
        <p className="text-muted-foreground text-sm mt-1">{t('subtitle')}</p>
      </div>

      <section
        data-testid="fast-track-byok-card"
        className="rounded-xl border border-primary/30 bg-primary/10 p-4 space-y-3"
      >
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-0.5 text-xs font-semibold text-primary-text">
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {t('fastTrack.badge')}
            </span>
            <span className="inline-flex items-center rounded-md border border-primary/25 bg-card px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-primary-text">
              #1 Recommended · 1-Key FAL_KEY ($10 · $0/mo)
            </span>
          </div>
          <h3 className="text-sm sm:text-base font-semibold text-foreground">
            {t('fastTrack.title')}
          </h3>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            {t('fastTrack.description')}
          </p>
          <p className="text-xs text-foreground leading-relaxed">
            Chỉ cần <span className="font-semibold">1 khóa duy nhất FAL_KEY</span> (nạp $10 Pay-As-You-Go, tắt Auto-Topup) để chạy trọn bộ Kịch bản + Giọng đọc + KOL Trung Quốc <span className="font-semibold">Kling Avatar v2 / OmniHuman v2</span> (~$0.33/video = ~28–30 video, $0 phí tháng).
          </p>
        </div>

        <div className="space-y-2">
          <ApiKeyInput
            id="fal-ai"
            label={`${t('falai.label')} — 1-Key All-in-One ($10 Pay-As-You-Go · Khuyên dùng)`}
            value={config.FAL_API_KEY ?? ''}
            onChange={(v) => updateConfig('FAL_API_KEY', v)}
            onVerify={() => verifyKey('fal-ai', 'FAL_API_KEY', config.FAL_API_KEY ?? '')}
            status={status.FAL_API_KEY ?? 'idle'}
            errorMessage={errors.FAL_API_KEY}
            placeholder={t('falai.placeholder')}
            required={!hasRequiredKey}
            helpText={t('falai.help')}
            latency={latencies?.FAL_API_KEY}
            saved={savedProviders.includes('fal-ai')}
            onRevoke={
              onRevokeProvider ? () => onRevokeProvider('fal-ai', 'FAL_API_KEY') : undefined
            }
            isRevoking={revokingProvider === 'fal-ai'}
          />
          {receipts?.FAL_API_KEY && (
            <ValidationReceiptCard
              receipt={receipts.FAL_API_KEY}
              latencyMs={latencies?.FAL_API_KEY}
            />
          )}
          <ByokHelpTip provider="fal-ai" defaultOpen />
        </div>
      </section>

      <MultiCloudFailoverSection
        config={config}
        updateConfig={updateConfig}
        verifyKey={verifyKey}
        status={status}
        errors={errors}
        latencies={latencies}
        receipts={receipts}
        savedProviders={savedProviders}
        onRevokeProvider={onRevokeProvider}
        revokingProvider={revokingProvider}
      />

      <section className="space-y-4 pt-2 border-t border-border">
        <div className="space-y-1">
          <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            {t('fastTrack.optionalSectionTitle')}
          </h3>
          <p className="text-xs text-muted-foreground">
            Tùy chọn nâng cao: Ghi đè bằng khóa rời từng hãng (Không bắt buộc khi đã có FAL_KEY)
          </p>
        </div>

        <div className="space-y-2">
          <ApiKeyInput
            id="openrouter"
            label={t('openrouter.label')}
            value={config.OPENROUTER_API_KEY}
            onChange={(v) => updateConfig('OPENROUTER_API_KEY', v)}
            onVerify={() => verifyKey('openrouter', 'OPENROUTER_API_KEY', config.OPENROUTER_API_KEY)}
            status={status.OPENROUTER_API_KEY}
            errorMessage={errors.OPENROUTER_API_KEY}
            placeholder={t('openrouter.placeholder')}
            required={!hasFalKey}
            helpText={t('openrouter.help')}
            latency={latencies?.OPENROUTER_API_KEY}
            saved={savedProviders.includes('openrouter')}
            onRevoke={
              onRevokeProvider ? () => onRevokeProvider('openrouter', 'OPENROUTER_API_KEY') : undefined
            }
            isRevoking={revokingProvider === 'openrouter'}
          />
          {receipts?.OPENROUTER_API_KEY && (
            <ValidationReceiptCard
              receipt={receipts.OPENROUTER_API_KEY}
              latencyMs={latencies?.OPENROUTER_API_KEY}
            />
          )}
          <ByokHelpTip provider="openrouter" />
        </div>

        {OPTIONAL_OVERRIDE_FIELDS.map(({ id, i18nKey, key, provider, helpTip, badgeOverride }) => (
          <div key={id} className="space-y-1.5">
            <ApiKeyInput
              id={id}
              label={`${t(`${i18nKey}.label`)}  (${badgeOverride ?? t(`${i18nKey}.optionalBadge`)})`}
              value={config[key] ?? ''}
              onChange={(v) => updateConfig(key, v)}
              onVerify={() => verifyKey(provider, key, config[key] ?? '')}
              status={status[key] ?? 'idle'}
              errorMessage={errors[key]}
              placeholder={t(`${i18nKey}.placeholder`)}
              required={false}
              helpText={t(`${i18nKey}.help`)}
              latency={latencies?.[key]}
              saved={savedProviders.includes(provider)}
              onRevoke={onRevokeProvider ? () => onRevokeProvider(provider, key) : undefined}
              isRevoking={revokingProvider === provider}
            />
            {receipts?.[key] && (
              <ValidationReceiptCard receipt={receipts[key]} latencyMs={latencies?.[key]} />
            )}
            {helpTip && <ByokHelpTip provider={helpTip} />}
          </div>
        ))}

        <ExtraProviders
          config={config}
          updateConfig={updateConfig}
          verifyKey={verifyKey}
          status={status}
          errors={errors}
          latencies={latencies}
          savedProviders={savedProviders}
          onRevokeProvider={onRevokeProvider}
          revokingProvider={revokingProvider}
        />

        <div className="pt-2">
          <SocialRelayByokCard />
        </div>
      </section>

      {saveError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-destructive/10 border border-destructive/25 text-destructive text-sm font-medium"
        >
          {saveError}
        </div>
      )}

      <ApiKeysStepFooter
        onBack={onBack}
        onNext={onNext}
        isSaving={isSaving}
        backLabel={actions('back')}
        nextLabel={actions('next')}
        savingLabel={actions('saving')}
      />
    </div>
  );
}

function ApiKeysStepFooter({
  onBack,
  onNext,
  isSaving,
  backLabel,
  nextLabel,
  savingLabel,
}: {
  onBack?: () => void;
  onNext: () => void;
  isSaving?: boolean;
  backLabel: string;
  nextLabel: string;
  savingLabel: string;
}) {
  return (
    <div className="flex justify-between items-center pt-4 border-t border-border">
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] text-sm text-muted-foreground hover:text-foreground font-medium px-4 py-2 transition-colors"
        >
          {backLabel}
        </button>
      ) : (
        <div />
      )}
      <button
        type="button"
        onClick={onNext}
        disabled={isSaving}
        className="min-h-[44px] inline-flex items-center justify-center rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-95 transition-opacity disabled:opacity-50 shadow-xs"
      >
        {isSaving ? `${savingLabel}...` : nextLabel}
      </button>
    </div>
  );
}
