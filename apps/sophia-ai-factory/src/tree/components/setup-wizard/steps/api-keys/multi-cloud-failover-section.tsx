import React from 'react';
import { useTranslations } from 'next-intl';
import { ApiKeyInput } from '@/tree/components/setup-wizard/api-key-input';
import { ValidationReceiptCard } from '@/tree/components/setup-wizard/validation-receipt-card';
import type { ApiKeysStepProps } from './types';

type MultiCloudFailoverProps = Pick<
  ApiKeysStepProps,
  | 'config'
  | 'updateConfig'
  | 'verifyKey'
  | 'status'
  | 'errors'
  | 'latencies'
  | 'receipts'
  | 'savedProviders'
  | 'onRevokeProvider'
  | 'revokingProvider'
>;

export function MultiCloudFailoverSection({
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
}: MultiCloudFailoverProps) {
  const t = useTranslations('setupWizard.apiKeys');

  return (
    <section
      data-testid="multi-cloud-failover-card"
      className="rounded-xl border border-border bg-card p-4 space-y-3"
    >
      <div className="space-y-1">
        <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-wide text-foreground">
          {t('multiCloudFailover.title')}
        </h3>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {t('multiCloudFailover.subtitle')}
        </p>
      </div>

      <div className="space-y-2">
        <ApiKeyInput
          id="wavespeed"
          label={`${t('wavespeed.label')} (${t('wavespeed.optionalBadge')})`}
          value={config.WAVESPEED_API_KEY ?? ''}
          onChange={(v) => updateConfig('WAVESPEED_API_KEY', v)}
          onVerify={() =>
            verifyKey('wavespeed', 'WAVESPEED_API_KEY', config.WAVESPEED_API_KEY ?? '')
          }
          status={status.WAVESPEED_API_KEY ?? 'idle'}
          errorMessage={errors.WAVESPEED_API_KEY}
          placeholder={t('wavespeed.placeholder')}
          required={false}
          helpText={t('wavespeed.help')}
          latency={latencies?.WAVESPEED_API_KEY}
          saved={savedProviders.includes('wavespeed')}
          onRevoke={
            onRevokeProvider
              ? () => onRevokeProvider('wavespeed', 'WAVESPEED_API_KEY')
              : undefined
          }
          isRevoking={revokingProvider === 'wavespeed'}
        />
        {receipts?.WAVESPEED_API_KEY && (
          <ValidationReceiptCard
            receipt={receipts.WAVESPEED_API_KEY}
            latencyMs={latencies?.WAVESPEED_API_KEY}
          />
        )}
      </div>

      <div className="space-y-2">
        <ApiKeyInput
          id="replicate"
          label={`${t('replicate.label')} (${t('replicate.optionalBadge')})`}
          value={config.REPLICATE_API_KEY}
          onChange={(v) => updateConfig('REPLICATE_API_KEY', v)}
          onVerify={() => verifyKey('replicate', 'REPLICATE_API_KEY', config.REPLICATE_API_KEY)}
          status={status.REPLICATE_API_KEY ?? 'idle'}
          errorMessage={errors.REPLICATE_API_KEY}
          placeholder={t('replicate.placeholder')}
          required={false}
          helpText={t('replicate.help')}
          latency={latencies?.REPLICATE_API_KEY}
          saved={savedProviders.includes('replicate')}
          onRevoke={
            onRevokeProvider
              ? () => onRevokeProvider('replicate', 'REPLICATE_API_KEY')
              : undefined
          }
          isRevoking={revokingProvider === 'replicate'}
        />
        {receipts?.REPLICATE_API_KEY && (
          <ValidationReceiptCard
            receipt={receipts.REPLICATE_API_KEY}
            latencyMs={latencies?.REPLICATE_API_KEY}
          />
        )}
      </div>
    </section>
  );
}
