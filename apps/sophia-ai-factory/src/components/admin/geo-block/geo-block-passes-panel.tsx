'use client';

import React, { useState } from 'react';
import { getCsrfHeaders } from '@/seed/security/use-csrf-token';
import { isStepUpRequiredResponse } from '@/components/admin/admin-step-up-dialog';
import type { GeoBlockCopy, GeoBlockPass } from './geo-block-copy';

interface GeoBlockPassesPanelProps {
  passes: GeoBlockPass[];
  copy: GeoBlockCopy;
  onPassesChange: (passes: GeoBlockPass[]) => void;
  onRequireStepUp?: (retry: () => Promise<void>) => void;
}

type PanelStatus = 'idle' | 'loading' | 'success' | 'error';
type PassBadgeKind = 'active' | 'revoked' | 'expired';

function getPassBadgeKind(pass: GeoBlockPass, nowMs: number): PassBadgeKind {
  if (pass.revokedAt) return 'revoked';
  if (pass.expiresAt && Date.parse(pass.expiresAt) <= nowMs) return 'expired';
  return 'active';
}

function getBadgeClass(kind: PassBadgeKind): string {
  if (kind === 'active') return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
  if (kind === 'revoked') return 'bg-red-500/15 text-red-700 dark:text-red-300';
  return 'bg-amber-500/15 text-[#B45309] dark:text-[#F59E0B]';
}

function getBadgeText(kind: PassBadgeKind, copy: GeoBlockCopy): string {
  if (kind === 'active') return copy.passStatusActive;
  if (kind === 'revoked') return copy.passStatusRevoked;
  return copy.passStatusExpired;
}

function formatDateCell(iso: string | null, neverLabel: string): string {
  if (!iso) return neverLabel;
  return iso.slice(0, 19).replace('T', ' ');
}

interface GeoBlockPassesTableProps {
  passes: GeoBlockPass[];
  busy: boolean;
  copy: GeoBlockCopy;
  onRevoke: (passId: string) => void;
}

function GeoBlockPassesTable({
  passes,
  busy,
  copy,
  onRevoke,
}: GeoBlockPassesTableProps) {
  if (passes.length === 0) {
    return <p className="text-sm text-slate-600 dark:text-slate-400">{copy.passEmptyList}</p>;
  }
  const nowMs = Date.now();
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-[#E2E8F0] dark:border-white/10 text-xs font-medium text-slate-500 dark:text-slate-400">
            <th className="py-3 pr-4">{copy.passColLabel}</th>
            <th className="py-3 pr-4">{copy.passColStatus}</th>
            <th className="py-3 pr-4">{copy.passColExpires}</th>
            <th className="py-3 text-right">{copy.passColAction}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E2E8F0] dark:divide-white/10">
          {passes.map((pass) => {
            const kind = getPassBadgeKind(pass, nowMs);
            return (
              <tr key={pass.id} className="align-middle">
                <td className="py-3 pr-4">
                  <div className="text-slate-900 dark:text-[#F8F9FC]">{pass.label}</div>
                  <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                    {pass.id}
                  </div>
                </td>
                <td className="py-3 pr-4">
                  <span
                    className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${getBadgeClass(kind)}`}
                  >
                    {getBadgeText(kind, copy)}
                  </span>
                </td>
                <td className="py-3 pr-4 font-mono text-xs text-slate-500 dark:text-slate-400">
                  {formatDateCell(pass.expiresAt, copy.passNeverExpires)}
                </td>
                <td className="py-3 text-right">
                  {kind === 'active' ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onRevoke(pass.id)}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-red-500/30 bg-red-500/10 px-4 text-xs font-medium text-red-700 dark:text-red-300 transition hover:bg-red-500/20 disabled:opacity-50"
                    >
                      {copy.passRevokeButton}
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400">—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function GeoBlockPassesPanel({
  passes,
  copy,
  onPassesChange,
  onRequireStepUp,
}: GeoBlockPassesPanelProps) {
  const [label, setLabel] = useState('');
  const [expiryValue, setExpiryValue] = useState<string>('30');
  const [status, setStatus] = useState<PanelStatus>('idle');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const busy = status === 'loading';

  const submitCreate = async (trimmed: string, expiryDays: number | null) => {
    setStatus('loading');
    setFeedback(copy.creatingPassLabel);
    setCopied(false);

    try {
      const res = await fetch('/api/admin/geo-block/passes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
        body: JSON.stringify({ label: trimmed, expiryDays }),
      });
      const data = (await res.json()) as {
        pass?: GeoBlockPass;
        redeemUrl?: string;
        message?: string;
        detail?: string;
        error?: string;
        reason?: string;
      };
      if (!res.ok || !data.pass || !data.redeemUrl) {
        setStatus('error');
        setFeedback(data.message || data.detail || data.error || copy.passCreateError);
        if (!res.ok && onRequireStepUp && isStepUpRequiredResponse(res.status, data)) {
          onRequireStepUp(() => submitCreate(trimmed, expiryDays));
        }
        return;
      }
      setLabel('');
      setGeneratedUrl(data.redeemUrl);
      onPassesChange([data.pass, ...passes]);
      setStatus('success');
      setFeedback(copy.passCreatedNotice);
    } catch {
      setStatus('error');
      setFeedback(copy.passCreateError);
    }
  };

  const handleCreate = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = label.trim();
    if (!trimmed) return;
    const expiryDays = expiryValue === 'never' ? null : Number(expiryValue);
    void submitCreate(trimmed, expiryDays);
  };

  const handleCopy = async () => {
    if (!generatedUrl) return;
    try {
      await navigator.clipboard.writeText(generatedUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const handleRevoke = async (passId: string) => {
    setStatus('loading');
    setFeedback(copy.savingLabel);
    try {
      const res = await fetch(
        `/api/admin/geo-block/passes?id=${encodeURIComponent(passId)}`,
        {
          method: 'DELETE',
          headers: { ...getCsrfHeaders() },
        },
      );
      const data = (await res.json()) as {
        passes?: GeoBlockPass[];
        message?: string;
        detail?: string;
        error?: string;
        reason?: string;
      };
      if (!res.ok || !Array.isArray(data.passes)) {
        setStatus('error');
        setFeedback(data.message || data.detail || data.error || copy.passRevokeError);
        if (!res.ok && onRequireStepUp && isStepUpRequiredResponse(res.status, data)) {
          onRequireStepUp(() => handleRevoke(passId));
        }
        return;
      }
      onPassesChange(data.passes);
      setStatus('success');
      setFeedback(copy.passRevokedNotice);
    } catch {
      setStatus('error');
      setFeedback(copy.passRevokeError);
    }
  };

  return (
    <section className="space-y-4 rounded-2xl border border-[#E2E8F0] dark:border-white/10 bg-white dark:bg-[#121319] p-6">
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-[#F8F9FC]">
            {copy.passesTitle}
          </h2>
          <span className="rounded-full bg-slate-100 dark:bg-[#1A1B22] px-3 py-1 font-mono text-xs text-slate-700 dark:text-slate-300">
            {passes.length}
          </span>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400">{copy.passesSubtitle}</p>
      </div>

      {feedback && (
        <div
          role={status === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-xs ${
            status === 'error'
              ? 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
              : status === 'success'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-indigo-500/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
          }`}
        >
          {feedback}
        </div>
      )}

      <form onSubmit={handleCreate} className="grid gap-3 md:grid-cols-[1fr_180px_auto]">
        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder={copy.passLabelPlaceholder}
          maxLength={120}
          required
          className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8F9FC] dark:bg-[#090A10] px-3 text-xs text-slate-900 dark:text-[#F8F9FC] outline-none focus:border-[#4338CA] dark:focus:border-[#6366F1]"
        />
        <select
          aria-label={copy.passExpiryLabel}
          value={expiryValue}
          onChange={(e) => setExpiryValue(e.target.value)}
          className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-white/15 bg-[#F8F9FC] dark:bg-[#090A10] px-3 text-xs text-slate-900 dark:text-[#F8F9FC] outline-none focus:border-[#4338CA] dark:focus:border-[#6366F1]"
        >
          <option value="30">{copy.passExpiry30}</option>
          <option value="90">{copy.passExpiry90}</option>
          <option value="365">{copy.passExpiry365}</option>
          <option value="never">{copy.passExpiryNever}</option>
        </select>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#4338CA] dark:bg-[#6366F1] px-5 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
        >
          {copy.createPassButton}
        </button>
      </form>

      {generatedUrl && (
        <div className="space-y-2 rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-4">
          <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
            {copy.passGeneratedLabel}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <code className="flex-1 break-all rounded-lg bg-[#F8F9FC] dark:bg-[#090A10] px-3 py-2 font-mono text-xs text-slate-900 dark:text-[#F8F9FC]">
              {generatedUrl}
            </code>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-[#4338CA] dark:bg-[#6366F1] px-4 text-xs font-semibold text-white transition hover:opacity-90"
            >
              {copied ? copy.passCopiedLabel : copy.passCopyButton}
            </button>
          </div>
        </div>
      )}

      <GeoBlockPassesTable
        passes={passes}
        busy={busy}
        copy={copy}
        onRevoke={(id) => void handleRevoke(id)}
      />
    </section>
  );
}
