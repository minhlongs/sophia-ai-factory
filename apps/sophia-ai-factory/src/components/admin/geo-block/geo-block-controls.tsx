'use client';

import React from 'react';
import type { GeoBlockApiState, GeoBlockCopy } from './geo-block-copy';

interface GeoBlockControlsProps {
  state: GeoBlockApiState;
  copy: GeoBlockCopy;
  busy: boolean;
  currentIpInList: boolean;
  onAddCurrentIp: () => void;
  onToggleEnabled: () => void;
  onToggleAffiliate: () => void;
}

export function GeoBlockControls({
  state,
  copy,
  busy,
  currentIpInList,
  onAddCurrentIp,
  onToggleEnabled,
  onToggleAffiliate,
}: GeoBlockControlsProps) {
  return (
    <>
      <section className="rounded-2xl border border-[#E2E8F0] dark:border-white/10 bg-white dark:bg-[#121319] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F8F9FC]">
              {copy.statusBannerTitle}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
              <span>
                {copy.detectedIpLabel}:{' '}
                <code className="font-mono text-slate-900 dark:text-[#F8F9FC]">
                  {state.currentIp || copy.unknownValue}
                </code>
              </span>
              <span>
                {copy.detectedCountryLabel}:{' '}
                <code className="font-mono text-slate-900 dark:text-[#F8F9FC]">
                  {state.currentCountry || copy.unknownValue}
                </code>
              </span>
              <span>
                {copy.seedCountLabel}:{' '}
                <code className="font-mono text-slate-900 dark:text-[#F8F9FC]">
                  {state.seedCount}
                </code>
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                state.currentIpAllowed
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500/15 text-[#B45309] dark:text-[#F59E0B]'
              }`}
            >
              {state.currentIpAllowed ? copy.whitelistedBadge : copy.notWhitelistedBadge}
            </span>
            {state.currentIp && (
              <button
                type="button"
                disabled={busy || currentIpInList}
                onClick={onAddCurrentIp}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#4338CA] dark:bg-[#6366F1] px-4 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
              >
                {currentIpInList ? copy.addCurrentIpAlreadyAdded : copy.addCurrentIpButton}
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#E2E8F0] dark:border-white/10 bg-white dark:bg-[#121319] p-6">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F8F9FC]">
              {copy.toggleTitle}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {copy.toggleDescription}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={state.enabled}
            disabled={busy}
            onClick={onToggleEnabled}
            className={`inline-flex min-h-[44px] min-w-[96px] shrink-0 items-center justify-center rounded-xl px-4 text-xs font-semibold transition disabled:opacity-50 ${
              state.enabled
                ? 'bg-[#4338CA] dark:bg-[#6366F1] text-white'
                : 'border border-[#E2E8F0] dark:border-white/15 bg-slate-100 dark:bg-[#1A1B22] text-slate-700 dark:text-slate-300'
            }`}
          >
            {state.enabled ? copy.toggleOn : copy.toggleOff}
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#E2E8F0] dark:border-white/10 bg-white dark:bg-[#121319] p-6">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F8F9FC]">
              {copy.affiliateToggleTitle}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {copy.affiliateToggleDescription}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={state.blockAffiliateRedirects}
            disabled={busy}
            onClick={onToggleAffiliate}
            className={`inline-flex min-h-[44px] min-w-[96px] shrink-0 items-center justify-center rounded-xl px-4 text-xs font-semibold transition disabled:opacity-50 ${
              state.blockAffiliateRedirects
                ? 'bg-[#B45309] dark:bg-[#F59E0B] text-white dark:text-[#090A10]'
                : 'border border-[#E2E8F0] dark:border-white/15 bg-slate-100 dark:bg-[#1A1B22] text-slate-700 dark:text-slate-300'
            }`}
          >
            {state.blockAffiliateRedirects ? copy.toggleOn : copy.toggleOff}
          </button>
        </div>
      </section>
    </>
  );
}
