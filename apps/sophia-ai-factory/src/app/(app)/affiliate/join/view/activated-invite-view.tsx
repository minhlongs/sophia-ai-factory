'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/navigation';
import { CheckCircle2, Copy, Check, ArrowRight } from 'lucide-react';
import { Button } from '@/components/stitch';
import type { ActivatedInviteProps } from './types';

export function ActivatedInviteView({
  acceptResult,
  copiedLink,
  onCopyLink,
}: ActivatedInviteProps) {
  const t = useTranslations('stitch.affiliates.join');

  return (
    <div className="max-w-xl mx-auto my-12 p-6 sm:p-8 rounded-2xl bg-surface-container border border-emerald-500/30 text-center shadow-2xl space-y-6 animate-in fade-in zoom-in-95 duration-300">
      <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/20">
        <CheckCircle2 className="w-8 h-8" />
      </div>
      <div className="space-y-2">
        <h2 className="text-2xl font-bold tracking-tight text-on-surface">
          {t('activatedTitle')}
        </h2>
        <p className="text-sm text-on-surface-variant">
          {t('activatedDescription')}
        </p>
      </div>

      <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/25 text-left space-y-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant block">
            {t('partnerCode')}
          </span>
          <span className="text-lg font-mono font-bold text-primary dark:text-secondary">
            {acceptResult.partnerCode}
          </span>
        </div>

        <div className="space-y-1.5">
          <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant block">
            {t('referralLink')}
          </span>
          <div className="flex items-center gap-2 p-2 rounded-lg bg-surface-container border border-outline-variant/25">
            <input
              type="text"
              readOnly
              value={acceptResult.referralLink}
              className="flex-1 bg-transparent text-xs text-on-surface font-mono select-all outline-none"
            />
            <Button
              type="button"
              size="sm"
              variant={copiedLink ? 'primary' : 'outline'}
              className="min-h-[44px] h-auto shrink-0"
              onClick={onCopyLink}
              iconLeft={copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            >
              {copiedLink ? t('copied') : t('copyLink')}
            </Button>
          </div>
        </div>
      </div>

      <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
        <Link href="/dashboard/monetization" className="w-full">
          <Button variant="primary" fullWidth className="min-h-[44px] h-auto" iconRight={<ArrowRight className="w-4 h-4" />}>
            {t('goToDashboard')}
          </Button>
        </Link>
      </div>
    </div>
  );
}
