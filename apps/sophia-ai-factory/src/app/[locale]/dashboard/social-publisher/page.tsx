/**
 * Social Publisher Dashboard Page Route
 * Renders the Obsidian Cyber-Glass Social Direct Publisher Cockpit.
 *
 * Layer: Land/App Route | File size: < 120 LOC | Zero :any.
 * @module app/(app)/dashboard/social-publisher/page
 */

export const dynamic = 'force-dynamic';

import React from 'react';
import { SocialPublisherPageClient } from '@/components/social-publisher/social-publisher-page-client';
import { listUserCredentials } from '@/land/social/platform-credentials-store';
import { listUserDraftJobs, type StoredPublishJob } from '@/land/social/publish-job-store';
import type { ChannelCardData, ChannelHealthStatus } from '@/components/social-publisher/channel-credentials-grid';
import type { SocialPlatform } from '@/seed/types/social-publisher-types';
import { U24ScreenSwitch } from '@/components/stitch/v2/u24/u24-screen-switch';
import type { U24Locale } from '@/components/stitch/v2/u24/u24-contract';
import { requireAdminOrRedirect } from '@/app/[locale]/dashboard/_lib/require-admin-or-redirect';

interface SocialPublisherPageProps {
  params?: Promise<{ locale: string }>;
}

export default async function SocialPublisherPage({ params }: SocialPublisherPageProps = {}) {
  const resolvedParams = params ? await params : undefined;
  const { user, locale } = await requireAdminOrRedirect({
    locale: resolvedParams?.locale,
    customerRedirectPath: '/dashboard',
  });
  const resolvedLocale: U24Locale = locale;

  let dbCredentials: Awaited<ReturnType<typeof listUserCredentials>> = [];
  let drafts: StoredPublishJob[] = [];

  try {
    const [creds, userDrafts] = await Promise.all([
      listUserCredentials(user.id),
      listUserDraftJobs(user.id, 20),
    ]);
    dbCredentials = creds;
    drafts = userDrafts;
  } catch {
    dbCredentials = [];
    drafts = [];
  }

  const unlinkedLabel = resolvedLocale === 'vi' ? 'Chưa liên kết' : 'Not connected';

  const channels: ChannelCardData[] = (
    ['YOUTUBE_SHORTS', 'TIKTOK_V2', 'INSTAGRAM_REELS'] as SocialPlatform[]
  ).map((platform) => {
    const cred = dbCredentials.find((c) => c.platform === platform);
    if (!cred) {
      return {
        platform,
        channelId: `unlinked_${platform.toLowerCase()}`,
        channelName: unlinkedLabel,
        connected: false,
        status: 'DISCONNECTED' as ChannelHealthStatus,
        dailyPostsUsed: 0,
        dailyPostsMax: platform === 'TIKTOK_V2' ? 8 : platform === 'YOUTUBE_SHORTS' ? 10 : 12,
        tokenExpiresAt: 0,
        killSwitchActive: false,
      };
    }

    const isExpiringSoon = cred.tokenExpiresAt - Date.now() < 3 * 86400000;
    const status: ChannelHealthStatus = cred.killSwitchActive
      ? 'KILL_SWITCH_ACTIVE'
      : isExpiringSoon
      ? 'EXPIRING_SOON'
      : 'HEALTHY';

    return {
      platform,
      channelId: cred.channelId,
      channelName: cred.channelName,
      connected: true,
      status,
      dailyPostsUsed: cred.dailyPostCount,
      dailyPostsMax: platform === 'TIKTOK_V2' ? 8 : platform === 'YOUTUBE_SHORTS' ? 10 : 12,
      tokenExpiresAt: cred.tokenExpiresAt,
      killSwitchActive: cred.killSwitchActive,
    };
  });

  return (
    <U24ScreenSwitch
      locale={resolvedLocale}
      channels={channels}
      drafts={drafts}
      publisherSlot={
        <SocialPublisherPageClient
          locale={resolvedLocale}
          initialChannels={channels}
          initialDrafts={drafts}
        />
      }
    />
  );
}
