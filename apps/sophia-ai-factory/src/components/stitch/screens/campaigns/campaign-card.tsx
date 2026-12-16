'use client';
// i18n-namespace: stitch.campaigns

import React from 'react';
import { MoreVertical } from 'lucide-react';
import { Link } from '@/navigation';
import { Badge } from '@/components/stitch';
import { cn } from '@/seed/utils/cn';
import { STATUS_CONFIG, CHANNEL_ICONS } from './campaigns-page-types';
import type { Campaign } from './campaigns-page-types';
import { CampaignCardDetails } from './campaign-card-details';
import {
  WarRoomVerdictBadge,
  type WarRoomLocale,
} from '@/components/strategy/war-room-verdict-badge';
import { buildCampaignWarRoomSummary } from '@/tree/strategy/campaign-war-room-summary';

export function CampaignCard({
  campaign,
  t,
  locale = 'vi',
}: {
  campaign: Campaign;
  t: (key: string) => string;
  locale?: WarRoomLocale;
}) {
  const statusCfg = STATUS_CONFIG[campaign.status];
  const warRoomSummary = buildCampaignWarRoomSummary({
    campaignId: campaign.id,
    title: campaign.title,
    channel: campaign.channel,
    channels: campaign.channels,
    clicksText: campaign.metrics.clicks,
    revenueText: campaign.metrics.revenue,
    cvrText: campaign.metrics.cvr,
    clicks72h: campaign.metrics.clicksCount,
    conversions: campaign.metrics.conversions,
  });
  const badgeClass =
    statusCfg.color === 'success'
      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
      : statusCfg.color === 'warning'
        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
        : 'bg-muted text-muted-foreground';

  return (
    <div
      className={cn(
        'group flex flex-col gap-4 rounded-2xl border border-border dark:border-white/[0.08] bg-card dark:bg-[#11131F] p-4 transition-all hover:border-primary/40 shadow-sm',
      )}
      role="article"
      aria-label={campaign.title}
    >
      {/* Header */}
      <div className="flex justify-between items-start">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-foreground dark:text-white group-hover:text-primary transition-colors truncate">
            {campaign.title}
          </h3>
          <div className="flex items-center gap-2 mt-1">
            <Badge variant="soft" color={statusCfg.color} size="sm" className={badgeClass}>
              {t(statusCfg.labelKey)}
            </Badge>
            <span className="text-[10px] text-muted-foreground font-medium truncate">
              {campaign.channel}
            </span>
          </div>
        </div>
        <Link
          href={`/dashboard/publish/queue?campaignId=${encodeURIComponent(campaign.id)}`}
          className="p-1 text-muted-foreground hover:text-foreground dark:hover:text-white transition-colors flex-shrink-0"
          aria-label={t('aria.moreOptions') + ' ' + campaign.title}
        >
          <MoreVertical className="w-5 h-5" />
        </Link>
      </div>

      {/* Thumbnail placeholder */}
      <div
        className={cn(
          'relative rounded-lg overflow-hidden h-32 w-full border border-border/50 dark:border-white/[0.06]',
          !campaign.thumbnail && 'bg-muted dark:bg-[#090A10]',
        )}
      >
        {campaign.thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element -- dynamic thumbnail URL
          <img
            src={campaign.thumbnail}
            alt=""
            className="w-full h-full object-cover brightness-75 group-hover:scale-105 transition-transform duration-500"
            loading="lazy"
          />
        ) : (
          <div className="flex items-center justify-center h-full">
            <div className="flex flex-col items-center opacity-40">
              <span className="text-2xl">🎬</span>
              <span className="text-xs text-muted-foreground">{t('placeholder.thumbnail')}</span>
            </div>
          </div>
        )}
        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />
        {/* Channel icons */}
        {campaign.channels.length > 0 && (
          <div className="absolute bottom-2 left-2 flex gap-1" aria-label={t('aria.channelIcons')}>
            {campaign.channels.map((ch) => {
              const Icon = CHANNEL_ICONS[ch];
              return <Icon key={ch} className="text-white text-base" aria-label={ch} />;
            })}
          </div>
        )}
      </div>

      <WarRoomVerdictBadge
        verdict={warRoomSummary.verdict}
        estimatedBreakEvenViews={warRoomSummary.breakEvenViews}
        locale={locale}
      />

      <CampaignCardDetails campaign={campaign} t={t} />
    </div>
  );
}
