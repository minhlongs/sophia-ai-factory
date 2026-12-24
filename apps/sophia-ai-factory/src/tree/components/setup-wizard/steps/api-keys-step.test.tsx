/**
 * Basic rendering + interaction tests for ApiKeysStep.
 * Verifies 1-Key FAL_KEY, 3-Pillar Multi-Cloud Failover (WaveSpeedAI + Replicate),
 * optional overrides, and that dead legacy fields (D-ID / MuAPI) are not rendered.
 */

import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ApiKeysStep } from '@/tree/components/setup-wizard/steps/api-keys-step';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => {
    const translations: Record<string, string> = {
      title: 'AI Service Configuration',
      subtitle: 'Enter API keys for the AI services powering Sophia.',
      'openrouter.label': 'OpenRouter API Key (Optional Override)',
      'openrouter.placeholder': 'sk-or-...',
      'openrouter.help': 'Get your key at openrouter.ai/keys',
      'anthropic.label': 'Anthropic API Key (Optional LLM Override)',
      'anthropic.placeholder': 'sk-ant-...',
      'anthropic.help': 'Get your key at console.anthropic.com/keys',
      'elevenlabs.label': 'ElevenLabs API Key (Optional Override)',
      'elevenlabs.placeholder': 'sk_...',
      'elevenlabs.help': 'Get your key at elevenlabs.io/subscription',
      'elevenlabs.optionalBadge': 'Add later',
      'wavespeed.label': 'WaveSpeedAI API Key (Failover Pillar #2)',
      'wavespeed.placeholder': 'ws_...',
      'wavespeed.help': 'Get your key at wavespeed.ai/accesskey',
      'wavespeed.optionalBadge': 'Pillar #2 · $0/mo',
      'replicate.label': 'Replicate API Key (Failover Pillar #3)',
      'replicate.placeholder': 'r8_...',
      'replicate.help': 'Get your key at replicate.com/account/api-tokens',
      'replicate.optionalBadge': 'Pillar #3 · $0/mo',
      'heygen.label': 'HeyGen API Key (Legacy Optional)',
      'heygen.placeholder': 'HeyGen API token',
      'heygen.help': 'Get your key at app.heygen.com',
      'falai.label': 'fal-ai API Key (1-Key All-in-One)',
      'falai.placeholder': 'key_id:key_secret',
      'falai.help': 'Get your key at fal.ai/dashboard/keys',
      'falai.optionalBadge': 'Recommended',
      'multiCloudFailover.title': '3-Pillar Multi-Cloud Survival Failover',
      'multiCloudFailover.subtitle': 'Optional failover pillars',
    };
    return translations[key] ?? key;
  },
}));

const defaultConfig = {
  OPENROUTER_API_KEY: '',
  ANTHROPIC_API_KEY: '',
  ELEVENLABS_API_KEY: '',
  DID_API_KEY: '',
  MUAPI_API_KEY: '',
  REPLICATE_API_KEY: '',
  WAVESPEED_API_KEY: '',
  FAL_API_KEY: '',
};

const defaultStatus: Record<string, 'idle' | 'validating' | 'valid' | 'invalid'> = {
  OPENROUTER_API_KEY: 'idle',
  ANTHROPIC_API_KEY: 'idle',
  ELEVENLABS_API_KEY: 'idle',
  DID_API_KEY: 'idle',
  MUAPI_API_KEY: 'idle',
  REPLICATE_API_KEY: 'idle',
  WAVESPEED_API_KEY: 'idle',
  FAL_API_KEY: 'idle',
};

describe('ApiKeysStep', () => {
  const mockUpdateConfig = vi.fn();
  const mockVerifyKey = vi.fn().mockResolvedValue(true);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders title and subtitle', () => {
    render(
      <ApiKeysStep
        config={defaultConfig}
        updateConfig={mockUpdateConfig}
        verifyKey={mockVerifyKey}
        status={defaultStatus}
        errors={{}}
        onNext={vi.fn()}
      />,
    );
    expect(screen.getByText('AI Service Configuration')).toBeDefined();
    expect(screen.getByText('Enter API keys for the AI services powering Sophia.')).toBeDefined();
  });

  it('renders 1-Key fal-ai, 3-Cloud Failover (WaveSpeedAI + Replicate), optional overrides, and hides dead MuAPI/D-ID', () => {
    render(
      <ApiKeysStep
        config={defaultConfig}
        updateConfig={mockUpdateConfig}
        verifyKey={mockVerifyKey}
        status={defaultStatus}
        errors={{}}
        onNext={vi.fn()}
      />,
    );
    expect(screen.getByLabelText(/fal-ai API Key/i)).toBeDefined();
    expect(screen.getByTestId('multi-cloud-failover-card')).toBeDefined();
    expect(screen.getByLabelText(/WaveSpeedAI API Key/i)).toBeDefined();
    expect(screen.getByLabelText(/Replicate API Key/i)).toBeDefined();
    expect(screen.getByLabelText(/OpenRouter API Key/i)).toBeDefined();
    expect(screen.getByLabelText(/ElevenLabs API Key/i)).toBeDefined();
    expect(screen.getByLabelText(/HeyGen API Key/i)).toBeDefined();
    expect(screen.getByLabelText(/Anthropic API Key/i)).toBeDefined();

    expect(screen.queryByLabelText(/D-ID/i)).toBeNull();
    expect(screen.queryByLabelText(/MuAPI/i)).toBeNull();
  });

  it('renders HeyGen and WaveSpeedAI password fields and wires updateConfig', () => {
    render(
      <ApiKeysStep
        config={defaultConfig}
        updateConfig={mockUpdateConfig}
        verifyKey={mockVerifyKey}
        status={defaultStatus}
        errors={{}}
        onNext={vi.fn()}
      />,
    );
    const heygenInput = screen.getByLabelText(/HeyGen/i);
    expect(heygenInput.getAttribute('type')).toBe('password');
    fireEvent.change(heygenInput, { target: { value: 'synthetic-heygen-token' } });
    expect(mockUpdateConfig).toHaveBeenCalledWith('HEYGEN_API_KEY', 'synthetic-heygen-token');

    const wsInput = screen.getByLabelText(/WaveSpeedAI/i);
    expect(wsInput.getAttribute('type')).toBe('password');
    fireEvent.change(wsInput, { target: { value: 'ws_live_1234567890abcdef' } });
    expect(mockUpdateConfig).toHaveBeenCalledWith('WAVESPEED_API_KEY', 'ws_live_1234567890abcdef');
  });

  it('calls updateConfig when user types in Anthropic field', () => {
    render(
      <ApiKeysStep
        config={defaultConfig}
        updateConfig={mockUpdateConfig}
        verifyKey={mockVerifyKey}
        status={defaultStatus}
        errors={{}}
        onNext={vi.fn()}
      />,
    );
    const anthropicInput = screen.getByLabelText(/Anthropic API Key/i);
    fireEvent.change(anthropicInput, { target: { value: 'sk-ant-test-key' } });
    expect(mockUpdateConfig).toHaveBeenCalledWith('ANTHROPIC_API_KEY', 'sk-ant-test-key');
  });

  it('calls verifyKey with correct provider for each of the 7 active fields', async () => {
    // Render order: fal-ai(0), wavespeed(1), replicate(2), openrouter(3), elevenlabs(4), heygen(5), anthropic(6)
    const configWithKeys = {
      FAL_API_KEY: 'key-fal',
      WAVESPEED_API_KEY: 'key-ws',
      REPLICATE_API_KEY: 'key-rep',
      OPENROUTER_API_KEY: 'key-or',
      ELEVENLABS_API_KEY: 'key-el',
      HEYGEN_API_KEY: 'key-hg',
      ANTHROPIC_API_KEY: 'key-ant',
      MUAPI_API_KEY: '',
      DID_API_KEY: '',
    };
    render(
      <ApiKeysStep
        config={configWithKeys}
        updateConfig={mockUpdateConfig}
        verifyKey={mockVerifyKey}
        status={defaultStatus}
        errors={{}}
        onNext={vi.fn()}
      />,
    );

    const verifyButtons = screen.getAllByText('Verify');
    expect(verifyButtons.length).toBe(7);

    fireEvent.click(verifyButtons[0]);
    expect(mockVerifyKey).toHaveBeenCalledWith('fal-ai', 'FAL_API_KEY', 'key-fal');

    fireEvent.click(verifyButtons[1]);
    expect(mockVerifyKey).toHaveBeenCalledWith('wavespeed', 'WAVESPEED_API_KEY', 'key-ws');

    fireEvent.click(verifyButtons[2]);
    expect(mockVerifyKey).toHaveBeenCalledWith('replicate', 'REPLICATE_API_KEY', 'key-rep');

    fireEvent.click(verifyButtons[3]);
    expect(mockVerifyKey).toHaveBeenCalledWith('openrouter', 'OPENROUTER_API_KEY', 'key-or');

    fireEvent.click(verifyButtons[4]);
    expect(mockVerifyKey).toHaveBeenCalledWith('elevenlabs', 'ELEVENLABS_API_KEY', 'key-el');

    fireEvent.click(verifyButtons[5]);
    expect(mockVerifyKey).toHaveBeenCalledWith('heygen', 'HEYGEN_API_KEY', 'key-hg');

    fireEvent.click(verifyButtons[6]);
    expect(mockVerifyKey).toHaveBeenCalledWith('anthropic', 'ANTHROPIC_API_KEY', 'key-ant');
  });

  it('features 1-Key FAL_KEY with 4-step $10 buying guide and marks OpenRouter optional when FAL_KEY is set', () => {
    const { container, rerender } = render(
      <ApiKeysStep
        config={{ ...defaultConfig, FAL_API_KEY: 'fal-id:fal-secret' }}
        updateConfig={mockUpdateConfig}
        verifyKey={mockVerifyKey}
        status={defaultStatus}
        errors={{}}
        onNext={vi.fn()}
      />,
    );

    const fastTrackCard = screen.getByTestId('fast-track-byok-card');
    expect(fastTrackCard.querySelector('#fal-ai')).not.toBeNull();
    expect(screen.getByTestId('fal-ai-buying-guide')).toBeDefined();
    expect(screen.getAllByText(/fal\.ai\/dashboard\/billing/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/fal\.ai\/dashboard\/keys/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/TẮT Auto-Topup/i).length).toBeGreaterThan(0);

    expect(container.querySelector('label[for="openrouter"]')?.textContent).not.toContain('*');
    expect(container.querySelector('label[for="fal-ai"]')?.textContent).not.toContain('*');

    rerender(
      <ApiKeysStep
        config={defaultConfig}
        updateConfig={mockUpdateConfig}
        verifyKey={mockVerifyKey}
        status={defaultStatus}
        errors={{}}
        savedProviders={[]}
        onNext={vi.fn()}
      />,
    );
    expect(container.querySelector('label[for="openrouter"]')?.textContent).toContain('*');
    expect(container.querySelector('label[for="fal-ai"]')?.textContent).toContain('*');
  });

  it('renders saved badges and triggers revoke when savedProviders are provided', () => {
    const mockRevoke = vi.fn();
    render(
      <ApiKeysStep
        config={defaultConfig}
        updateConfig={mockUpdateConfig}
        verifyKey={mockVerifyKey}
        status={defaultStatus}
        errors={{}}
        savedProviders={['wavespeed', 'openrouter', 'elevenlabs']}
        onRevokeProvider={mockRevoke}
        onNext={vi.fn()}
      />,
    );

    const savedBadges = screen.getAllByText(/Saved & Encrypted/i);
    expect(savedBadges.length).toBe(3);

    const revokeButtons = screen.getAllByText('Revoke');
    expect(revokeButtons.length).toBe(3);

    fireEvent.click(revokeButtons[0]);
    expect(mockRevoke).toHaveBeenCalledWith('wavespeed', 'WAVESPEED_API_KEY');

    fireEvent.click(revokeButtons[1]);
    expect(mockRevoke).toHaveBeenCalledWith('openrouter', 'OPENROUTER_API_KEY');
  });
});
