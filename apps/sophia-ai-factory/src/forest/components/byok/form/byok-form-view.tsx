'use client';

// i18n-namespace: byok

import { isProVideoByokProvider, type ProVideoByokProvider } from '@/tree/byok/pro-video-provider-catalog';
import type { ByokKeyFormProps, Provider } from './types';
import {
  ByokStatusBanner,
  ByokProviderGrid,
  saveByokProviderKey,
  testByokProviderKey,
  deleteByokProviderKey,
  type ByokStatusBannerProps,
  type ByokProviderGridProps,
} from './byok-form-sections';
import { ProVideoByokSection } from './pro-video-byok-section';
import { useByokForm } from './use-byok-form';

export {
  ByokStatusBanner,
  ByokProviderGrid,
  ProVideoByokSection,
  saveByokProviderKey,
  testByokProviderKey,
  deleteByokProviderKey,
  useByokForm,
  type ByokStatusBannerProps,
  type ByokProviderGridProps,
};

export function ByokFormView({ configured: initialConfigured, locale }: ByokKeyFormProps) {
  const initialCore = initialConfigured.filter(
    (p): p is Provider => !isProVideoByokProvider(p),
  );
  const initialPro: ProVideoByokProvider[] = initialConfigured.filter(isProVideoByokProvider);

  const {
    configured,
    status,
    setStatus,
    isPending,
    testResults,
    testingProvider,
    keyInputs,
    editingProviders,
    validations,
    handleInputChange,
    toggleEditing,
    handleTest,
    handleSingleSubmit,
    handleClear,
  } = useByokForm(initialCore);

  return (
    <div className="space-y-6">
      <ByokStatusBanner status={status} onDismiss={() => setStatus(null)} />
      <ByokProviderGrid
        configured={configured}
        editingProviders={editingProviders}
        isPending={isPending}
        keyInputs={keyInputs}
        testResults={testResults}
        testingProvider={testingProvider}
        validations={validations}
        onInputChange={handleInputChange}
        onToggleEditing={toggleEditing}
        onSubmit={handleSingleSubmit}
        onTest={handleTest}
        onClear={handleClear}
      />
      <ProVideoByokSection initialConfigured={initialPro} locale={locale} />
    </div>
  );
}
