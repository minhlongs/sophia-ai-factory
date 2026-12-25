import { U01ScreenSwitch } from '@/components/stitch/v2/u01/u01-screen-switch';
import { isNoSaasModeActive } from '@/seed/config/no-saas-mode';
import { UNIFIED_TIERS } from '@/seed/config/tiers';
import { isPilotInviteOnlyEnabled } from '@/seed/pilot/pilot-access-policy';
import { isCloudflareEmailConfigured } from '@/seed/email/cloudflare-email-client';
import {
  resolveRefParam,
  resolveSafeCallbackParam,
  type SearchParams,
} from '@/tree/affiliate/onboarding/entry-params';

interface RegisterRouteProps {
  params?: Promise<{ locale?: string }>;
  searchParams?: Promise<SearchParams>;
}

export default async function LocaleRegisterRoute({ params, searchParams }: RegisterRouteProps = {}) {
  const resolvedParams = params ? await params : {};
  const locale = resolvedParams.locale === 'en' ? 'en' : 'vi';
  const resolved = searchParams ? await searchParams : {};
  const isPilot = isPilotInviteOnlyEnabled();
  const noSaasMode = isNoSaasModeActive();
  const rawTier = Array.isArray(resolved.tier) ? resolved.tier[0] : resolved.tier;
  const normalizedTier = typeof rawTier === 'string' ? rawTier.toUpperCase() : undefined;
  const tierRedirect =
    normalizedTier && normalizedTier in UNIFIED_TIERS
      ? noSaasMode
        ? '/guide'
        : `/${locale}/checkout?tier=${normalizedTier}`
      : undefined;
  const redirectTo =
    resolveSafeCallbackParam(resolved) ??
    tierRedirect ??
    (noSaasMode ? '/guide' : isPilot ? '/dashboard/first-value' : undefined);
  const refCode = resolveRefParam(resolved);
  const emailOtpEnabled = !isPilot || (await isCloudflareEmailConfigured());

  return (
    <U01ScreenSwitch
      redirectTo={redirectTo}
      emailOtpEnabled={emailOtpEnabled}
      refCode={refCode}
      noSaasMode={noSaasMode}
    />
  );
}
