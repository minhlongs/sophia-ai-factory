/**
 * Channel Credential Card Subcomponent
 * Renders an individual social platform channel card with health badge,
 * daily quota meter, renewal countdown, and emergency pause toggle.
 */

'use client';

import React from 'react';
import type { SocialPlatform } from '@/seed/types/social-publisher-types';
import { ShieldAlert, RefreshCw, Settings } from 'lucide-react';
import { Link } from '@/navigation';
import type { ChannelCardData } from './channel-credentials-grid';
import {
  PLATFORM_META,
  formatExpiryDays,
  ChannelStatusBadge,
} from './channel-credential-helpers';
import { useSocialPublisherLocale } from './social-publisher-cockpit-state';
import type { SocialPublisherLocale } from './social-publisher-types';

export { PLATFORM_META, formatExpiryDays, ChannelStatusBadge };

export interface ChannelCredentialCardProps {
  locale?: SocialPublisherLocale;
  channel: ChannelCardData;
  onToggleKillSwitch?: (channelId: string, currentActive: boolean) => void;
  onReconnect?: (platform: SocialPlatform) => void;
  isPending?: boolean;
}

const CHANNEL_CARD_COPY = {
  vi: {
    notLinked: 'Chưa liên kết',
    dailyQuota: 'Hạn mức hôm nay',
    renewalLabel: 'Hạn kết nối:',
    notConnected: 'Chưa kết nối',
    reconnect: 'Kết nối lại',
    settings: 'Cài đặt kênh',
    pauseTitle: 'Tạm dừng đăng bài cho kênh này',
    resume: 'Mở lại',
    pause: 'Tạm dừng',
  },
  en: {
    notLinked: 'Not connected',
    dailyQuota: 'Daily Quota',
    renewalLabel: 'Renewal:',
    notConnected: 'N/A',
    reconnect: 'Reconnect',
    settings: 'Channel Settings',
    pauseTitle: 'Pause publishing for this channel',
    resume: 'Resume',
    pause: 'Pause',
  },
} as const;

export function ChannelCredentialCard({
  locale: localeProp,
  channel: ch,
  onToggleKillSwitch,
  onReconnect,
  isPending = false,
}: ChannelCredentialCardProps) {
  const contextLocale = useSocialPublisherLocale();
  const locale = localeProp ?? contextLocale;
  const copy = CHANNEL_CARD_COPY[locale === 'vi' ? 'vi' : 'en'];
  const meta = PLATFORM_META[ch.platform];
  const quotaPct = Math.min(
    100,
    Math.round((ch.dailyPostsUsed / Math.max(1, ch.dailyPostsMax)) * 100),
  );
  const renewalText = ch.connected
    ? formatExpiryDays(ch.tokenExpiresAt, locale)
    : copy.notConnected;
  const killSwitchClass = ch.killSwitchActive
    ? 'bg-error-container text-on-error-container border-error/40 hover:bg-error-container/90'
    : 'bg-surface-container-low text-error border-error/40 hover:bg-error-container hover:text-on-error-container';

  return (
    <div className="flex flex-col justify-between p-4 rounded-xl bg-surface-container border border-outline-variant/25 transition-colors hover:border-outline-variant/50 font-body">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-full ${meta.badgeColor}`}>
            {meta.title}
          </span>
          <ChannelStatusBadge channel={ch} locale={locale} />
        </div>
        <div>
          <h4 className="font-headline text-sm font-bold text-on-surface truncate">
            {ch.channelName || copy.notLinked}
          </h4>
          <p className="text-[11px] text-on-surface-variant font-mono truncate">
            ID: {ch.channelId}
          </p>
        </div>
      </div>

      <div className="my-4 space-y-3 pt-3 border-t border-outline-variant/25 text-xs">
        <div className="space-y-1">
          <div className="flex justify-between text-on-surface-variant font-medium text-[11px]">
            <span>{copy.dailyQuota}</span>
            <span className="font-mono text-on-surface">
              {ch.dailyPostsUsed} / {ch.dailyPostsMax}
            </span>
          </div>
          <div className="h-1.5 w-full bg-surface-container-high rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                quotaPct > 80 ? 'bg-tertiary' : 'bg-secondary'
              }`}
              style={{ width: `${quotaPct}%` }}
            />
          </div>
        </div>
        <div className="flex justify-between items-center text-[11px]">
          <span className="text-on-surface-variant">{copy.renewalLabel}</span>
          <span className="font-mono font-semibold text-on-surface">{renewalText}</span>
        </div>
      </div>

      <div className="flex items-center gap-2 pt-2 border-t border-outline-variant/25">
        {onReconnect ? (
          <button
            type="button"
            disabled={isPending}
            onClick={() => onReconnect(ch.platform)}
            className="flex-1 min-h-[44px] flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-medium border border-outline-variant/25 bg-surface-container-low hover:bg-surface-container-high text-on-surface transition-colors disabled:opacity-50"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{copy.reconnect}</span>
          </button>
        ) : (
          <Link
            href="/settings"
            className="flex-1 min-h-[44px] flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-xs font-medium border border-outline-variant/25 bg-surface-container-low hover:bg-surface-container-high text-on-surface transition-colors"
          >
            <Settings className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{copy.settings}</span>
          </Link>
        )}

        <button
          type="button"
          disabled={isPending}
          onClick={() => onToggleKillSwitch?.(ch.channelId, ch.killSwitchActive)}
          className={`min-h-[44px] flex items-center justify-center gap-1.5 py-2 px-3.5 rounded-full text-xs font-semibold border transition-colors disabled:opacity-50 ${killSwitchClass}`}
          title={copy.pauseTitle}
        >
          <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{ch.killSwitchActive ? copy.resume : copy.pause}</span>
        </button>
      </div>
    </div>
  );
}
