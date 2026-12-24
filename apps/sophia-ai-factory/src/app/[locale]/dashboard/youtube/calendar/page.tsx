/**
 * YouTube Content Calendar — upcoming scheduled content view.
 * Server Component: lists upcoming entries and renders the calendar grid via U14 Golden Reference.
 */

import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { ContentCalendarGrid } from '@/components/youtube/content-calendar-grid';
import { U14ScreenSwitch } from '@/components/stitch/v2/u14/u14-screen-switch';
import type {
  U14FormatBreakdownItem,
  U14Locale,
  U14UpcomingItem,
} from '@/components/stitch/v2/u14/u14-contract';
import { listUpcomingCalendarEntries } from '../data';

interface YoutubeCalendarPageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: YoutubeCalendarPageProps): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: U14Locale = rawLocale === 'en' ? 'en' : 'vi';
  const t = await getTranslations({ locale, namespace: 'youtube' });
  return {
    title: t('navCalendar'),
    description: t('contentCalendar'),
  };
}

export default async function YoutubeCalendarPage({ params }: YoutubeCalendarPageProps) {
  const { locale: rawLocale } = await params;
  const locale: U14Locale = rawLocale === 'en' ? 'en' : 'vi';
  const dateLocale = locale === 'vi' ? 'vi-VN' : 'en-US';
  const t = await getTranslations({ locale, namespace: 'youtube' });
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-6">
        <p className="text-sm text-rose-600">{t('loading')}</p>
      </div>
    );
  }

  const upcoming = await listUpcomingCalendarEntries(user.id);

  let scheduledCount = 0;
  let generatingCount = 0;
  let readyCount = 0;
  let publishedCount = 0;
  let attentionCount = 0;
  const formatCounts = new Map<string, number>();
  const defaultFormatLabel = locale === 'vi' ? 'Video YouTube' : 'YouTube Video';

  for (const entry of upcoming) {
    switch (entry.status) {
      case 'scheduled':
        scheduledCount += 1;
        break;
      case 'generating':
        generatingCount += 1;
        break;
      case 'ready':
        readyCount += 1;
        break;
      case 'published':
        publishedCount += 1;
        break;
      case 'failed':
      case 'cancelled':
        attentionCount += 1;
        break;
    }

    const formatKey =
      typeof entry.contentType === 'string' && entry.contentType.trim().length > 0
        ? entry.contentType.trim()
        : defaultFormatLabel;
    formatCounts.set(formatKey, (formatCounts.get(formatKey) ?? 0) + 1);
  }

  const totalScheduled = upcoming.length;
  const readinessPercent =
    totalScheduled > 0 ? Math.round(((readyCount + publishedCount) / totalScheduled) * 100) : 0;

  const nextScheduledDate = upcoming[0]
    ? new Date(upcoming[0].scheduledAt).toLocaleDateString(dateLocale)
    : '—';

  const currentMonthLabel = new Date().toLocaleDateString(dateLocale, {
    month: 'long',
    year: 'numeric',
  });

  const formatBreakdown: U14FormatBreakdownItem[] = Array.from(formatCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([format, count]) => ({
      format,
      count,
      percent: totalScheduled > 0 ? Math.round((count / totalScheduled) * 100) : 0,
    }));

  const upcomingEntries: U14UpcomingItem[] = upcoming.map((entry) => {
    const scheduledDate = new Date(entry.scheduledAt);
    return {
      id: entry.id,
      title: entry.title,
      topic: entry.topic,
      contentType: entry.contentType,
      status: entry.status,
      formattedDate: scheduledDate.toLocaleDateString(dateLocale),
      formattedTime: scheduledDate.toLocaleTimeString(dateLocale, {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
  });

  const calendarGridSlot =
    upcoming.length === 0 ? (
      <div className="rounded-2xl border border-dashed border-outline-variant/40 bg-surface-container p-8 text-center">
        <p className="text-sm text-on-surface-variant">{t('noScheduled')}</p>
      </div>
    ) : (
      <ContentCalendarGrid
        entries={upcoming.map((e) => ({
          id: e.id,
          title: e.title,
          scheduledAt: e.scheduledAt,
          status: e.status,
          contentType: e.contentType,
          topic: e.topic,
        }))}
      />
    );

  return (
    <U14ScreenSwitch
      locale={locale}
      title={t('contentCalendar')}
      subtitle={t('overviewDescription')}
      currentMonthLabel={currentMonthLabel}
      metrics={{
        totalScheduled,
        scheduledCount,
        generatingCount,
        readyCount,
        publishedCount,
        attentionCount,
        readinessPercent,
        nextScheduledDate,
      }}
      formatBreakdown={formatBreakdown}
      upcomingEntries={upcomingEntries}
      calendarGridSlot={calendarGridSlot}
      embeddedInShell
    />
  );
}
