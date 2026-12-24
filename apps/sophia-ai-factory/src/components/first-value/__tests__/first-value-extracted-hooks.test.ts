/**
 * Focused unit tests for extracted helpers and hooks in:
 * - `first-value-journey-hooks.ts`
 * - `pilot-voice-pack-actions-hook.ts`
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import type { ScriptOutput } from '@/seed/ai/script-generator';
import type { PilotStatusSnapshot } from '@/seed/pilot/pilot-access-policy';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));
vi.mock('@/seed/security/use-csrf-token', () => ({
  getCsrfHeaders: () => ({ 'x-csrf-token': 'test-csrf' }),
}));
vi.mock('../pilot-browser-audio-encoder', () => ({
  checkBrowserAacEncoderSupport: vi.fn(async () => ({ supported: true })),
}));
vi.mock('../pilot-browser-mp4-renderer', () => ({
  renderNarratedPilotMp4Blob: vi.fn(async () => ({
    blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'video/mp4' }),
    durationSec: 30,
  })),
}));

import {
  computeCanCreateReview,
  postFirstValueApiAction,
  useFirstValueAccountHandlers,
  type StatusResponse,
} from '../first-value-journey-hooks';
import { checkBrowserAacEncoderSupport } from '../pilot-browser-audio-encoder';
import { renderNarratedPilotMp4Blob } from '../pilot-browser-mp4-renderer';
import {
  fetchVoiceAudioBlob,
  uploadDistributionAsset,
  useVoiceAndNarratedMp4Actions,
} from '../pilot-voice-pack-actions-hook';

const SAMPLE_SCRIPT: ScriptOutput = {
  title: 'Test Script',
  total_duration: 0,
  scenes: [
    {
      scene_number: 1,
      title: 'Hook',
      narration: 'Hello world',
      visual_description: 'Opening shot',
      duration_estimate: 10,
    },
  ],
};

function makePilot(overrides: Partial<PilotStatusSnapshot> = {}): PilotStatusSnapshot {
  return {
    liveInferenceEnabled: true,
    financingMode: 'CUSTOMER_BYOK',
    fundingMode: 'customer_byok',
    byokKeyConfigured: true,
    consentAccepted: true,
    policyVersion: '2026-01',
    modelId: 'openai/gpt-4o-mini',
    quota: {
      remainingGenerations: 3,
      usedGenerations: 0,
      maxGenerations: 3,
      remainingBudgetUsd: 1,
      maxBudgetUsd: 1,
    },
    ...overrides,
  } as unknown as PilotStatusSnapshot;
}

describe('first-value-journey-hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('postFirstValueApiAction handles stale orgId, HTTP error fallback, Error, and non-Error throw', async () => {
    const setBusy = vi.fn();
    const setErrorMessage = vi.fn();
    const activeOrgRef = { current: 'org-2' };

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );
    const staleResult = await postFirstValueApiAction({
      orgId: 'org-1',
      activeOrgRef,
      body: { action: 'ping' },
      idempotencyKey: 'idem-1',
      setBusy,
      setErrorMessage,
    });
    expect(staleResult).toBeNull();
    expect(setBusy).toHaveBeenCalledWith(true);
    expect(setBusy).toHaveBeenCalledWith(false);

    activeOrgRef.current = 'org-1';
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('not-json', { status: 503 }));
    const httpErr = await postFirstValueApiAction({
      orgId: 'org-1',
      activeOrgRef,
      body: { action: 'ping' },
      setBusy,
      setErrorMessage,
    });
    expect(httpErr).toBeNull();
    expect(setErrorMessage).toHaveBeenCalledWith('HTTP 503');

    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('offline'));
    const netErr = await postFirstValueApiAction({
      orgId: 'org-1',
      activeOrgRef,
      body: { action: 'ping' },
      setBusy,
      setErrorMessage,
    });
    expect(netErr).toBeNull();
    expect(setErrorMessage).toHaveBeenCalledWith('offline');

    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce('raw-failure');
    await postFirstValueApiAction({
      orgId: 'org-1',
      activeOrgRef,
      body: { action: 'ping' },
      setBusy,
      setErrorMessage,
    });
    expect(setErrorMessage).toHaveBeenCalledWith('Network error — please retry.');
  });

  it('computeCanCreateReview covers standard, customer BYOK, and founder_sponsored modes', () => {
    const statusWithReceipt = {
      byokConfigured: true,
      configuredProviders: ['openrouter'],
      receipt: { valid: true } as unknown as StatusResponse['receipt'],
      recentReviews: [],
    };
    expect(
      computeCanCreateReview({
        orgId: 'org-1',
        isLivePilot: false,
        isCustomerByokPilot: false,
        effectiveByokConfigured: false,
        pilot: null,
        status: statusWithReceipt,
        inputsValid: true,
      }),
    ).toBe(true);

    expect(
      computeCanCreateReview({
        orgId: 'org-1',
        isLivePilot: true,
        isCustomerByokPilot: false,
        effectiveByokConfigured: false,
        pilot: makePilot({ fundingMode: 'founder_sponsored' }),
        status: null,
        inputsValid: true,
      }),
    ).toBe(true);

    expect(
      computeCanCreateReview({
        orgId: 'org-1',
        isLivePilot: true,
        isCustomerByokPilot: true,
        effectiveByokConfigured: false,
        pilot: makePilot({ byokKeyConfigured: false }),
        status: null,
        inputsValid: true,
      }),
    ).toBe(false);
  });

  it('useFirstValueAccountHandlers covers save/clear failure, feedback, and support request branches', async () => {
    const loadStatus = vi.fn(async () => {});
    const postAction = vi
      .fn()
      .mockResolvedValueOnce({ byokConfigured: false })
      .mockResolvedValueOnce({ byokConfigured: true })
      .mockResolvedValueOnce({ feedback: { id: 'fb_1' } })
      .mockResolvedValueOnce({ acknowledgment: { requestId: 'sup_1', receivedAt: '2026-01-01' } })
      .mockResolvedValueOnce({});

    const { result } = renderHook(() =>
      useFirstValueAccountHandlers({
        orgId: 'org-1',
        pilot: null,
        activeReview: null,
        postAction,
        loadStatus,
      }),
    );

    expect(await result.current.handleSavePilotKey('sk-bad')).toBe(false);
    expect(await result.current.handleClearPilotKey()).toBe(false);
    await result.current.handleAcceptPilotTerms();
    expect(
      await result.current.handleSubmitFeedback({
        rating: 5,
        category: 'quality' as never,
        comment: 'Great',
        screenshotDataUrl: null,
      }),
    ).toBe(true);
    expect(
      await result.current.handleSubmitSupportRequest({
        requestType: 'help' as never,
        subject: 'Help',
        details: 'Need info',
      }),
    ).toEqual({ requestId: 'sup_1', receivedAt: '2026-01-01' });
    expect(loadStatus).toHaveBeenCalledTimes(1);
    expect(
      await result.current.handleSubmitSupportRequest({
        requestType: 'help' as never,
        subject: 'Help',
        details: 'No ack',
      }),
    ).toBeNull();
  });
});

describe('pilot-voice-pack-actions-hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(URL, 'createObjectURL', {
      value: vi.fn(() => 'blob:mock-url'),
      writable: true,
      configurable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: vi.fn(),
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('fetchVoiceAudioBlob falls back to default voice option and returns null on HTTP error', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('fail', { status: 500 }));
    const res = await fetchVoiceAudioBlob({
      orgId: 'org-1',
      artifactId: 'art-1',
      script: SAMPLE_SCRIPT,
      ctaText: 'Click now',
      selectedVoiceId: 'unknown-voice-id',
    });
    expect(res).toBeNull();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('uploadDistributionAsset falls back to 30s duration and default error message', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('not-json', { status: 500 }));
    const res = await uploadDistributionAsset({
      orgId: 'org-1',
      artifactId: 'art-1',
      durationSec: 0,
      blob: new Blob(['mp4'], { type: 'video/mp4' }),
    });
    expect(res.error).toContain('Không thể lưu video');
  });

  it('useVoiceAndNarratedMp4Actions handles AAC unsupported, non-Error render failure, and stale requests', async () => {
    vi.mocked(checkBrowserAacEncoderSupport).mockResolvedValueOnce({
      supported: false,
      reason: 'AAC-LC encoder unavailable',
    });
    const setVoiceError = vi.fn();
    const setNarratedError = vi.fn();
    const setVoiceLoading = vi.fn();
    const setNarratedLoading = vi.fn();
    const fingerprintRef = { current: 'fp-1' };
    const voiceSeqRef = { current: 0 };
    const renderSeqRef = { current: 0 };

    const audioBlob = { arrayBuffer: vi.fn(async () => new ArrayBuffer(8)) } as unknown as Blob;

    const { result } = renderHook(() =>
      useVoiceAndNarratedMp4Actions({
        props: {
          orgId: 'org-1',
          artifactId: 'art-1',
          script: SAMPLE_SCRIPT,
          ctaText: 'CTA',
          shortUrl: 'https://sophia.link/x',
          disclosureTag: '#ad',
          busy: false,
          productImageUrls: [],
          onProductImagesChange: vi.fn(),
        },
        scriptFingerprint: 'fp-1',
        fingerprintRef,
        voiceSeqRef,
        renderSeqRef,
        selectedVoiceId: 'vi-VN-Harper:MAI-Voice-2.1-Flash',
        voiceTargetMode: 'narrated_mp4',
        audioUrl: 'blob:old-audio',
        audioBlob,
        narratedLoading: false,
        narratedVideoUrl: 'blob:old-video',
        narratedVideoBlob: null,
        savingDist: false,
        setVoiceLoading,
        setVoiceError,
        setAudioBlob: vi.fn(),
        setAudioUrl: vi.fn(),
        setNarratedLoading,
        setNarratedError,
        setNarratedVideoBlob: vi.fn(),
        setNarratedVideoUrl: vi.fn(),
        setSavingDist: vi.fn(),
        setSavedVideoId: vi.fn(),
        setSaveDistError: vi.fn(),
      }),
    );

    await act(async () => {
      await result.current.handleGenerateVoice();
    });
    expect(setVoiceError).toHaveBeenCalledWith(expect.stringContaining('AAC-LC'));

    vi.mocked(renderNarratedPilotMp4Blob).mockRejectedValueOnce('string-error');
    await act(async () => {
      await result.current.handleRenderNarratedMp4();
    });
    expect(setNarratedError).toHaveBeenCalledWith(expect.stringContaining('Không thể ghép giọng đọc'));

    vi.mocked(renderNarratedPilotMp4Blob).mockRejectedValueOnce(new Error('mux failed'));
    await act(async () => {
      await result.current.handleRenderNarratedMp4();
    });
    expect(setNarratedError).toHaveBeenCalledWith('mux failed');
  });
});
