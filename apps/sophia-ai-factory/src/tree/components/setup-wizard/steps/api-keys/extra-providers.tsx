import React from 'react';
import { useTranslations } from 'next-intl';
import { ApiKeyInput } from '@/tree/components/setup-wizard/api-key-input';
import type { ApiKeysStepProps } from './types';

type ExtraProvidersProps = Pick<
  ApiKeysStepProps,
  | 'config'
  | 'updateConfig'
  | 'verifyKey'
  | 'status'
  | 'errors'
  | 'latencies'
  | 'savedProviders'
  | 'onRevokeProvider'
  | 'revokingProvider'
>;

export function ExtraProviders({
  config,
  updateConfig,
  verifyKey,
  status,
  errors,
  latencies,
  savedProviders = [],
  onRevokeProvider,
  revokingProvider,
}: ExtraProvidersProps) {
  const t = useTranslations('setupWizard.apiKeys');

  return (
    <ApiKeyInput
      id="anthropic"
      label={t('anthropic.label')}
      value={config.ANTHROPIC_API_KEY}
      onChange={(v) => updateConfig('ANTHROPIC_API_KEY', v)}
      onVerify={() => verifyKey('anthropic', 'ANTHROPIC_API_KEY', config.ANTHROPIC_API_KEY)}
      status={status.ANTHROPIC_API_KEY}
      errorMessage={errors.ANTHROPIC_API_KEY}
      placeholder={t('anthropic.placeholder')}
      helpText={t('anthropic.help')}
      latency={latencies?.ANTHROPIC_API_KEY}
      saved={savedProviders.includes('anthropic')}
      onRevoke={
        onRevokeProvider ? () => onRevokeProvider('anthropic', 'ANTHROPIC_API_KEY') : undefined
      }
      isRevoking={revokingProvider === 'anthropic'}
    />
  );
}
