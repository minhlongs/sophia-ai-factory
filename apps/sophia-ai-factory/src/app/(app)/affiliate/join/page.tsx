export const dynamic = 'force-dynamic';

import { headers } from 'next/headers';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { getD1 } from '@/seed/db/client';
import { U25ScreenSwitch } from '@/components/stitch/v2/u25/u25-screen-switch';
import type {
  U25Locale,
  U25ProgramStats,
} from '@/components/stitch/v2/u25/u25-contract';
import { JoinPartnerContent } from './view';

interface ActivePartnersRow {
  active_partners: number | null;
}

interface JoinAffiliatePageProps {
  searchParams: Promise<{ token?: string | string[] }>;
}

export default async function JoinAffiliatePage({
  searchParams,
}: JoinAffiliatePageProps) {
  const [reqHeaders, resolvedSearchParams, user] = await Promise.all([
    headers(),
    searchParams,
    getCurrentUser(),
  ]);

  const headerLocale = reqHeaders.get('x-next-intl-locale');
  const resolvedLocale: U25Locale = headerLocale === 'en' ? 'en' : 'vi';

  const rawToken = resolvedSearchParams.token;
  const token = Array.isArray(rawToken) ? rawToken[0] ?? '' : rawToken ?? '';

  let activePartnersCount = 0;
  let lastSyncedAt: number | null = null;

  try {
    const db = await getD1();
    if (db) {
      const row = await db
        .prepare(
          `SELECT COUNT(*) AS active_partners
           FROM affiliate_partners
           WHERE status = 'active'`,
        )
        .first<ActivePartnersRow>();
      activePartnersCount = Number(row?.active_partners ?? 0);
      lastSyncedAt = Date.now();
    }
  } catch {
    // Falls back cleanly to 0 when D1 binding or table is unavailable
  }

  const stats: U25ProgramStats = {
    activePartnersCount,
    hasInviteToken: token.trim().length > 0,
    isAuthenticated: Boolean(user),
    lastSyncedAt,
  };

  return (
    <U25ScreenSwitch
      locale={resolvedLocale}
      stats={stats}
      enrollmentSlot={<JoinPartnerContent initialToken={token} />}
    />
  );
}
