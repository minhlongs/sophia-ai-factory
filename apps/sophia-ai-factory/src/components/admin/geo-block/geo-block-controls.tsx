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
      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              {copy.statusBannerTitle}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
              <span>
                {copy.detectedIpLabel}:{' '}
                <code className="font-mono text-foreground">
                  {state.currentIp || copy.unknownValue}
                </code>
              </span>
              <span>
                {copy.detectedCountryLabel}:{' '}
                <code className="font-mono text-foreground">
                  {state.currentCountry || copy.unknownValue}
                </code>
              </span>
              <span>
                {copy.seedCountLabel}:{' '}
                <code className="font-mono text-foreground">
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
                  : 'bg-accent/15 text-accent'
              }`}
            >
              {state.currentIpAllowed ? copy.whitelistedBadge : copy.notWhitelistedBadge}
            </span>
            {state.currentIp && (
              <button
                type="button"
                disabled={busy || currentIpInList}
                onClick={onAddCurrentIp}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
              >
                {currentIpInList ? copy.addCurrentIpAlreadyAdded : copy.addCurrentIpButton}
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-card p-6">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-foreground">
              {copy.toggleTitle}
            </h2>
            <p className="text-xs text-muted-foreground">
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
                ? 'bg-primary text-primary-foreground'
                : 'border border-border bg-muted text-muted-foreground'
            }`}
          >
            {state.enabled ? copy.toggleOn : copy.toggleOff}
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-card p-6">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-foreground">
              {copy.affiliateToggleTitle}
            </h2>
            <p className="text-xs text-muted-foreground">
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
                ? 'bg-accent text-accent-foreground'
                : 'border border-border bg-muted text-muted-foreground'
            }`}
          >
            {state.blockAffiliateRedirects ? copy.toggleOn : copy.toggleOff}
          </button>
        </div>
      </section>
    </>
  );
}
