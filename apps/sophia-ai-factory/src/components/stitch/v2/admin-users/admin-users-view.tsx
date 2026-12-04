'use client';

/**
 * Admin Users View — paginated/searchable operator user management with
 * guarded product-entitlement assignment.
 *
 * Connects to GET /api/admin/users and PATCH /api/admin/users/[id].
 * All mutations are confirmation-gated, CSRF-signed, and followed by an
 * authoritative GET refresh (no optimistic success).
 *
 * @module components/stitch/v2/admin-users/admin-users-view
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getCsrfHeaders } from '@/seed/security/use-csrf-token';
import type { AdminUser, AdminPatchUserBody } from '@/land/admin/users/types';

// i18n-namespace: admin.users

interface ConfirmState {
  userId: string;
  email: string;
  currentTier: string;
  proposedTier: string;
}

type T = (key: string, values?: Record<string, string | number>) => string;

function resolveT(source: T): T {
  if (typeof source === 'function') return source;
  const flat = source as Record<string, unknown>;
  return (key, values) => {
    let text: string = key;
    // Support both flat keys ("table.user") and nested AdminUsersTranslations.
    const direct = flat[key];
    if (typeof direct === 'string') {
      text = direct;
    } else {
      const parts = key.split('.');
      let value: unknown = flat;
      for (const part of parts) {
        value = (value as Record<string, unknown> | undefined)?.[part];
      }
      if (typeof value === 'string') {
        text = value;
      }
    }
    if (values) {
      for (const [k, v] of Object.entries(values)) {
        text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v ?? ''));
      }
    }
    return text;
  };
}

const DEFAULT_PAGE_SIZE = 25;

function UserRow({
  user,
  saving,
  onAssign,
  t,
}: {
  user: AdminUser;
  saving: boolean;
  onAssign: (u: AdminUser) => void;
  t: T;
}) {
  return (
    <tr key={user.id} className="hover:bg-surface-container-high/40 transition-colors">
      <td className="py-4 px-4">
        <div className="font-medium">{user.email}</div>
        <div className="text-xs text-on-surface-variant mt-0.5">
          {user.emailVerified ? 'Đã xác minh email' : 'Chưa xác minh email'}
        </div>
      </td>
      <td className="py-4 px-4 text-right font-mono text-[11px] text-on-surface-variant">
        {user.id}
      </td>
      <td className="py-4 px-4">
        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-medium ${
          user.globalRole === 'admin'
            ? 'bg-primary/10 text-primary border border-primary/20'
            : 'bg-surface-container-high text-on-surface-variant border border-surface-container-high/30'
        }`}>
          {user.globalRole === 'admin' ? t('table.globalRole') : 'Người dùng'}
        </span>
      </td>
      <td className="py-4 px-4">
        {user.workspaceMemberships.length > 0 ? (
          <ul className="list-disc list-inside text-sm text-on-surface-variant space-y-1">
            {user.workspaceMemberships.map((m) => (
              <li key={m.workspaceId}>
                {m.workspaceName || m.workspaceId} <span className="font-mono text-[10px] text-on-surface-variant">({m.role || '—'})</span>
              </li>
            ))}
          </ul>
        ) : (
          <span className="text-xs text-on-surface-variant">—</span>
        )}
      </td>
      <td className="py-4 px-4 font-medium">{user.entitlement}</td>
      <td className="py-4 px-4">
        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-medium ${
          user.subscriptionStatus === 'active'
            ? 'bg-primary/10 text-primary border border-primary/20'
            : 'bg-surface-container-high text-on-surface-variant border border-surface-container-high/30'
        }`}>
          {user.subscriptionStatus || '—'}
        </span>
      </td>
      <td className="py-4 px-4 text-right">
        {user.renderQuota.available === false ? (
          <span className="text-xs text-on-surface-variant">—</span>
        ) : (
          <div className="flex items-baseline gap-1">
            <span className="font-mono text-sm font-semibold">
              {user.renderQuota.remaining ?? '—'} / {user.renderQuota.limit ?? '—'}
            </span>
            <span className="text-[10px] text-on-surface-variant ml-0.5">
              {user.renderQuota.available ? 'còn lại' : 'không khả dụng'}
            </span>
          </div>
        )}
      </td>
      <td className="py-4 px-4 text-right font-mono text-sm">{user.byokConfiguredCount}</td>
      <td className="py-4 px-4">
        {user.globalRole === 'admin' ? (
          <span className="text-xs text-on-surface-variant">Đã là quản trị hệ thống</span>
        ) : (
          <button
            onClick={() => onAssign(user)}
            disabled={saving}
            className="min-h-[44px] px-4 py-2 rounded-lg border border-border bg-transparent text-on-surface font-medium hover:bg-surface-container-high disabled:opacity-50 disabled:pointer-events-none transition-colors"
          >
            {t('table.action')}
          </button>
        )}
      </td>
    </tr>
  );
}

function UserList({
  users,
  loading,
  total,
  page,
  totalPages,
  onAssign,
  saving,
  t,
}: {
  users: AdminUser[];
  loading: boolean;
  total: number;
  page: number;
  totalPages: number;
  onAssign: (u: AdminUser) => void;
  saving: boolean;
  t: T;
}) {
  return (
    <div className="rounded-2xl bg-surface-container border border-border shadow-sm p-6">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border/30 font-mono text-[11px] uppercase tracking-wider text-on-surface-variant">
              <th scope="col" className="py-4 px-4 font-semibold">{t('table.user')}</th>
              <th scope="col" className="py-4 px-4 font-semibold text-right">
                {t('table.id')}
              </th>
              <th scope="col" className="py-4 px-4 font-semibold">
                {t('table.globalRole')}
              </th>
              <th scope="col" className="py-4 px-4 font-semibold">
                {t('table.workspace')}
              </th>
              <th scope="col" className="py-4 px-4 font-semibold">{t('table.tier')}</th>
              <th scope="col" className="py-4 px-4 font-semibold">
                {t('table.subscriptionStatus')}
              </th>
              <th scope="col" className="py-4 px-4 font-semibold text-right">
                {t('table.renderQuota')}
              </th>
              <th scope="col" className="py-4 px-4 font-semibold text-right">
                {t('table.byok')}
              </th>
              <th scope="col" className="py-4 px-4 font-semibold">{t('table.action')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/20 font-body text-sm">
            {users.length === 0 && (
              <tr>
                <td colSpan={9} className="py-10 text-center text-on-surface-variant">
                  {loading ? t('refresh') : t('empty')}
                </td>
              </tr>
            )}
            {users.map((user) => (
              <UserRow key={user.id} user={user} saving={saving} onAssign={onAssign} t={t} />
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6 flex items-center justify-between">
        <p className="text-xs text-on-surface-variant">
          Hiển thị {users.length} trên {total} người dùng
        </p>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {}}
            disabled={page <= 1 || loading}
            className="min-h-[44px] px-4 py-2 rounded-lg border border-border bg-transparent text-on-surface hover:bg-surface-container-high disabled:opacity-50 disabled:pointer-events-none"
          >
            Trước
          </button>
          <span className="text-xs text-on-surface-variant">
            Trang {page} / {totalPages}
          </span>
          <button
            onClick={() => {}}
            disabled={page >= totalPages || loading}
            className="min-h-[44px] px-4 py-2 rounded-lg border border-border bg-transparent text-on-surface hover:bg-surface-container-high disabled:opacity-50 disabled:pointer-events-none"
          >
            Tiếp
          </button>
        </div>
      </div>
    </div>
  );
}

function ConfirmDialog({
  confirm,
  saving,
  onCancel,
  onConfirm,
  t,
}: {
  confirm: ConfirmState | null;
  saving: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  t: T;
}) {
  if (!confirm) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={onCancel}>
      <div className="rounded-2xl bg-surface-container border border-border shadow-xl w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-bold tracking-tight mb-1">{t('confirm.title')}</h2>
        <p className="text-sm text-on-surface-variant mb-4">
          {t('confirm.email')}:
        </p>
        <div className="rounded-lg border border-border bg-surface-container-low p-3 mb-4">
          <div className="flex items-baseline gap-1 mb-1">
            <span className="font-mono text-xs text-on-surface-variant">{t('confirm.email')}:</span>
            <span className="font-medium">{confirm.email}</span>
          </div>
          <div className="flex items-baseline gap-1 mb-1">
            <span className="font-mono text-xs text-on-surface-variant">{t('confirm.id')}:</span>
            <span className="font-mono text-xs">{confirm.userId}</span>
          </div>
          <div className="flex items-baseline gap-1">
            <span className="font-mono text-xs text-on-surface-variant">{t('confirm.currentTier')}:</span>
            <span className="font-medium">{confirm.currentTier}</span>
          </div>
        </div>
        <div className="rounded-lg border border-border bg-error-container/50 p-3 mb-6 text-sm">
          <div className="flex items-baseline gap-1">
            <span className="font-mono text-xs text-on-surface-variant">{t('confirm.proposedTier')}:</span>
            <span className="font-medium">{confirm.proposedTier}</span>
          </div>
          <p className="text-xs text-on-surface-variant mt-1">{t('confirm.note')}</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={onCancel}
            className="min-h-[44px] px-5 py-2 rounded-lg border border-border bg-transparent text-on-surface hover:bg-surface-container-high disabled:opacity-50 disabled:pointer-events-none transition-colors"
          >
            {t('confirm.cancel')}
          </button>
          <button
            onClick={onConfirm}
            disabled={saving}
            className="min-h-[44px] px-5 py-2 rounded-lg bg-primary text-on-primary font-medium hover:bg-primary/90 disabled:opacity-50 disabled:pointer-events-none transition-colors"
          >
            {saving ? 'Đang xử lý…' : t('confirm.confirm', { tier: confirm.proposedTier })}
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdminUsersViewClient({ translations }: { translations?: T }) {
  const t: T = useMemo(
    () => resolveT(translations ?? ((key: string) => key)),
    [translations],
  );

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(DEFAULT_PAGE_SIZE);
  const [search, setSearch] = useState('');
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState<{ kind: 'error' | 'success'; message: string } | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const clearAlert = useCallback(() => setTimeout(() => setAlert(null), 4000), []);

  useEffect(() => {
    if (alert) clearAlert();
  }, [alert, clearAlert]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setAlert(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
      });
      if (search) params.set('search', search);
      const res = await fetch(`/api/admin/users?${params.toString()}`, {
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!res.ok) {
        throw new Error(res.status === 401 || res.status === 403 ? t('alert.error') : 'Không tải được danh sách người dùng');
      }
      const json = (await res.json()) as {
        success: boolean;
        data?: { users: AdminUser[]; pagination?: { total?: number } };
        error?: string;
      };
      if (!json.success) throw new Error(json.error || 'Không tải được danh sách người dùng');
      setUsers(json.data?.users ?? []);
      setTotal(json.data?.pagination?.total ?? 0);
      setTotalPages(Math.max(1, Math.ceil((json.data?.pagination?.total ?? 0) / pageSize)));
    } catch (err) {
      setAlert({ kind: 'error', message: err instanceof Error ? err.message : 'Lỗi không xác định' });
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, t]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const onAssign = useCallback((user: AdminUser) => {
    setConfirm({
      userId: user.id,
      email: user.email,
      currentTier: user.entitlement,
      proposedTier: user.entitlement === 'MASTER' ? 'BASIC' : 'MASTER',
    });
    setAlert(null);
  }, []);

  const cancelConfirm = useCallback(() => {
    setConfirm(null);
    setAlert(null);
  }, []);

  const executeTierChange = useCallback(async () => {
    if (!confirm) return;
    setSaving(true);
    setAlert(null);
    try {
      const body: AdminPatchUserBody = { tier: confirm.proposedTier as 'BASIC' | 'PREMIUM' | 'ENTERPRISE' | 'MASTER' };
      const res = await fetch(`/api/admin/users/${confirm.userId}`, {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          ...getCsrfHeaders(),
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(errJson.error || `Thất bại (${res.status})`);
      }
      const json = (await res.json()) as {
        success: boolean;
        error?: string;
      };
      if (!json.success) throw new Error(json.error || 'Thất bại khi cập nhật gói sản phẩm');
      await loadUsers();
      setAlert({
        kind: 'success',
        message: t('alert.success', { email: confirm.email, tier: confirm.proposedTier }),
      });
      setConfirm(null);
    } catch (err) {
      setAlert({ kind: 'error', message: err instanceof Error ? err.message : t('alert.error') });
    } finally {
      setSaving(false);
    }
  }, [confirm, loadUsers, t]);

  return (
    <main className="min-h-screen bg-surface text-on-surface antialiased">
      <header className="border-b border-border bg-surface/80 backdrop-blur sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
            <p className="text-xs text-on-surface-variant mt-1">{t('subtitle')}</p>
          </div>
          <div className="flex items-center gap-3 w-full md:w-auto">
            <input
              ref={searchInputRef}
              type="search"
              placeholder={t('searchPlaceholder')}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="min-h-[44px] px-4 py-2 rounded-lg border border-border bg-surface-container-low text-on-surface focus:outline-none focus:ring-2 focus:ring-primary w-full md:w-72"
            />
            <button
              onClick={loadUsers}
              disabled={loading}
              className="min-h-[44px] px-5 py-2 rounded-lg bg-primary text-on-primary font-medium hover:bg-primary/90 disabled:opacity-50 disabled:pointer-events-none transition-colors"
            >
              {loading ? 'Đang tải…' : t('refresh')}
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-8">
        {alert && (
          <div
            role="alert"
            className={`rounded-lg p-4 border text-sm ${
              alert.kind === 'error'
                ? 'bg-error-container text-on-error-container border-error/30'
                : 'bg-primary-container text-on-primary-container border-primary/30'
            }`}
          >
            {alert.message}
          </div>
        )}

        <UserList
          users={users}
          loading={loading}
          total={total}
          page={page}
          totalPages={totalPages}
          onAssign={onAssign}
          saving={saving}
          t={t}
        />

        {confirm && (
          <ConfirmDialog
            confirm={confirm}
            saving={saving}
            onCancel={cancelConfirm}
            onConfirm={executeTierChange}
            t={t}
          />
        )}
      </div>
    </main>
  );
}
