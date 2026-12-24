import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

const mockRequireAdminWithRecentAuth = vi.fn();
const mockGetRefundById = vi.fn();
const mockUpdateRefundStatus = vi.fn();
const mockWriteAuditLog = vi.fn();
const mockSendRefundApprovedEmail = vi.fn();
const mockSendRefundRejectedEmail = vi.fn();
const mockGetD1 = vi.fn();
const mockLoggerError = vi.fn();

vi.mock('@/seed/auth/require-admin', () => ({
  requireAdminWithRecentAuth: (...args: unknown[]) => mockRequireAdminWithRecentAuth(...args),
}));

vi.mock('@/land/refunds/refund-repo', () => ({
  getRefundById: (...args: unknown[]) => mockGetRefundById(...args),
  updateRefundStatus: (...args: unknown[]) => mockUpdateRefundStatus(...args),
}));

vi.mock('@/tree/admin/audit-log', () => ({
  writeAuditLog: (...args: unknown[]) => mockWriteAuditLog(...args),
}));

vi.mock('@/land/billing/email/send-refund-emails', () => ({
  sendRefundApprovedEmail: (...args: unknown[]) => mockSendRefundApprovedEmail(...args),
  sendRefundRejectedEmail: (...args: unknown[]) => mockSendRefundRejectedEmail(...args),
}));

vi.mock('@/seed/db/client', () => ({
  getD1: (...args: unknown[]) => mockGetD1(...args),
}));

vi.mock('@/seed/utils/logger-utility', () => ({
  logger: {
    error: (...args: unknown[]) => mockLoggerError(...args),
    info: vi.fn(),
    warn: vi.fn(),
  },
}));

import { PATCH } from '../route';

function makePatchRequest(body: unknown): NextRequest {
  return new NextRequest('https://example.com/api/admin/refunds/ref-1', {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

function makeMockD1(options: {
  email?: string | null;
  batchThrows?: unknown;
} = {}): D1Database {
  const email = options.email === undefined ? 'buyer@example.com' : options.email;
  return {
    prepare: vi.fn(() => ({
      bind: vi.fn(() => ({
        first: vi.fn(async () => (email ? { email } : null)),
      })),
    })),
    batch: vi.fn(async () => {
      if (options.batchThrows !== undefined) {
        throw options.batchThrows;
      }
      return [];
    }),
  } as unknown as D1Database;
}

const PENDING_REFUND = {
  id: 'ref-1',
  user_id: 'user-1',
  purchase_id: 'pur-1',
  status: 'pending',
};

describe('PATCH /api/admin/refunds/[id]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAdminWithRecentAuth.mockResolvedValue({ user: { id: 'admin-1' } });
    mockGetRefundById.mockResolvedValue(PENDING_REFUND);
    mockUpdateRefundStatus.mockResolvedValue(true);
    mockWriteAuditLog.mockResolvedValue(undefined);
    mockSendRefundApprovedEmail.mockResolvedValue(undefined);
    mockSendRefundRejectedEmail.mockResolvedValue(undefined);
    mockGetD1.mockResolvedValue(makeMockD1());
  });

  it('returns auth response directly when admin check fails', async () => {
    mockRequireAdminWithRecentAuth.mockResolvedValue(
      NextResponse.json({ error: 'Forbidden' }, { status: 403 }),
    );

    const res = await PATCH(makePatchRequest({ action: 'approve' }), {
      params: Promise.resolve({ id: 'ref-1' }),
    });

    expect(res.status).toBe(403);
  });

  it('returns 400 when request body fails validation', async () => {
    const res = await PATCH(makePatchRequest({ action: 'invalid' }), {
      params: Promise.resolve({ id: 'ref-1' }),
    });

    expect(res.status).toBe(400);
    const json = (await res.json()) as { error: string };
    expect(json.error).toBe('Invalid body');
  });

  it('returns 404 when refund does not exist', async () => {
    mockGetRefundById.mockResolvedValue(null);

    const res = await PATCH(makePatchRequest({ action: 'approve' }), {
      params: Promise.resolve({ id: 'ref-missing' }),
    });

    expect(res.status).toBe(404);
  });

  it('returns 409 when refund was already reviewed', async () => {
    mockGetRefundById.mockResolvedValue({ ...PENDING_REFUND, status: 'approved' });

    const res = await PATCH(makePatchRequest({ action: 'approve' }), {
      params: Promise.resolve({ id: 'ref-1' }),
    });

    expect(res.status).toBe(409);
    const json = (await res.json()) as { error: string; status: string };
    expect(json.status).toBe('approved');
  });

  it('returns 409 when concurrent update fails to claim pending row', async () => {
    mockUpdateRefundStatus.mockResolvedValue(false);

    const res = await PATCH(makePatchRequest({ action: 'approve' }), {
      params: Promise.resolve({ id: 'ref-1' }),
    });

    expect(res.status).toBe(409);
    const json = (await res.json()) as { error: string };
    expect(json.error).toContain('concurrent');
  });

  it('approves refund, writes D1 audit batch, and sends approved email', async () => {
    mockSendRefundApprovedEmail.mockRejectedValue(new Error('smtp temp error'));

    const res = await PATCH(makePatchRequest({ action: 'approve', adminNotes: 'Verified' }), {
      params: Promise.resolve({ id: 'ref-1' }),
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: 'ref-1', status: 'approved' });
    expect(mockUpdateRefundStatus).toHaveBeenCalledWith({
      id: 'ref-1',
      status: 'approved',
      reviewedByUserId: 'admin-1',
      adminNotes: 'Verified',
    });
    expect(mockSendRefundApprovedEmail).toHaveBeenCalledWith({
      userEmail: 'buyer@example.com',
      purchaseId: 'pur-1',
    });
  });

  it('rejects refund and sends rejected email with admin notes', async () => {
    mockSendRefundRejectedEmail.mockRejectedValue(new Error('email fail'));

    const res = await PATCH(makePatchRequest({ action: 'reject', adminNotes: 'Outside window' }), {
      params: Promise.resolve({ id: 'ref-1' }),
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: 'ref-1', status: 'rejected' });
    expect(mockSendRefundRejectedEmail).toHaveBeenCalledWith({
      userEmail: 'buyer@example.com',
      purchaseId: 'pur-1',
      adminNotes: 'Outside window',
    });
  });

  it('falls back to writeAuditLog when D1 is unavailable for audit, then succeeds when D1 returns for notify', async () => {
    const db = makeMockD1({ email: null });
    mockGetD1.mockResolvedValueOnce(null).mockResolvedValueOnce(db);

    const res = await PATCH(makePatchRequest({ action: 'approve' }), {
      params: Promise.resolve({ id: 'ref-1' }),
    });

    expect(res.status).toBe(200);
    expect(mockWriteAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        actorUserId: 'admin-1',
        actionType: 'refund_approved',
        targetUserId: 'user-1',
      }),
    );
    expect(mockSendRefundApprovedEmail).not.toHaveBeenCalled();
  });

  it('treats audit log errors as non-fatal (both Error and non-Error)', async () => {
    mockGetD1
      .mockResolvedValueOnce(makeMockD1({ batchThrows: new Error('audit fail') }))
      .mockResolvedValueOnce(makeMockD1());

    const res1 = await PATCH(makePatchRequest({ action: 'approve' }), {
      params: Promise.resolve({ id: 'ref-1' }),
    });
    expect(res1.status).toBe(200);
    expect(mockLoggerError).toHaveBeenCalledWith(
      '[AdminRefunds] Audit log failed (non-fatal)',
      expect.any(Error),
    );

    mockGetD1
      .mockResolvedValueOnce(makeMockD1({ batchThrows: 'string-error' }))
      .mockResolvedValueOnce(makeMockD1());

    const res2 = await PATCH(makePatchRequest({ action: 'reject' }), {
      params: Promise.resolve({ id: 'ref-1' }),
    });
    expect(res2.status).toBe(200);
    expect(mockLoggerError).toHaveBeenCalledWith(
      '[AdminRefunds] Audit log failed (non-fatal)',
      undefined,
    );
  });

  it('returns 500 when D1 is missing during notify or unexpected error is thrown', async () => {
    mockGetD1.mockResolvedValue(null);

    const res1 = await PATCH(makePatchRequest({ action: 'approve' }), {
      params: Promise.resolve({ id: 'ref-1' }),
    });
    expect(res1.status).toBe(500);
    expect(await res1.json()).toEqual({ error: 'internal_error' });

    mockGetRefundById.mockRejectedValue('non-error-failure');
    const res2 = await PATCH(makePatchRequest({ action: 'approve' }), {
      params: Promise.resolve({ id: 'ref-1' }),
    });
    expect(res2.status).toBe(500);
    expect(mockLoggerError).toHaveBeenCalledWith('[AdminRefunds] PATCH failed', undefined);
  });
});
