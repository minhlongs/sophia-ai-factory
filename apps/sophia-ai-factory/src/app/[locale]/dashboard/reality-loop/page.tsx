/**
 * Reality Loop Dashboard — internal product-learning page (Phase J).
 *
 * Admin/owner-gated ONLY — not visible to ordinary customers. Mirrors the
 * creative-economy dashboard for auth + workspace resolution. Bilingual
 * (Vietnamese + English). Every number traces to a performance_events query
 * via getRealityLoopInsights(); missing economic values render as em-dash.
 */

export const dynamic = 'force-dynamic';

import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getD1 } from '@/seed/db/client';
import { resolveOrgId, getWorkspaceMembership, hasMinimumRole } from '@/seed/auth/workspace-access';
import { getRealityLoopInsights, type RealityLoopInsights } from '@/land/reality-loop/insights';
import { requireAdminOrRedirect } from '@/app/[locale]/dashboard/_lib/require-admin-or-redirect';
import { InsightPanels } from './insight-panels';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('realityLoop');
  return { title: t('pageTitle'), description: t('pageDescription') };
}

interface RealityLoopPageProps {
  params?: Promise<{ locale: string }>;
}

export default async function RealityLoopPage({ params }: RealityLoopPageProps = {}) {
  const resolvedParams = params ? await params : undefined;
  const { user } = await requireAdminOrRedirect({
    locale: resolvedParams?.locale,
    customerRedirectPath: '/dashboard',
  });
  const t = await getTranslations('realityLoop');

  const d1 = await getD1();
  if (!d1) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-6">
        <p className="text-sm text-rose-600">{t('dbUnavailable')}</p>
      </div>
    );
  }

  // Resolve the user's primary workspace + role (mirrors creative-economy).
  const workspaceId = await resolveOrgId(user.id, d1);

  if (!workspaceId) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-6">
        <p className="text-sm text-muted-foreground">{t('noWorkspace')}</p>
      </div>
    );
  }

  const membership = await getWorkspaceMembership(workspaceId, user.id, d1);
  if (!membership || !hasMinimumRole(membership.role, 'ADMIN')) {
    notFound();
  }

  const insights: RealityLoopInsights = await getRealityLoopInsights(workspaceId);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">{t('pageTitle')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('pageDescription')}</p>
      </header>
      <InsightPanels insights={insights} t={(k, v) => t(k, v)} />
    </div>
  );
}
