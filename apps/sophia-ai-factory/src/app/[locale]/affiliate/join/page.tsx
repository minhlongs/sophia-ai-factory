import { setRequestLocale, getTranslations } from 'next-intl/server';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { getD1 } from '@/seed/db/client';
import { U25ScreenSwitch } from '@/components/stitch/v2/u25/u25-screen-switch';
import type {
  U25Locale,
  U25ProgramStats,
} from '@/components/stitch/v2/u25/u25-contract';
import { JoinPartnerContent } from '@/app/(app)/affiliate/join/view/join-partner-content';
import { CommissionTable, JoinForm, FaqSection } from './view';

export const dynamic = 'force-dynamic';

interface ActivePartnersRow {
  active_partners: number | null;
}

interface AffiliateJoinPageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string | string[] }>;
}

const BILINGUAL_TITLE = 'Trở Thành Đối Tác / Become an Affiliate Partner | Sophia AI Factory';
const BILINGUAL_DESCRIPTION =
  'Đăng ký chương trình đối tác Sophia AI Factory: hoa hồng đến 30% theo gói khách mua, cửa sổ 30 ngày, thanh toán NET-30. ' +
  'Join the Sophia AI Factory partner programme: up to 30% commission by the referred plan, 30-day window, NET-30 payouts.';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return {
    title: BILINGUAL_TITLE,
    description: BILINGUAL_DESCRIPTION,
    alternates: {
      canonical: `/${locale}/affiliate/join`,
      languages: { en: '/en/affiliate/join', vi: '/vi/affiliate/join' },
    },
  };
}

export default async function AffiliateJoinPage({
  params,
  searchParams,
}: AffiliateJoinPageProps) {
  const [{ locale }, resolvedSearchParams] = await Promise.all([
    params,
    searchParams,
  ]);
  setRequestLocale(locale);

  const [t, user] = await Promise.all([
    getTranslations({ locale, namespace: 'affiliateProgram' }),
    getCurrentUser(),
  ]);

  const resolvedLocale: U25Locale = locale === 'en' ? 'en' : 'vi';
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

  const enrollmentSlot =
    token.trim().length > 0 ? (
      <JoinPartnerContent initialToken={token} />
    ) : (
      <div className="space-y-12">
        <JoinForm
          isSignedIn={Boolean(user)}
          loginHref={`/${locale}/login?next=/${locale}/affiliate/join`}
          termsHref={`/${locale}/affiliate-terms`}
        />
        <CommissionTable t={t} />
        <FaqSection t={t} />
      </div>
    );

  return (
    <U25ScreenSwitch
      locale={resolvedLocale}
      stats={stats}
      enrollmentSlot={enrollmentSlot}
    />
  );
}
