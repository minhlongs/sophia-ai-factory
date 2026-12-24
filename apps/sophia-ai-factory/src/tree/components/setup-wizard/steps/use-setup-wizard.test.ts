import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSetupWizard } from './use-setup-wizard';
import { requestKeyValidation } from './use-setup-wizard-actions';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('./use-setup-wizard-helpers', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./use-setup-wizard-helpers')>();
  return { ...actual, bootstrapSetupWizardState: vi.fn() };
});
vi.mock('./use-setup-wizard-actions', () => ({
  requestKeyValidation: vi.fn(),
  requestProviderRevoke: vi.fn(),
  validateAndSaveConfiguredKeys: vi.fn(),
}));

describe('useSetupWizard provider validation feedback', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    { unverified: true, expectedStatus: 'idle' },
    { unverified: false, expectedStatus: 'invalid' },
  ])('uses $expectedStatus for unverified=$unverified without retaining approval', async ({ unverified, expectedStatus }) => {
    vi.mocked(requestKeyValidation).mockResolvedValue({
      valid: false, latencyMs: 0, unverified, errorMessage: 'Provider verification unavailable',
    });
    const { result } = renderHook(() => useSetupWizard());
    act(() => result.current.updateConfig('FAL_API_KEY', 'fal-test-key-12345'));
    let valid: boolean | undefined;
    await act(async () => { valid = await result.current.verifyKey('fal-ai', 'FAL_API_KEY', 'fal-test-key-12345'); });
    expect(valid).toBe(false);
    expect(result.current.status.FAL_API_KEY).toBe(expectedStatus);
    expect(result.current.errors.FAL_API_KEY).toBe('Provider verification unavailable');
    expect(result.current.receipts.FAL_API_KEY).toBeUndefined();
  });
});
