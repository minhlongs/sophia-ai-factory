'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { useLocale } from 'next-intl';
import { usePathname, useRouter } from '@/navigation';
import { useRegister2027State } from '@/components/stitch/screens/auth/register/use-register-2027-state';
import { buildU01Content, type U01Locale } from './u01-contract';
import { U01GoldenDeskDark } from './u01-golden-desk-dark';
import { U01GoldenDeskLight } from './u01-golden-desk-light';
import { U01GoldenMobDark } from './u01-golden-mob-dark';
import { U01GoldenMobLight } from './u01-golden-mob-light';

interface U01ScreenSwitchProps {
  redirectTo?: string;
  emailOtpEnabled?: boolean;
  initialIsMobile?: boolean;
  refCode?: string;
  noSaasMode?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function U01ScreenSwitch({
  redirectTo,
  emailOtpEnabled = true,
  initialIsMobile = false,
  refCode,
  noSaasMode,
}: U01ScreenSwitchProps = {}) {
  const { resolvedTheme, setTheme } = useTheme();
  const rawLocale = useLocale();
  const locale: U01Locale = rawLocale === 'en' ? 'en' : 'vi';
  const router = useRouter();
  const pathname = usePathname();
  const auth = useRegister2027State(redirectTo);

  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(initialIsMobile);

  useEffect(() => {
    setMounted(true);
    const mq = window.matchMedia(MOBILE_MEDIA_QUERY);
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const content = buildU01Content(locale, redirectTo, refCode, noSaasMode);
  const isLight = mounted && resolvedTheme === 'light';

  const handleSwitchLocale = (next: U01Locale) => {
    if (next === locale) return;
    const search = typeof window !== 'undefined' ? window.location.search : '';
    const hash = typeof window !== 'undefined' ? window.location.hash : '';
    router.replace(`${pathname}${search}${hash}`, { locale: next });
  };

  const handleToggleTheme = () => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  if (isMobile && isLight) {
    return (
      <U01GoldenMobLight
        auth={auth}
        content={content}
        emailOtpEnabled={emailOtpEnabled}
        redirectTo={redirectTo}
        onSwitchLocale={handleSwitchLocale}
        onToggleTheme={handleToggleTheme}
      />
    );
  }

  if (isMobile) {
    return (
      <U01GoldenMobDark
        auth={auth}
        content={content}
        emailOtpEnabled={emailOtpEnabled}
        redirectTo={redirectTo}
        onSwitchLocale={handleSwitchLocale}
        onToggleTheme={handleToggleTheme}
      />
    );
  }

  if (isLight) {
    return (
      <U01GoldenDeskLight
        auth={auth}
        content={content}
        emailOtpEnabled={emailOtpEnabled}
        redirectTo={redirectTo}
        onSwitchLocale={handleSwitchLocale}
        onToggleTheme={handleToggleTheme}
      />
    );
  }

  return (
    <U01GoldenDeskDark
      auth={auth}
      content={content}
      emailOtpEnabled={emailOtpEnabled}
      redirectTo={redirectTo}
      onSwitchLocale={handleSwitchLocale}
      onToggleTheme={handleToggleTheme}
    />
  );
}
