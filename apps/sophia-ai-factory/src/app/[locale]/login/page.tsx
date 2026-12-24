import { LoginPage } from '@/components/stitch/screens/login';
import { isPilotInviteOnlyEnabled } from '@/seed/pilot/pilot-access-policy';
import { isCloudflareEmailConfigured } from '@/seed/email/cloudflare-email-client';
import {
  buildAuthForwardQuery,
  resolveSafeCallbackParam,
  type SearchParams,
} from '@/tree/affiliate/onboarding/entry-params';
import { redirect } from 'next/navigation';

interface LoginRouteProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParams>;
}

export default async function LocaleLoginRoute({ params, searchParams }: LoginRouteProps) {
  const { locale } = await params;
  const resolved = await searchParams;

  if (resolved.tab === 'signup') {
    const qs = buildAuthForwardQuery(resolved).toString();
    redirect(`/${locale}/register${qs ? `?${qs}` : ''}`);
  }

  const isPilot = isPilotInviteOnlyEnabled();
  const safeCallback = resolveSafeCallbackParam(resolved);
  const effectiveRedirectTo =
    safeCallback ?? (isPilot ? '/dashboard/first-value' : undefined);
  const emailOtpEnabled = !isPilot || (await isCloudflareEmailConfigured());

  return <LoginPage redirectTo={effectiveRedirectTo} emailOtpEnabled={emailOtpEnabled} />;
}
