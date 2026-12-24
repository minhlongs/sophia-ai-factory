/**
 * YouTube Scripts — script viewer workspace for generated scripts.
 * Server Component: lists scripts from D1 and renders the selected script via U16 Golden Reference slots.
 */

import { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/navigation';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { ScriptViewer, type ScriptSection } from '@/components/youtube/script-viewer';
import {
  buildU16Content,
  type U16Locale,
  type U16Metrics,
  type U16ScriptSectionMetric,
} from '@/components/stitch/v2/u16/u16-contract';
import { U16ScreenSwitch } from '@/components/stitch/v2/u16/u16-screen-switch';
import { listScripts, type ScriptRow } from '../data';

interface YoutubeScriptsPageProps {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<{ scriptId?: string }>;
}

const SECTION_KEYS = [
  'hook',
  'introduction',
  'mainContent',
  'conclusion',
  'callToAction',
] as const;

function countWords(text: string | null | undefined): number {
  const trimmed = text?.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function buildSectionBreakdown(
  selected: ScriptRow | undefined,
  locale: U16Locale,
): readonly U16ScriptSectionMetric[] {
  const labels = buildU16Content(locale).sectionLabels;
  return SECTION_KEYS.map((id) => {
    const raw = selected?.[id];
    const hasContent = Boolean(raw && raw.trim().length > 0);
    return { id, label: labels[id], wordCount: countWords(raw), hasContent };
  });
}

function buildLocalizedSections(
  selected: ScriptRow | undefined,
  locale: U16Locale,
): readonly ScriptSection[] {
  if (!selected) return [];
  const labels = buildU16Content(locale).sectionLabels;
  const result: ScriptSection[] = [];
  for (const key of SECTION_KEYS) {
    const content = selected[key];
    if (content) {
      result.push({ label: labels[key], content });
    }
  }
  return result;
}

function buildMetrics(
  scripts: readonly ScriptRow[],
  selected: ScriptRow | undefined,
  locale: U16Locale,
  dateLocale: string,
  fallbackTitle: string,
): U16Metrics {
  const sectionBreakdown = buildSectionBreakdown(selected, locale);
  const selectedWordCount = sectionBreakdown.reduce((sum, sec) => sum + sec.wordCount, 0);
  const selectedSectionCount = sectionBreakdown.filter((sec) => sec.hasContent).length;

  return {
    totalScripts: scripts.length,
    selectedWordCount,
    selectedSectionCount,
    totalSections: sectionBreakdown.length,
    selectedTitle: selected?.title ?? fallbackTitle,
    selectedStatus: selected?.status ?? '—',
    selectedDuration: selected?.duration ?? '—',
    selectedTone: selected?.tone ?? '—',
    selectedPacing: selected?.pacing ?? '—',
    selectedCreatedAt: selected
      ? new Date(selected.createdAt).toLocaleDateString(dateLocale)
      : '—',
    latestScriptDate: scripts[0]
      ? new Date(scripts[0].createdAt).toLocaleDateString(dateLocale)
      : '—',
    hasSelectedScript: Boolean(selected),
    sectionBreakdown,
  };
}

export async function generateMetadata({ params }: YoutubeScriptsPageProps): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: U16Locale = rawLocale === 'en' ? 'en' : 'vi';
  const t = await getTranslations({ locale, namespace: 'youtube' });
  return {
    title: t('navScripts'),
    description: t('scriptViewer'),
  };
}

export default async function YoutubeScriptsPage({
  params,
  searchParams,
}: YoutubeScriptsPageProps) {
  const { locale: rawLocale } = await params;
  const locale: U16Locale = rawLocale === 'en' ? 'en' : 'vi';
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

  const scripts = await listScripts(user.id, 20);
  const resolvedSearch = searchParams ? await searchParams : undefined;
  const requestedId = resolvedSearch?.scriptId;
  const selected =
    (requestedId ? scripts.find((s) => s.id === requestedId) : undefined) ?? scripts[0];

  const metrics = buildMetrics(scripts, selected, locale, dateLocale, t('scriptViewer'));
  const localizedSections = buildLocalizedSections(selected, locale);

  const scriptListSlot =
    scripts.length === 0 ? (
      <div className="rounded-2xl border border-dashed border-outline-variant/40 bg-surface-container p-6 text-center">
        <p className="text-sm text-on-surface-variant">{t('noScript')}</p>
      </div>
    ) : (
      <ul className="space-y-2">
        {scripts.map((s) => {
          const isSelected = selected?.id === s.id;
          return (
            <li key={s.id}>
              <Link
                href={`/dashboard/youtube/scripts?scriptId=${encodeURIComponent(s.id)}`}
                aria-current={isSelected ? 'true' : undefined}
                className={`flex min-h-[44px] flex-col justify-center rounded-xl border p-3 text-sm transition-colors ${
                  isSelected
                    ? 'border-primary bg-primary/10 text-on-surface'
                    : 'border-outline-variant/20 bg-surface-container text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface'
                }`}
              >
                <span className="truncate font-medium text-on-surface">{s.title}</span>
                <span className="mt-1 font-mono text-xs tabular-nums text-on-surface-variant">
                  {new Date(s.createdAt).toLocaleDateString(dateLocale)}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    );

  const scriptViewerSlot = selected ? (
    <ScriptViewer
      script={{
        id: selected.id,
        title: selected.title,
        hook: selected.hook,
        introduction: selected.introduction,
        mainContent: selected.mainContent,
        conclusion: selected.conclusion,
        callToAction: selected.callToAction,
        duration: selected.duration,
        tone: selected.tone,
        pacing: selected.pacing,
        sections: localizedSections,
      }}
    />
  ) : (
    <div className="rounded-2xl border border-dashed border-outline-variant/40 bg-surface-container p-8 text-center">
      <p className="text-sm text-on-surface-variant">{t('noScript')}</p>
    </div>
  );

  return (
    <U16ScreenSwitch
      locale={locale}
      title={t('scriptViewer')}
      subtitle={t('overviewDescription')}
      scriptListSlot={scriptListSlot}
      scriptViewerSlot={scriptViewerSlot}
      metrics={metrics}
      embeddedInShell
    />
  );
}
