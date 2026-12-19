import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useByokForm } from '../form/use-byok-form';
import { isProviderTestable, stripNamespace } from '../form/types';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, string>) => {
    if (key === 'saved') return `saved:${values?.provider}`;
    if (key === 'cleared') return `cleared:${values?.provider}`;
    if (key === 'clear_confirm') return `confirm:${values?.label}`;
    return key;
  },
}));

const saveByokProviderKeyMock = vi.fn();
const testByokProviderKeyMock = vi.fn();
const deleteByokProviderKeyMock = vi.fn();

vi.mock('../form/byok-form-sections', () => ({
  saveByokProviderKey: (...args: unknown[]) => saveByokProviderKeyMock(...args),
  testByokProviderKey: (...args: unknown[]) => testByokProviderKeyMock(...args),
  deleteByokProviderKey: (...args: unknown[]) => deleteByokProviderKeyMock(...args),
}));

const fakeEvent = { preventDefault: vi.fn() } as unknown as React.FormEvent;

describe('BYOK types helpers (#451)', () => {
  it('marks hunter as non-testable and openrouter as testable', () => {
    expect(isProviderTestable('hunter')).toBe(false);
    expect(isProviderTestable('openrouter')).toBe(true);
    expect(isProviderTestable('apollo')).toBe(true);
  });

  it('strips byok. prefix in stripNamespace', () => {
    expect(stripNamespace('byok.validate.too_short')).toBe('validate.too_short');
    expect(stripNamespace('error_format')).toBe('error_format');
  });
});

describe('useByokForm (#451 hunter test guard)', () => {
  beforeEach(() => {
    saveByokProviderKeyMock.mockReset();
    testByokProviderKeyMock.mockReset();
    deleteByokProviderKeyMock.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('saves hunter key WITHOUT calling /api/user/byok/test', async () => {
    saveByokProviderKeyMock.mockResolvedValueOnce({ ok: true });

    const { result } = renderHook(() => useByokForm([]));
    const validHunterKey = 'a'.repeat(40);

    act(() => {
      result.current.handleInputChange('hunter', validHunterKey);
    });

    await act(async () => {
      result.current.handleSingleSubmit(fakeEvent, 'hunter');
    });

    await waitFor(() => {
      expect(result.current.configured).toContain('hunter');
      expect(result.current.status).toBe('saved:hunter');
    });

    expect(saveByokProviderKeyMock).toHaveBeenCalledWith('hunter', validHunterKey);
    expect(testByokProviderKeyMock).not.toHaveBeenCalled();
  });

  it('ignores direct handleTest("hunter") without calling testByokProviderKey', async () => {
    const { result } = renderHook(() => useByokForm(['hunter']));

    await act(async () => {
      await result.current.handleTest('hunter');
    });

    expect(testByokProviderKeyMock).not.toHaveBeenCalled();
    expect(result.current.testingProvider).toBeNull();
  });

  it('saves openrouter key AND auto-calls testByokProviderKey', async () => {
    saveByokProviderKeyMock.mockResolvedValueOnce({ ok: true });
    testByokProviderKeyMock.mockResolvedValueOnce({
      provider: 'openrouter',
      ok: true,
      latencyMs: 120,
    });

    const { result } = renderHook(() => useByokForm([]));
    const validOpenRouterKey = `sk-or-v1-${'a'.repeat(40)}`;

    act(() => {
      result.current.handleInputChange('openrouter', validOpenRouterKey);
    });

    await act(async () => {
      result.current.handleSingleSubmit(fakeEvent, 'openrouter');
    });

    await waitFor(() => {
      expect(result.current.configured).toContain('openrouter');
      expect(result.current.testResults.openrouter).toEqual({
        provider: 'openrouter',
        ok: true,
        latencyMs: 120,
      });
    });

    expect(saveByokProviderKeyMock).toHaveBeenCalledWith('openrouter', validOpenRouterKey);
    expect(testByokProviderKeyMock).toHaveBeenCalledWith('openrouter');
  });

  it('handles testByokProviderKey errors for testable providers', async () => {
    testByokProviderKeyMock.mockRejectedValueOnce(new Error('Upstream timeout'));
    const { result } = renderHook(() => useByokForm(['openrouter']));

    await act(async () => {
      await result.current.handleTest('openrouter');
    });
    expect(result.current.testResults.openrouter).toEqual({
      provider: 'openrouter',
      ok: false,
      error: 'Upstream timeout',
    });

    testByokProviderKeyMock.mockRejectedValueOnce('raw-failure');
    await act(async () => {
      await result.current.handleTest('openrouter');
    });
    expect(result.current.testResults.openrouter).toEqual({
      provider: 'openrouter',
      ok: false,
      error: 'network_error',
    });
  });

  it('handles validation errors, API errors, and network errors on submit', async () => {
    const { result } = renderHook(() => useByokForm(['openrouter']));

    // Validation failure (short key)
    act(() => {
      result.current.handleInputChange('openrouter', 'short');
    });
    act(() => {
      result.current.handleSingleSubmit(fakeEvent, 'openrouter');
    });
    expect(result.current.status).toBeTruthy();
    expect(saveByokProviderKeyMock).not.toHaveBeenCalled();

    // API failure (!res.ok)
    const validKey = `sk-or-v1-${'b'.repeat(40)}`;
    saveByokProviderKeyMock.mockResolvedValueOnce({ ok: false, error: 'Bad key' });
    act(() => {
      result.current.handleInputChange('openrouter', validKey);
    });
    await act(async () => {
      result.current.handleSingleSubmit(fakeEvent, 'openrouter');
    });
    await waitFor(() => {
      expect(result.current.status).toBe('Bad key');
    });

    // Network failure
    saveByokProviderKeyMock.mockRejectedValueOnce(new Error('offline'));
    await act(async () => {
      result.current.handleSingleSubmit(fakeEvent, 'openrouter');
    });
    await waitFor(() => {
      expect(result.current.status).toBe('network_error');
    });
  });

  it('toggles editing state and clears input when cancelling edit', () => {
    const { result } = renderHook(() => useByokForm(['openrouter']));

    act(() => {
      result.current.toggleEditing('openrouter', true);
      result.current.handleInputChange('openrouter', 'draft-key');
    });
    expect(result.current.editingProviders.openrouter).toBe(true);
    expect(result.current.keyInputs.openrouter).toBe('draft-key');

    act(() => {
      result.current.toggleEditing('openrouter', false);
    });
    expect(result.current.editingProviders.openrouter).toBe(false);
    expect(result.current.keyInputs.openrouter).toBe('');
  });

  it('handles handleClear cancel, success, API error, and network error', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm');
    const { result } = renderHook(() => useByokForm(['hunter', 'openrouter']));

    // Cancelled confirm
    confirmSpy.mockReturnValueOnce(false);
    act(() => {
      result.current.handleClear('hunter');
    });
    expect(deleteByokProviderKeyMock).not.toHaveBeenCalled();

    // Success clear
    confirmSpy.mockReturnValueOnce(true);
    deleteByokProviderKeyMock.mockResolvedValueOnce({ ok: true });
    await act(async () => {
      result.current.handleClear('hunter');
    });
    await waitFor(() => {
      expect(result.current.configured).not.toContain('hunter');
      expect(result.current.status).toBe('cleared:hunter');
    });

    // API error
    confirmSpy.mockReturnValueOnce(true);
    deleteByokProviderKeyMock.mockResolvedValueOnce({ ok: false });
    await act(async () => {
      result.current.handleClear('openrouter');
    });
    await waitFor(() => {
      expect(result.current.status).toBe('error_format');
    });

    // Network error
    confirmSpy.mockReturnValueOnce(true);
    deleteByokProviderKeyMock.mockRejectedValueOnce(new Error('offline'));
    await act(async () => {
      result.current.handleClear('openrouter');
    });
    await waitFor(() => {
      expect(result.current.status).toBe('network_error');
    });
  });
});
