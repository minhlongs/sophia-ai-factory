import { U01ScreenSwitch } from '@/components/stitch/v2/u01/u01-screen-switch';
import {
  resolveRefParam,
  resolveSafeCallbackParam,
  type SearchParams,
} from '@/tree/affiliate/onboarding/entry-params';

interface SignupRouteProps {
  searchParams?: Promise<SearchParams>;
}

export default async function SignupRoute({ searchParams }: SignupRouteProps = {}) {
  const resolved = searchParams ? await searchParams : {};
  const redirectTo = resolveSafeCallbackParam(resolved);
  const refCode = resolveRefParam(resolved);

  return <U01ScreenSwitch redirectTo={redirectTo} refCode={refCode} />;
}
