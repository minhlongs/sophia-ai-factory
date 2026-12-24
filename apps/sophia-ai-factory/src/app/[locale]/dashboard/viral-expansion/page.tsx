/**
 * @file page.tsx
 * @description Master Cockpit Page Route for Viral Audio, Kinetic Captions, and Cross-Border Dubbing
 * @layer Land/App Route
 */

export const dynamic = 'force-dynamic';

import React from 'react';
import { ViralExpansionCockpitView } from '@/components/viral-expansion/viral-expansion-cockpit-view';
import { U09ScreenSwitch } from '@/components/stitch/v2/u09/u09-screen-switch';
import { buildU09Content, type U09Locale } from '@/components/stitch/v2/u09/u09-contract';
import { listViralSounds, listUserDubbingLineages } from '@/tree/dubbing/dubbing-store';
import {
  SUPPORTED_DUB_LOCALES,
  type ViralSoundTrack,
  type LocalizedLineageRecord,
} from '@/seed/types/viral-expansion-types';
import { requireAdminOrRedirect } from '@/app/[locale]/dashboard/_lib/require-admin-or-redirect';

interface ViralExpansionPageProps {
  params?: Promise<{ locale: string }>;
}

export default async function ViralExpansionPage({ params }: ViralExpansionPageProps = {}) {
  const resolvedParams = params ? await params : undefined;
  const { user, locale } = await requireAdminOrRedirect({
    locale: resolvedParams?.locale,
    customerRedirectPath: '/dashboard',
  });
  const resolvedLocale: U09Locale = locale;

  let sounds: ViralSoundTrack[] = [];
  let lineages: LocalizedLineageRecord[] = [];

  try {
    sounds = await listViralSounds(20);
  } catch {
    // Defaults on empty catalog
  }

  try {
    lineages = await listUserDubbingLineages(user.id, 50);
  } catch {
    // Defaults on clean tables
  }

  const completedLineagesCount = lineages.filter(
    (item) => item.lipSyncStatus === 'COMPLETED'
  ).length;
  const activeLocalesCount = new Set(lineages.map((item) => item.locale)).size;

  const stats = {
    soundsCount: sounds.length,
    lineagesCount: lineages.length,
    completedLineagesCount,
    activeLocalesCount,
    supportedLocalesCount: SUPPORTED_DUB_LOCALES.length,
  };
  const localized = buildU09Content(resolvedLocale, stats);

  return (
    <U09ScreenSwitch
      locale={resolvedLocale}
      title={localized.cockpitSectionTitle}
      subtitle={localized.cockpitSectionSubtitle}
      stats={stats}
      cockpitSlot={
        <ViralExpansionCockpitView
          initialSounds={sounds}
          initialLineages={lineages}
        />
      }
    />
  );
}
