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
  if (kind === 'revoked') return 'bg-destructive/15 text-destructive';
  return 'bg-accent/15 text-accent';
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
          <tr className="border-b border-border text-xs font-medium text-muted-foreground">
            <th className="py-3 pr-4">{copy.passColLabel}</th>
            <th className="py-3 pr-4">{copy.passColStatus}</th>
            <th className="py-3 pr-4">{copy.passColExpires}</th>
            <th className="py-3 text-right">{copy.passColAction}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {passes.map((pass) => {
            const kind = getPassBadgeKind(pass, nowMs);
            return (
              <tr key={pass.id} className="align-middle">
                <td className="py-3 pr-4">
                  <div className="text-foreground">{pass.label}</div>
                  <div className="font-mono text-xs text-muted-foreground">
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
                <td className="py-3 pr-4 font-mono text-xs text-muted-foreground">
                  {formatDateCell(pass.expiresAt, copy.passNeverExpires)}
                </td>
                <td className="py-3 text-right">
                  {kind === 'active' ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onRevoke(pass.id)}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 px-4 text-xs font-medium text-destructive transition hover:bg-destructive/20 disabled:opacity-50"
                    >
                      {copy.passRevokeButton}
                    </button>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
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
    <section className="space-y-4 rounded-2xl border border-border bg-card p-6">
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-foreground">
            {copy.passesTitle}
          </h2>
          <span className="rounded-full bg-muted px-3 py-1 font-mono text-xs text-muted-foreground">
            {passes.length}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">{copy.passesSubtitle}</p>
      </div>

      {feedback && (
        <div
          role={status === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-xs ${
            status === 'error'
              ? 'border-destructive/40 bg-destructive/10 text-destructive'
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
          className="min-h-[44px] rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
        />
        <select
          aria-label={copy.passExpiryLabel}
          value={expiryValue}
          onChange={(e) => setExpiryValue(e.target.value)}
          className="min-h-[44px] rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
        >
          <option value="30">{copy.passExpiry30}</option>
          <option value="90">{copy.passExpiry90}</option>
          <option value="365">{copy.passExpiry365}</option>
          <option value="never">{copy.passExpiryNever}</option>
        </select>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-5 text-xs font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
        >
          {copy.createPassButton}
        </button>
      </form>

      {generatedUrl && (
        <div className="space-y-2 rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-4">
          <div className="text-xs font-medium text-muted-foreground">
            {copy.passGeneratedLabel}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <code className="flex-1 break-all rounded-lg bg-background px-3 py-2 font-mono text-xs text-foreground">
              {generatedUrl}
            </code>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground transition hover:opacity-90"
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
