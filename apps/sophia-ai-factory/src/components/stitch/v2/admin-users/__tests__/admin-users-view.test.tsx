// @vitest-environment jsdom
/**
 * Tests for AdminUsersViewClient — list, search, confirm/cancel, persisted
 * readback, authorization failure, and read-after-write behavior.
 */

import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AdminUsersViewClient } from '../admin-users-view';

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function t(key: string, values?: Record<string, string | number>): string {
  const map: Record<string, string> = {
    title: 'Quản lý người dùng',
    subtitle: 'Xem và gói gói sản phẩm cho người dùng nền tảng.',
    searchPlaceholder: 'Tìm theo email hoặc ID người dùng…',
    refresh: 'Làm mới',
    'table.user': 'Người dùng',
    'table.id': 'ID',
    'table.globalRole': 'Quản trị',
    'table.workspace': 'Phân vùng',
    'table.tier': 'Gói sản phẩm',
    'table.subscriptionStatus': 'Thuê bao',
    'table.renderQuota': 'Hạn mức render',
    'table.byok': 'BYOK',
    'table.action': 'Gói sản phẩm',
    empty: 'Không tìm thấy người dùng nào.',
    'confirm.title': 'Xác nhận gói gói sản phẩm',
    'confirm.email': 'Email',
    'confirm.id': 'ID người dùng',
    'confirm.currentTier': 'Gói hiện tại',
    'confirm.proposedTier': 'Gói đề xuất',
    'confirm.note': 'Thao tác này chỉ thay đổi gói sản phẩm.',
    'confirm.cancel': 'Hủy',
    'confirm.confirm': 'Xác nhận gói MASTER',
    'alert.success': 'Đã cập nhật gói sản phẩm cho {email} thành {tier}.',
    'alert.error': 'Không thể cập nhật gói sản phẩm.',
  };
  let text = map[key] ?? key;
  if (typeof text === 'function') {
    text = (text as (tier: string) => string)(String(values?.tier ?? ''));
    values = undefined;
  }
  if (values) {
    for (const [k, v] of Object.entries(values)) {
      text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
    }
  }
  return text;
}

function renderView(locale = 'vi') {
  return render(<AdminUsersViewClient translations={t} />);
}

function mockUsersResponse(users: any[], total = users.length) {
  fetchMock.mockResolvedValueOnce(
    new Response(
      JSON.stringify({
        success: true,
        data: {
          users,
          pagination: { page: 1, pageSize: 25, total, totalPages: 1 },
        },
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    ),
  );
}

describe('AdminUsersViewClient', () => {
  it('renders a paginated user list', async () => {
    mockUsersResponse([
      {
        id: 'u-1',
        email: 'a@example.com',
        emailVerified: 1,
        globalRole: 'admin',
        workspaceMemberships: [
          { workspaceId: 'o-1', workspaceName: 'Acme', role: 'OWNER' },
        ],
        entitlement: 'MASTER',
        subscriptionStatus: 'active',
        renderQuota: { available: true, limit: 1000, used: 0, remaining: 1000 },
        byokConfiguredCount: 8,
      },
    ]);
    renderView('vi');
    await waitFor(() => expect(screen.getByText('a@example.com')).toBeTruthy());
    expect(screen.getByText('u-1')).toBeTruthy();
    expect(screen.getAllByText('Quản trị').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('MASTER')).toBeTruthy();
    expect(screen.getByText('8')).toBeTruthy();
  });

  it('renders empty state when no users', async () => {
    mockUsersResponse([], 0);
    renderView('vi');
    await waitFor(() =>
      expect(screen.getByText('Không tìm thấy người dùng nào.')).toBeTruthy(),
    );
  });

  it('searches by email', async () => {
    mockUsersResponse([], 0);
    renderView('vi');
    await waitFor(() =>
      expect(screen.getByPlaceholderText('Tìm theo email hoặc ID người dùng…')).toBeTruthy(),
    );
    const input = screen.getByPlaceholderText('Tìm theo email hoặc ID người dùng…');
    fireEvent.change(input, { target: { value: 'a@example.com' } });
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringContaining('search=a%40example.com'),
      expect.anything(),
    );
  });

  it('shows an inline alert on load failure', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ success: false }), { status: 403 }));
    renderView('vi');
    await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());
  });

  it('opens confirm dialog and cancels without mutating', async () => {
    mockUsersResponse([
      {
        id: 'u-1',
        email: 'a@example.com',
        emailVerified: 1,
        globalRole: 'user',
        workspaceMemberships: [],
        entitlement: 'BASIC',
        subscriptionStatus: 'active',
        renderQuota: { available: true, limit: 0, used: 0, remaining: 0 },
        byokConfiguredCount: 0,
      },
    ]);
    renderView('vi');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Gói sản phẩm' })).toBeTruthy(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Gói sản phẩm' }));
    expect(screen.getByText('Xác nhận gói gói sản phẩm')).toBeTruthy();
    fireEvent.click(screen.getByText('Hủy'));
    await waitFor(() =>
      expect(document.body.textContent).not.toContain('Xác nhận gói gói sản phẩm'),
    );
    // No PATCH was issued.
    const patchCalls = fetchMock.mock.calls.filter(
      (call) => call[1]?.method === 'PATCH',
    );
    expect(patchCalls.length).toBe(0);
  });

  it('executes tier change, refreshes via GET, and shows success alert', async () => {
    mockUsersResponse([
      {
        id: 'u-1',
        email: 'a@example.com',
        emailVerified: 1,
        globalRole: 'user',
        workspaceMemberships: [],
        entitlement: 'BASIC',
        subscriptionStatus: 'active',
        renderQuota: { available: true, limit: 0, used: 0, remaining: 0 },
        byokConfiguredCount: 0,
      },
    ]);
    renderView('vi');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Gói sản phẩm' })).toBeTruthy(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Gói sản phẩm' }));
    await waitFor(() => expect(screen.getByText('Xác nhận gói MASTER')).toBeTruthy());

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          userId: 'u-1',
          applied: { tier: 'MASTER' },
          entitlement: { tier: 'MASTER', subscriptionStatus: 'active' },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );
    mockUsersResponse([
      {
        id: 'u-1',
        email: 'a@example.com',
        emailVerified: 1,
        globalRole: 'user',
        workspaceMemberships: [],
        entitlement: 'MASTER',
        subscriptionStatus: 'active',
        renderQuota: { available: true, limit: 1000, used: 0, remaining: 1000 },
        byokConfiguredCount: 8,
      },
    ]);
    fireEvent.click(screen.getByText('Xác nhận gói MASTER'));
    await waitFor(() =>
      expect(document.body.textContent).toContain(
        'Đã cập nhật gói sản phẩm cho a@example.com thành MASTER.',
      ),
    );
    await waitFor(() => expect(screen.getByText('MASTER')).toBeTruthy());
    // Confirmation closed after successful mutation.
    await waitFor(() =>
      expect(document.body.textContent).not.toContain('Xác nhận gói MASTER'),
    );
  });

  it('shows an actionable error on tier change failure', async () => {
    mockUsersResponse([
      {
        id: 'u-1',
        email: 'a@example.com',
        emailVerified: 1,
        globalRole: 'user',
        workspaceMemberships: [],
        entitlement: 'BASIC',
        subscriptionStatus: 'active',
        renderQuota: { available: true, limit: 0, used: 0, remaining: 0 },
        byokConfiguredCount: 0,
      },
    ]);
    renderView('vi');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Gói sản phẩm' })).toBeTruthy(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Gói sản phẩm' }));
    await waitFor(() => expect(screen.getByText('Xác nhận gói MASTER')).toBeTruthy());

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ success: false, error: 'User not found' }), { status: 404 }),
    );
    fireEvent.click(screen.getByText('Xác nhận gói MASTER'));
    await waitFor(() =>
      expect(document.body.textContent).toContain('User not found'),
    );
    // Confirmation remains open so the operator can retry.
    expect(document.body.textContent).toContain('Xác nhận gói MASTER');
  });
});
