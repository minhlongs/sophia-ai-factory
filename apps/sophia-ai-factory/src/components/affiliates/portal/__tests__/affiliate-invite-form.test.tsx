// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AffiliateInviteForm } from '../affiliate-invite-form';

const mockRedeemAction = vi.fn();

vi.mock('@/forest/actions/affiliate-partner-actions', () => ({
  redeemAffiliateInviteAction: (...args: unknown[]) => mockRedeemAction(...args),
}));

describe('AffiliateInviteForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  function fillAndAccept(container: HTMLElement) {
    const textInputs = container.querySelectorAll('input[type="text"], input[type="email"]');
    if (textInputs[0]) fireEvent.change(textInputs[0], { target: { value: 'Jane Doe' } });
    if (textInputs[1]) fireEvent.change(textInputs[1], { target: { value: 'jane@example.com' } });
    const checkbox = container.querySelector('input[type="checkbox"]');
    if (checkbox) fireEvent.click(checkbox);
  }

  it('calls onSuccess when invitation redemption returns a partnerCode', async () => {
    mockRedeemAction.mockResolvedValue({ success: true, partnerCode: 'JANE_ABC123' });
    const onSuccess = vi.fn();
    const { container } = render(<AffiliateInviteForm token="tok_valid_1234567890" onSuccess={onSuccess} />);

    fillAndAccept(container);
    fireEvent.click(screen.getByRole('button', { name: /Accept Invitation/i }));

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledWith('JANE_ABC123');
    });
  });

  it('renders an inline role="alert" error when unauthenticated or server action fails', async () => {
    mockRedeemAction.mockResolvedValue({ success: false, error: 'Unauthorized' });
    const onSuccess = vi.fn();
    const { container } = render(<AffiliateInviteForm token="tok_valid_1234567890" onSuccess={onSuccess} />);

    fillAndAccept(container);
    fireEvent.click(screen.getByRole('button', { name: /Accept Invitation/i }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Unauthorized');
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('renders an inline role="alert" error when success lacks partnerCode', async () => {
    mockRedeemAction.mockResolvedValue({ success: true });
    const onSuccess = vi.fn();
    const { container } = render(<AffiliateInviteForm token="tok_valid_1234567890" onSuccess={onSuccess} />);

    fillAndAccept(container);
    fireEvent.click(screen.getByRole('button', { name: /Accept Invitation/i }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/no partner code/i);
    expect(onSuccess).not.toHaveBeenCalled();
  });
});
