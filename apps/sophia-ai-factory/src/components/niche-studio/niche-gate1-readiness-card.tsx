/**
 * OPC Gate 1 Pre-Flight Config Presence Card ($0.00 Self-Serve Cockpit)
 *
 * Displays whether the 6 Gate 1 database prerequisites (Workspace Admin, Kill Switch,
 * Voice BYOK row, Video BYOK row, YouTube Channel row, Eligible SaaS/Crypto Offers)
 * are present at $0.00 cost, and provides self-serve CTAs so non-technical CEOs
 * can complete every missing prerequisite from the browser.
 * @module components/niche-studio/niche-gate1-readiness-card
 */

// i18n-namespace: nicheStudio
'use client';

import React, { useState } from 'react';
import { useLocale } from 'next-intl';
import { Link } from '@/navigation';
import {
  setOpcWorkspaceKillSwitchAction,
  type OpcGate1ReadinessReport,
} from '@/forest/actions/opc-readiness-actions';
import { NicheGate1ChannelInlineForm } from './niche-gate1-channel-inline-form';

function useSafeIsVi(): boolean {
  try {
    return useLocale() === 'vi';
  } catch {
    return true;
  }
}

const MULTI_CLOUD_PILLARS = [
  { id: 'fal-ai', label: 'fal.ai' },
  { id: 'wavespeed', label: 'WaveSpeedAI' },
  { id: 'replicate', label: 'Replicate' },
] as const;

function Gate1MultiCloudStrip({
  byokProviders,
  isVi,
}: {
  byokProviders: string[];
  isVi: boolean;
}) {
  return (
    <div
      data-testid="gate1-multi-cloud-strip"
      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-2.5 py-2 text-[11px]"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {MULTI_CLOUD_PILLARS.map((pillar) => {
          const active = byokProviders.includes(pillar.id);
          return (
            <span
              key={pillar.id}
              data-testid={`gate1-pillar-${pillar.id}`}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                active
                  ? 'border-primary/30 bg-primary/10 text-primary-text'
                  : 'border-border bg-card text-muted-foreground'
              }`}
            >
              <span aria-hidden="true">{active ? '✓' : '○'}</span>
              {pillar.label}
            </span>
          );
        })}
        <span className="inline-flex items-center rounded-md border border-primary/25 bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-primary-text">
          {isVi ? 'FAL-RTK Cost Guard: Đang bật' : 'FAL-RTK Cost Guard: Active'}
        </span>
      </div>
      <Link
        href="/dashboard/settings?tab=apiKeys"
        className="inline-flex min-h-[44px] items-center text-[11px] font-semibold text-primary-text hover:underline"
      >
        {isVi
          ? 'Quản lý khóa 1-Key & Dự phòng 3 Đám mây'
          : 'Manage 1-Key & 3-Cloud Failover'}
      </Link>
    </div>
  );
}

interface NicheGate1ReadinessCardProps {
  report: OpcGate1ReadinessReport | null;
  isLoading: boolean;
  onRefresh: () => void;
  onReportUpdated?: (report: OpcGate1ReadinessReport) => void;
  t: (key: string) => string;
}

function Gate1FalBuyingDrawer({
  open,
  onToggle,
}: {
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <div
      data-testid="gate1-fal-buying-drawer"
      className="rounded-lg border border-primary/25 bg-primary/10 text-xs"
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full min-h-[44px] items-center justify-between gap-2 px-3 py-2 text-left font-semibold text-primary-text hover:bg-primary/5 rounded-lg transition-colors"
      >
        <span>
          Hướng dẫn 60 giây: Mua &amp; Nạp $10 Ví Đơn fal.ai (1 Key Chạy Trọn 8 Node, $0 Phí Tháng) / 60s 1-Key FAL_KEY Buying Guide
        </span>
        <span aria-hidden="true" className="font-mono text-[10px] shrink-0">
          {open ? '▲' : '▼'}
        </span>
      </button>

      {open && (
        <div className="border-t border-primary/20 px-3 pb-3 pt-2.5 space-y-2 text-muted-foreground">
          <ol className="space-y-1.5 list-decimal list-inside leading-relaxed">
            <li>
              <a
                href="https://fal.ai/dashboard/billing"
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-primary-text hover:underline"
              >
                fal.ai/dashboard/billing
              </a>{' '}
              → Nạp <span className="font-semibold text-foreground">$10 Pay-As-You-Go</span>,{' '}
              <span className="font-semibold text-foreground">tắt Auto-Topup</span> ($0 phí tháng).
            </li>
            <li>
              <a
                href="https://fal.ai/dashboard/keys"
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-primary-text hover:underline"
              >
                fal.ai/dashboard/keys
              </a>{' '}
              → <span className="font-semibold text-foreground">Add Key (Scope: API)</span> → Copy chuỗi{' '}
              <span className="font-mono text-foreground">key_id:key_secret</span>.
            </li>
            <li>
              Dán vào{' '}
              <Link href="/setup-wizard" className="font-semibold text-primary-text hover:underline">
                Setup Wizard
              </Link>{' '}
              → Đúc ngay <span className="font-semibold text-foreground">~28–30 video KOL Trung Quốc (Kling Avatar v2 / OmniHuman v2)</span>!
            </li>
          </ol>
        </div>
      )}
    </div>
  );
}

export function NicheGate1ReadinessCard({
  report,
  isLoading,
  onRefresh,
  onReportUpdated,
  t,
}: NicheGate1ReadinessCardProps) {
  const isVi = useSafeIsVi();
  const [showByokChannelForm, setShowByokChannelForm] = useState(false);
  const [showFalGuide, setShowFalGuide] = useState(false);
  const [isTogglingKillSwitch, setIsTogglingKillSwitch] = useState(false);

  const ready = Boolean(
    report?.renderReady ?? report?.configPresentForGate1 ?? report?.gate1ReadyForLiveProof,
  );
  const needsByokKey = Boolean(report && (!report.voiceByokReady || !report.videoByokReady));
  const saasCount = report?.eligibleSaasOfferIds.length ?? 0;
  const cryptoCount = report?.eligibleCryptoOfferIds.length ?? 0;
  const offersReady = saasCount > 0 || cryptoCount > 0;
  const channelShortId = report?.youtubeChannelId ? report.youtubeChannelId.slice(0, 12) : null;

  const handleUnlockKillSwitch = async () => {
    setIsTogglingKillSwitch(true);
    try {
      const res = await setOpcWorkspaceKillSwitchAction({ active: false });
      if (res.success && res.data && onReportUpdated) {
        onReportUpdated(res.data);
      } else {
        onRefresh();
      }
    } finally {
      setIsTogglingKillSwitch(false);
    }
  };

  const items = [
    { key: 'admin', label: t('readinessAdmin'), ok: Boolean(report?.adminAuthorized) },
    { key: 'killSwitch', label: t('readinessKillSwitch'), ok: Boolean(report?.killSwitchReady) },
    { key: 'voice', label: t('readinessVoiceByok'), ok: Boolean(report?.voiceByokReady) },
    { key: 'video', label: t('readinessVideoByok'), ok: Boolean(report?.videoByokReady) },
    {
      key: 'youtube',
      label: channelShortId ? `${t('readinessYoutube')} (${channelShortId})` : t('readinessYoutube'),
      ok: Boolean(report?.youtubeChannelReady),
    },
    {
      key: 'offers',
      label: `${t('readinessOffers')} (SaaS:${saasCount} • Crypto:${cryptoCount})`,
      ok: offersReady,
    },
  ];

  return (
    <div className="p-4 rounded-xl bg-card border border-border space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
            🛡️ {t('readinessTitle')}
          </h3>
          <p className="text-[11px] text-muted-foreground mt-0.5">{t('readinessSubtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
              ready
                ? 'bg-primary/10 text-primary-text border-primary/30'
                : 'bg-muted text-foreground border-border'
            }`}
          >
            {ready ? t('readinessBadgeReady') : t('readinessBadgeDraftOnly')}
          </span>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="text-[11px] px-2.5 py-1 rounded bg-muted hover:bg-muted/80 text-foreground border border-border disabled:opacity-50"
          >
            {isLoading ? '...' : t('readinessRefresh')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {items.map((item) => (
          <div
            key={item.key}
            className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg bg-muted/60 border border-border text-[11px]"
          >
            <span className="text-foreground truncate">{item.label}</span>
            <div className="flex items-center gap-1.5 shrink-0">
              {!item.ok && (item.key === 'voice' || item.key === 'video') && (
                <Link
                  href="/dashboard/settings?tab=apiKeys"
                  className="text-[10px] text-primary-text hover:underline font-medium"
                >
                  {t('readinessSetupByokCta')}
                </Link>
              )}
              {!item.ok && item.key === 'killSwitch' && (
                <button
                  type="button"
                  disabled={isTogglingKillSwitch}
                  onClick={handleUnlockKillSwitch}
                  className="text-[10px] text-primary-text hover:underline font-medium disabled:opacity-50"
                >
                  {t('readinessUnlockKillSwitchCta')}
                </button>
              )}
              {!item.ok && item.key === 'youtube' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      window.location.assign('/api/oauth/youtube/connect');
                    }}
                    className="text-[10px] text-primary-text hover:underline font-medium"
                  >
                    OAuth
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowByokChannelForm((prev) => !prev)}
                    className="text-[10px] text-primary-text hover:underline font-medium"
                  >
                    BYOK
                  </button>
                </>
              )}
              <span className={item.ok ? 'text-primary-text font-semibold' : 'text-muted-foreground font-semibold'}>
                {item.ok ? '✓' : '•'}
              </span>
            </div>
          </div>
        ))}
      </div>

      <Gate1MultiCloudStrip byokProviders={report?.byokProviders ?? []} isVi={isVi} />

      {needsByokKey && (
        <Gate1FalBuyingDrawer
          open={showFalGuide}
          onToggle={() => setShowFalGuide((prev) => !prev)}
        />
      )}

      {showByokChannelForm && (
        <NicheGate1ChannelInlineForm
          onSuccess={() => {
            setShowByokChannelForm(false);
            onRefresh();
          }}
          onCancel={() => setShowByokChannelForm(false)}
          t={t}
        />
      )}

      <p className="text-[11px] text-muted-foreground border-t border-border pt-2">
        💰 {t('readinessBudgetNotice')}
      </p>
    </div>
  );
}
