export const dynamic = 'force-dynamic';

import React from 'react';
import { ControlDeckHub } from '@/components/stitch/screens/control-deck';
import { loadLiveControlDeckTelemetry } from '@/forest/control-deck';
import type { ControlDeckScreenId } from '@/seed/types/stitch-control-deck';
import { requireAdminOrRedirect } from '@/app/[locale]/dashboard/_lib/require-admin-or-redirect';

export default async function ControlDeckRoute({
  params,
  searchParams,
}: {
  readonly params: Promise<{ locale: string }>;
  readonly searchParams?: Promise<{ screen?: string }>;
}) {
  const { locale } = await params;
  const { locale: initialLang } = await requireAdminOrRedirect({
    locale,
    customerRedirectPath: '/dashboard',
    loginNextPath: '/dashboard/control-deck',
  });
  const resolvedSearch = searchParams ? await searchParams : undefined;
  const { dataset } = await loadLiveControlDeckTelemetry();
  const matchedScreen = dataset.screens.find(
    (item) => item.id === resolvedSearch?.screen,
  );
  const initialScreenId: ControlDeckScreenId = matchedScreen?.id ?? 'dashboard';

  return (
    <ControlDeckHub
      dataset={dataset}
      initialLang={initialLang}
      initialScreenId={initialScreenId}
    />
  );
}
