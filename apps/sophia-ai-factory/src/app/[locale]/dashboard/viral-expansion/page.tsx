/**
 * @file page.tsx
 * @description Master Cockpit Page Route for Viral Audio, Kinetic Captions, and Cross-Border Dubbing
 * @layer Land/App Route
 */

export const dynamic = 'force-dynamic';

import React from 'react';
import { headers } from 'next/headers';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { redirect } from 'next/navigation';
import { ViralExpansionCockpitView } from '@/components/viral-expansion/viral-expansion-cockpit-view';
import { U09ScreenSwitch } from '@/components/stitch/v2/u09/u09-screen-switch';
import { buildU09Content, type U09Locale } from '@/components/stitch/v2/u09/u09-contract';
import { listViralSounds, listUserDubbingLineages } from '@/tree/dubbing/dubbing-store';
import {
  SUPPORTED_DUB_LOCALES,
  type ViralSoundTrack,
  type LocalizedLineageRecord,
} from '@/seed/types/viral-expansion-types';

export default async function ViralExpansionPage() {
  const reqHeaders = await headers();
  const headerLocale = reqHeaders.get('x-next-intl-locale');
  const resolvedLocale: U09Locale = headerLocale === 'en' ? 'en' : 'vi';

  const user = await getCurrentUser();
  if (!user) {
    redirect(`/${resolvedLocale}/login`);
  }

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
