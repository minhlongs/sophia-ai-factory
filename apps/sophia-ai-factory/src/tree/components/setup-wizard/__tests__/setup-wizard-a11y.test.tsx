// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { ApiKeyInput } from '../api-key-input';
import { AccountStep } from '../steps/account-step';

describe('Setup Wizard BYOK WCAG 2.2 AA', () => {
  afterEach(() => {
    cleanup();
  });

  it('wires aria-invalid, aria-describedby, role="alert", and 44px mobile touch targets on ApiKeyInput', () => {
    render(
      <ApiKeyInput
        id="openrouter-key"
        label="OpenRouter API Key"
        value="sk-bad"
        onChange={vi.fn()}
        onVerify={vi.fn()}
        status="invalid"
        errorMessage="Invalid API key"
      />,
    );

    const input = screen.getByLabelText(/OpenRouter API Key/i);
    const alert = screen.getByRole('alert');
    expect(alert.getAttribute('id')).toBe('openrouter-key-feedback');
    expect(alert.textContent).toContain('Invalid API key');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe('openrouter-key-feedback');

    const eyeBtn = screen.getByRole('button', { name: /Show API key/i });
    expect(eyeBtn.getAttribute('aria-pressed')).toBe('false');
    expect(eyeBtn.className).toContain('min-h-[44px]');
    expect(eyeBtn.className).toContain('min-w-[44px]');

    const verifyBtn = screen.getByRole('button', { name: 'Verify' });
    expect(verifyBtn.className).toContain('min-h-[44px]');
    expect(verifyBtn.className).toContain('min-w-[44px]');
  });

  it('applies 44px mobile touch target on Revoke button when key is saved', () => {
    render(
      <ApiKeyInput
        id="elevenlabs-key"
        label="ElevenLabs API Key"
        value=""
        saved={true}
        onChange={vi.fn()}
        onVerify={vi.fn()}
        onRevoke={vi.fn()}
        status="idle"
      />,
    );

    const revokeBtn = screen.getByRole('button', { name: 'Revoke' });
    expect(revokeBtn.className).toContain('min-h-[44px]');
    expect(revokeBtn.className).toContain('min-w-[44px]');
  });

  it('renders at most one element with feedbackId when saved key has an idle errorMessage', () => {
    const { container } = render(
      <ApiKeyInput
        id="heygen-key"
        label="HeyGen API Key"
        value=""
        saved={true}
        onChange={vi.fn()}
        onVerify={vi.fn()}
        status="idle"
        errorMessage="Revoke failed, please retry"
      />,
    );

    const feedbackNodes = container.querySelectorAll('#heygen-key-feedback');
    expect(feedbackNodes.length).toBe(1);
    expect(feedbackNodes[0]?.getAttribute('role')).toBe('alert');
    expect(feedbackNodes[0]?.textContent).toContain('Revoke failed, please retry');
  });

  it('links Workspace Name label to input and sets aria-pressed + 44px mobile targets on toggles', () => {
    render(
      <AccountStep
        onNext={vi.fn()}
        onBack={vi.fn()}
        accountEmail="founder@sophia.ai"
      />,
    );

    const workspaceInput = screen.getByLabelText(/Workspace Name \/ Tên không gian/i);
    expect(workspaceInput.getAttribute('id')).toBe('wizard-workspace-name');

    const viBtn = screen.getByRole('button', { name: /Tiếng Việt/i });
    const enBtn = screen.getByRole('button', { name: /English/i });
    expect(viBtn.getAttribute('aria-pressed')).toBe('true');
    expect(enBtn.getAttribute('aria-pressed')).toBe('false');
    expect(viBtn.className).toContain('min-h-[44px]');
    expect(enBtn.className).toContain('min-h-[44px]');

    fireEvent.click(enBtn);
    expect(enBtn.getAttribute('aria-pressed')).toBe('true');
    expect(viBtn.getAttribute('aria-pressed')).toBe('false');

    const viralBtn = screen.getByRole('button', { name: /viral/i });
    const proBtn = screen.getByRole('button', { name: /professional/i });
    expect(viralBtn.getAttribute('aria-pressed')).toBe('true');
    expect(proBtn.getAttribute('aria-pressed')).toBe('false');
    expect(viralBtn.className).toContain('min-h-[44px]');
    expect(proBtn.className).toContain('min-h-[44px]');

    fireEvent.click(proBtn);
    expect(proBtn.getAttribute('aria-pressed')).toBe('true');
    expect(viralBtn.getAttribute('aria-pressed')).toBe('false');
  });
});
