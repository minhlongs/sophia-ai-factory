/**
 * Tests: deliverHandoverWelcomeEmail — must not stamp welcome_email_sent_at on failed send
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { CustomerHandoverRow } from '@/tree/handover/handover-types';

const { mockSendAutoHandoverWelcomeEmail, mockSendWelcomeEmail } = vi.hoisted(() => ({
  mockSendAutoHandoverWelcomeEmail: vi.fn(),
  mockSendWelcomeEmail: vi.fn(),
}));

vi.mock('@/tree/handover/handover-email-service', () => ({
  sendAutoHandoverWelcomeEmail: mockSendAutoHandoverWelcomeEmail,
  sendWelcomeEmail: mockSendWelcomeEmail,
}));

vi.mock('@/tree/handover/handover-doc-generator', () => ({
  generateHandoverDoc: vi.fn().mockReturnValue('# doc'),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { deliverHandoverWelcomeEmail } from '../welcome-resend-delivery';

function makeMockDb() {
  const run = vi.fn().mockResolvedValue({ success: true });
  const bind = vi.fn().mockReturnValue({ run });
  const prepare = vi.fn().mockReturnValue({ bind });
  return {
    db: { prepare } as unknown as D1Database,
    prepare,
    bind,
    run,
  };
}

const baseHandover: CustomerHandoverRow = {
  id: 'hov-1',
  customer_user_id: 'usr-1',
  agency_name: 'Acme',
  agency_type: 'other',
  tier: 'BASIC',
  source: 'auto_payment',
  starter_sops: null,
  created_at: 1_700_000_000,
  welcome_email_sent_at: null,
} as unknown as CustomerHandoverRow;

describe('deliverHandoverWelcomeEmail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('does NOT stamp welcome_email_sent_at and returns false when sendAutoHandoverWelcomeEmail fails', async () => {
    mockSendAutoHandoverWelcomeEmail.mockResolvedValueOnce({
      success: false,
      error: 'Cloudflare Email Service not configured',
    });
    const { db, prepare } = makeMockDb();

    const ok = await deliverHandoverWelcomeEmail({
      db,
      userRow: { id: 'usr-1', email: 'buyer@example.com', name: 'Buyer' },
      handover: baseHandover,
      magicLinkUrl: 'https://sophia.example.com/welcome/tok-1',
    });

    expect(ok).toBe(false);
    expect(prepare).not.toHaveBeenCalled();
  });

  it('stamps welcome_email_sent_at and returns true when sendAutoHandoverWelcomeEmail succeeds', async () => {
    mockSendAutoHandoverWelcomeEmail.mockResolvedValueOnce({
      success: true,
      emailId: 'cf-1',
    });
    const { db, prepare, run } = makeMockDb();

    const ok = await deliverHandoverWelcomeEmail({
      db,
      userRow: { id: 'usr-1', email: 'buyer@example.com', name: 'Buyer' },
      handover: baseHandover,
      magicLinkUrl: 'https://sophia.example.com/welcome/tok-1',
    });

    expect(ok).toBe(true);
    expect(prepare).toHaveBeenCalledWith(
      'UPDATE customer_handovers SET welcome_email_sent_at = ?1 WHERE id = ?2',
    );
    expect(run).toHaveBeenCalledOnce();
  });
});
