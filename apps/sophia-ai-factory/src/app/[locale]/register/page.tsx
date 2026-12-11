import { U01ScreenSwitch } from '@/components/stitch/v2/u01/u01-screen-switch';
import { isPilotInviteOnlyEnabled } from '@/seed/pilot/pilot-access-policy';
import { isCloudflareEmailConfigured } from '@/seed/email/cloudflare-email-client';
import {
  resolveRefParam,
  resolveSafeCallbackParam,
  type SearchParams,
} from '@/tree/affiliate/onboarding/entry-params';

interface RegisterRouteProps {
  searchParams?: Promise<SearchParams>;
}

export default async function LocaleRegisterRoute({ searchParams }: RegisterRouteProps = {}) {
  const resolved = searchParams ? await searchParams : {};
  const isPilot = isPilotInviteOnlyEnabled();
  const redirectTo =
    resolveSafeCallbackParam(resolved) ?? (isPilot ? '/dashboard/first-value' : undefined);
  const refCode = resolveRefParam(resolved);
  const emailOtpEnabled = !isPilot || (await isCloudflareEmailConfigured());

  return (
    <U01ScreenSwitch
      redirectTo={redirectTo}
      emailOtpEnabled={emailOtpEnabled}
      refCode={refCode}
    />
  );
}
