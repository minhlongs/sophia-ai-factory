export const dynamic = 'force-dynamic';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/seed/auth/better-auth-session';
import { getUserTier } from '@/seed/db/get-user-tier';
import { UNIFIED_TIERS } from '@/seed/config/tiers';
import { isPayOsEnabled } from '@/seed/config/flags';
import CheckoutPage from '@/components/stitch/screens/checkout/checkout-page';
import { U29ScreenSwitch } from '@/components/stitch/v2/u29/u29-screen-switch';
import type {
  U29CheckoutSummary,
  U29Locale,
} from '@/components/stitch/v2/u29/u29-contract';

interface CheckoutRouteProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export default async function CheckoutRoute({ searchParams }: CheckoutRouteProps = {}) {
  const reqHeaders = await headers();
  const headerLocale = reqHeaders.get('x-next-intl-locale');
  const resolvedLocale: U29Locale = headerLocale === 'en' ? 'en' : 'vi';

  const resolvedSearch = searchParams ? await searchParams : {};
  const rawTier = Array.isArray(resolvedSearch.tier)
    ? resolvedSearch.tier[0]
    : resolvedSearch.tier;
  const normalizedTier = typeof rawTier === 'string' ? rawTier.toUpperCase() : undefined;
  const tierQuery =
    normalizedTier && normalizedTier in UNIFIED_TIERS ? `?tier=${normalizedTier}` : '';

  const user = await getCurrentUser();
  if (!user) {
    const nextTarget = encodeURIComponent(`/${resolvedLocale}/checkout${tierQuery}`);
    redirect(`/${resolvedLocale}/login?next=${nextTarget}`);
  }

  const payosEnabled = isPayOsEnabled();

  const currentTier = await getUserTier(user.id);
  const currentConfig = UNIFIED_TIERS[currentTier] ?? UNIFIED_TIERS.BASIC;
  const allTiers = Object.values(UNIFIED_TIERS);
  const monthlyTiers = allTiers.filter((t) => t.billingType === 'monthly');
  const lowestMonthlyPriceUsd = monthlyTiers.reduce(
    (min, t) => (t.price < min ? t.price : min),
    UNIFIED_TIERS.BASIC.price,
  );

  const summary: U29CheckoutSummary = {
    userEmail: user.email ?? '',
    currentTier,
    currentTierName: currentConfig.name,
    currentPriceUsd: currentConfig.price,
    currentBillingType: currentConfig.billingType,
    currentMcuMonthly: currentConfig.mcuMonthly,
    currentCampaignsPerMonth: currentConfig.campaignsPerMonth,
    currentTeamMembers: currentConfig.teamMembers,
    availableTiersCount: allTiers.length,
    lowestMonthlyPriceUsd,
    yearlySavingsPercent: UNIFIED_TIERS.PREMIUM.yearlySavingsPercent,
  };

  return (
    <U29ScreenSwitch
      locale={resolvedLocale}
      summary={summary}
      checkoutSlot={<CheckoutPage payosEnabled={payosEnabled} />}
    />
  );
}
