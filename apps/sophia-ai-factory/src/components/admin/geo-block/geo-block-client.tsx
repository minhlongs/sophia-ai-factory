'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { isValidIpOrCidr } from '@/seed/security/ip-cidr-matcher';
import { getCsrfHeaders } from '@/seed/security/use-csrf-token';
import {
  GEO_BLOCK_COPY,
  type GeoBlockApiState,
  type GeoBlockEntry,
  type GeoBlockLocale,
} from './geo-block-copy';
import { GeoBlockControls } from './geo-block-controls';
import { GeoBlockAddForm } from './geo-block-add-form';
import { GeoBlockAllowlistTable } from './geo-block-allowlist-table';
import { GeoBlockPassesPanel } from './geo-block-passes-panel';
import {
  AdminStepUpDialog,
  isStepUpRequiredResponse,
} from '@/components/admin/admin-step-up-dialog';

interface GeoBlockClientProps {
  locale: GeoBlockLocale;
}

type AsyncStatus = 'idle' | 'loading' | 'success' | 'error';

function GeoBlockFeedbackBanner({ status, feedback }: { status: AsyncStatus; feedback: string }) {
  const toneClass =
    status === 'error'
      ? 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
      : status === 'success'
        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
        : 'border-indigo-500/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300';
  return (
    <div
      role={status === 'error' ? 'alert' : 'status'}
      className={`rounded-xl border px-4 py-3 text-sm ${toneClass}`}
    >
      {feedback}
    </div>
  );
}

export function GeoBlockClient({ locale }: GeoBlockClientProps) {
  const copy = GEO_BLOCK_COPY[locale];
  const [state, setState] = useState<GeoBlockApiState | null>(null);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [status, setStatus] = useState<AsyncStatus>('idle');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<(() => Promise<void>) | null>(null);

  const fetchState = useCallback(async () => {
    setLoadingInitial(true);
    try {
      const res = await fetch('/api/admin/geo-block', { cache: 'no-store' });
      const data = (await res.json()) as GeoBlockApiState & {
        message?: string;
        detail?: string;
        error?: string;
      };
      if (!res.ok) {
        setStatus('error');
        setFeedback(data.message || data.detail || data.error || copy.loadError);
        return;
      }
      setState(data);
    } catch {
      setStatus('error');
      setFeedback(copy.loadError);
    } finally {
      setLoadingInitial(false);
    }
  }, [copy.loadError]);

  useEffect(() => {
    void fetchState();
  }, [fetchState]);

  const persistUpdate = async (
    nextEnabled: boolean,
    nextAllowlist: GeoBlockEntry[],
    nextBlockAffiliate: boolean,
    autoWhitelistCurrentIp = false,
  ) => {
    setStatus('loading');
    setFeedback(copy.savingLabel);
    try {
      const res = await fetch('/api/admin/geo-block', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...getCsrfHeaders() },
        body: JSON.stringify({
          enabled: nextEnabled,
          allowlist: nextAllowlist,
          blockAffiliateRedirects: nextBlockAffiliate,
          autoWhitelistCurrentIp,
        }),
      });
      const data = (await res.json()) as GeoBlockApiState & {
        message?: string;
        detail?: string;
        error?: string;
        reason?: string;
      };
      if (!res.ok) {
        setStatus('error');
        setFeedback(data.message || data.detail || data.error || copy.saveError);
        if (isStepUpRequiredResponse(res.status, data)) {
          setPendingAction(
            () => () => persistUpdate(nextEnabled, nextAllowlist, nextBlockAffiliate, autoWhitelistCurrentIp),
          );
        }
        return;
      }
      setState((prev) => ({
        ...data,
        passes: data.passes ?? prev?.passes ?? [],
      }));
      setStatus('success');
      setFeedback(copy.savedNotice);
    } catch {
      setStatus('error');
      setFeedback(copy.saveError);
    }
  };

  const handleToggleEnabled = () => {
    if (!state) return;
    const nextEnabled = !state.enabled;
    const shouldAutoWhitelist = nextEnabled && state.currentCountry === 'VN';
    void persistUpdate(nextEnabled, state.allowlist, state.blockAffiliateRedirects, shouldAutoWhitelist);
  };

  const handleToggleAffiliate = () => {
    if (!state) return;
    void persistUpdate(state.enabled, state.allowlist, !state.blockAffiliateRedirects, false);
  };

  const handleAddEntry = (cidr: string, label?: string) => {
    if (!state) return;
    const nextAllowlist: GeoBlockEntry[] = [
      ...state.allowlist.filter((e) => e.cidr !== cidr),
      { cidr, ...(label ? { label } : {}), addedAt: new Date().toISOString() },
    ];
    void persistUpdate(state.enabled, nextAllowlist, state.blockAffiliateRedirects, false);
  };

  const handleAddCurrentIp = () => {
    if (!state?.currentIp || !isValidIpOrCidr(state.currentIp)) return;
    if (state.allowlist.some((e) => e.cidr === state.currentIp)) return;
    handleAddEntry(
      state.currentIp,
      locale === 'vi' ? 'IP Quản trị hiện tại' : 'Current Admin IP',
    );
  };

  const handleRemoveEntry = (cidr: string) => {
    if (!state) return;
    const nextAllowlist = state.allowlist.filter((e) => e.cidr !== cidr);
    void persistUpdate(state.enabled, nextAllowlist, state.blockAffiliateRedirects, false);
  };

  if (loadingInitial) {
    return (
      <div className="rounded-2xl border border-[#E2E8F0] dark:border-white/10 bg-white dark:bg-[#121319] p-6 text-sm text-slate-600 dark:text-slate-400">
        {copy.loadingState}
      </div>
    );
  }

  const busy = status === 'loading';
  const currentIpInList = Boolean(
    state?.currentIp && state.allowlist.some((e) => e.cidr === state.currentIp),
  );

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-[#F8F9FC]">
          {copy.title}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">{copy.subtitle}</p>
      </header>

      {feedback && <GeoBlockFeedbackBanner status={status} feedback={feedback} />}

      {state && (
        <>
          <GeoBlockControls
            state={state}
            copy={copy}
            busy={busy}
            currentIpInList={currentIpInList}
            onAddCurrentIp={handleAddCurrentIp}
            onToggleEnabled={handleToggleEnabled}
            onToggleAffiliate={handleToggleAffiliate}
          />
          <GeoBlockAddForm
            copy={copy}
            busy={busy}
            onAdd={handleAddEntry}
            onInvalid={(msg) => {
              setStatus('error');
              setFeedback(msg);
            }}
          />
          <GeoBlockAllowlistTable
            entries={state.allowlist}
            currentIp={state.currentIp}
            enabled={state.enabled}
            busy={busy}
            copy={copy}
            onRemove={handleRemoveEntry}
          />
          <GeoBlockPassesPanel
            passes={state.passes ?? []}
            copy={copy}
            onPassesChange={(nextPasses) =>
              setState((prev) => (prev ? { ...prev, passes: nextPasses } : prev))
            }
            onRequireStepUp={(retry) => setPendingAction(() => retry)}
          />
        </>
      )}

      <AdminStepUpDialog
        open={pendingAction !== null}
        locale={locale}
        onClose={() => setPendingAction(null)}
        onVerified={async () => {
          const retry = pendingAction;
          setPendingAction(null);
          if (retry) await retry();
        }}
      />
    </div>
  );
}
