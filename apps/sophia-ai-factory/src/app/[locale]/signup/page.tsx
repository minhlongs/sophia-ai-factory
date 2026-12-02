import { U01ScreenSwitch } from '@/components/stitch/v2/u01/u01-screen-switch';
import { isPilotInviteOnlyEnabled } from '@/seed/pilot/pilot-access-policy';

interface SignupRouteProps {
  searchParams?: Promise<{ next?: string }>;
}

export default async function LocaleSignupRoute({ searchParams }: SignupRouteProps = {}) {
  const resolved = searchParams ? await searchParams : {};
  const isPilot = isPilotInviteOnlyEnabled();
  const redirectTo = resolved.next ?? '/dashboard/first-value';
  const emailOtpEnabled = !isPilot || Boolean(process.env.RESEND_API_KEY?.trim());

  return <U01ScreenSwitch redirectTo={redirectTo} emailOtpEnabled={emailOtpEnabled} />;
}
