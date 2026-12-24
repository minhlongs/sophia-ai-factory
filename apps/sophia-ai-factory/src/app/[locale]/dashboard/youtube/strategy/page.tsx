/**
 * YouTube Strategy — strategy history + manual trigger.
 * Server Component: lists generated strategies per channel config.
 */

import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { U13ScreenSwitch } from '@/components/stitch/v2/u13/u13-screen-switch';
import type { U13Locale } from '@/components/stitch/v2/u13/u13-contract';
import { listChannelConfigsForUser, listStrategies } from '../data';
import { TriggerPipelineButton } from '../trigger-pipeline-button';

interface YoutubeStrategyPageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: YoutubeStrategyPageProps): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: U13Locale = rawLocale === 'en' ? 'en' : 'vi';
  const t = await getTranslations({ locale, namespace: 'youtube' });
  return {
    title: t('navStrategy'),
    description: t('strategyHistory'),
  };
}

export default async function YoutubeStrategyPage({ params }: YoutubeStrategyPageProps) {
  const { locale: rawLocale } = await params;
  const locale: U13Locale = rawLocale === 'en' ? 'en' : 'vi';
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

  const [configs, strategies] = await Promise.all([
    listChannelConfigsForUser(user.id),
    listStrategies(user.id, 20),
  ]);

  const uniqueContentTypes = new Set(
    strategies
      .map((s) => s.contentType)
      .filter((ct): ct is string => typeof ct === 'string' && ct.trim().length > 0),
  ).size;

  const latestStrategyDate = strategies[0]
    ? new Date(strategies[0].createdAt).toLocaleDateString(dateLocale)
    : '—';

  const triggerSlot = configs[0] ? (
    <TriggerPipelineButton channelConfigId={configs[0].id} />
  ) : (
    <span className="inline-flex items-center rounded-full bg-surface-container px-3 py-1.5 text-xs text-on-surface-variant">
      {t('noChannelConfigDesc')}
    </span>
  );

  const strategyHistorySlot =
    strategies.length === 0 ? (
      <div className="rounded-2xl border border-dashed border-outline-variant/40 bg-surface-container p-8 text-center">
        <p className="text-sm text-on-surface-variant">{t('noStrategies')}</p>
      </div>
    ) : (
      <div className="overflow-hidden rounded-2xl border border-outline-variant/20 bg-surface-container">
        <table className="w-full text-sm">
          <thead className="bg-surface-container-high text-left text-xs font-medium text-on-surface-variant">
            <tr>
              <th className="px-4 py-3">{t('topic')}</th>
              <th className="px-4 py-3">{t('contentType')}</th>
              <th className="px-4 py-3">{t('status')}</th>
              <th className="px-4 py-3">{t('createdAt')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/15">
            {strategies.map((s) => (
              <tr key={s.id} className="hover:bg-surface-container-high/50 transition-colors">
                <td className="px-4 py-3 font-medium text-on-surface">{s.topic}</td>
                <td className="px-4 py-3 text-on-surface-variant">{s.contentType ?? '—'}</td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                    {s.status}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono text-xs tabular-nums text-on-surface-variant">
                  {new Date(s.createdAt).toLocaleDateString(dateLocale)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );

  const channelConfigsCountText =
    locale === 'vi'
      ? `${configs.length} cấu hình kênh`
      : `${configs.length} ${configs.length === 1 ? 'channel config' : 'channel configs'}`;

  return (
    <U13ScreenSwitch
      locale={locale}
      title={t('strategyHistory')}
      subtitle={t('overviewDescription')}
      channelConfigsLabel={t('channelConfigs')}
      channelConfigsCountText={channelConfigsCountText}
      metrics={{
        channelConfigCount: configs.length,
        totalStrategies: strategies.length,
        uniqueContentTypes,
        latestStrategyDate,
      }}
      triggerSlot={triggerSlot}
      strategyHistorySlot={strategyHistorySlot}
      embeddedInShell
    />
  );
}
