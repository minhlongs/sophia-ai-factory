/**
 * Audit Vault Explorer Header & Verification Banner
 * Layer: forest/audit (UI components & presentation)
 *
 * @module forest/audit/vault-explorer/header-banner
 */

// i18n-namespace: auditVault

import React from 'react';
import {
  Lock,
  ShieldCheck,
  AlertTriangle,
  Activity,
  RefreshCw,
} from 'lucide-react';
import type { ChainVerificationResult } from './types';

export interface HeaderBannerProps {
  t: (key: string, values?: Record<string, string | number>) => string;
  verification: ChainVerificationResult | null;
  isVerifying: boolean;
  onVerifyChain: () => void;
}

export function HeaderBanner({
  t,
  verification,
  isVerifying,
  onVerifyChain,
}: HeaderBannerProps) {
  return (
    <>
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/25">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-on-surface">
                {t('title')}
              </h2>
              <p className="text-sm text-on-surface-variant">{t('subtitle')}</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {verification ? (
            verification.valid ? (
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>
                  {t('verifiedBadge', { count: verification.totalEvents })}
                </span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 rounded-full border border-error/30 bg-error/10 px-3.5 py-1.5 text-xs font-medium text-error">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                <span>
                  {t('tamperBadge', { index: verification.tamperedIndex ?? 0 })}
                </span>
              </div>
            )
          ) : (
            <div className="inline-flex items-center gap-2 rounded-full border border-outline-variant/25 bg-surface-container-low px-3.5 py-1.5 text-xs font-medium text-on-surface-variant">
              <Activity className="h-4 w-4 text-on-surface-variant" aria-hidden="true" />
              <span>{t('pendingBadge')}</span>
            </div>
          )}

          <button
            type="button"
            onClick={onVerifyChain}
            disabled={isVerifying}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-4 py-2 text-sm font-medium text-primary transition-colors hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${isVerifying ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            {isVerifying ? t('verifying') : t('verifyChain')}
          </button>
        </div>
      </div>

      {verification && (
        <div className="grid grid-cols-1 gap-4 rounded-xl border border-outline-variant/25 bg-surface-container-low p-5 backdrop-blur-md sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <span className="text-xs text-on-surface-variant">{t('totalEvents')}</span>
            <p className="text-lg font-semibold text-on-surface">
              {verification.totalEvents}
            </p>
          </div>
          <div className="space-y-1">
            <span className="text-xs text-on-surface-variant">{t('verifiedAt')}</span>
            <p className="text-sm font-medium text-on-surface">
              {`${new Date(verification.verifiedAt).toLocaleTimeString('en-US', {
                timeZone: 'UTC',
                hour12: false,
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })} UTC`}
            </p>
          </div>
          <div className="space-y-1">
            <span className="text-xs text-on-surface-variant">{t('genesisHash')}</span>
            <p className="font-mono text-xs text-on-surface">
              {verification.genesisHash
                ? `${verification.genesisHash.slice(0, 10)}...${verification.genesisHash.slice(-8)}`
                : 'None'}
            </p>
          </div>
          <div className="space-y-1">
            <span className="text-xs text-on-surface-variant">{t('latestHash')}</span>
            <p className="font-mono text-xs text-on-surface">
              {verification.latestHash
                ? `${verification.latestHash.slice(0, 10)}...${verification.latestHash.slice(-8)}`
                : 'None'}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
