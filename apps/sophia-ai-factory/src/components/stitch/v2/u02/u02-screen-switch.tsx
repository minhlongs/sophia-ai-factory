'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { usePathname, useRouter } from '@/navigation';
import { ResetPasswordFormView } from '@/components/stitch/screens/auth/reset-password-form-view';
import { buildU02Content, type U02Locale, type U02RecoveryStep } from './u02-contract';
import { U02GoldenDeskDark } from './u02-golden-desk-dark';
import { U02GoldenDeskLight } from './u02-golden-desk-light';
import { U02GoldenMobDark } from './u02-golden-mob-dark';
import { U02GoldenMobLight } from './u02-golden-mob-light';

interface U02ScreenSwitchProps {
  locale: U02Locale;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function U02ScreenSwitch({
  locale,
  initialIsMobile = false,
}: U02ScreenSwitchProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(initialIsMobile);
  const [activeStep, setActiveStep] = useState<U02RecoveryStep>('request');

  useEffect(() => {
    setMounted(true);
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia(MOBILE_MEDIA_QUERY);
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const content = buildU02Content(locale);
  const isLight = mounted && resolvedTheme === 'light';

  const handleSwitchLocale = (next: U02Locale) => {
    if (next === locale) return;
    const search = typeof window !== 'undefined' ? window.location.search : '';
    const hash = typeof window !== 'undefined' ? window.location.hash : '';
    router.replace(`${pathname}${search}${hash}`, { locale: next });
  };

  const handleToggleTheme = () => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  const sharedProps = {
    content,
    activeStep,
    onSwitchLocale: handleSwitchLocale,
    onToggleTheme: handleToggleTheme,
    formSlot: <ResetPasswordFormView onStepChange={setActiveStep} />,
  };

  if (isMobile && isLight) {
    return <U02GoldenMobLight {...sharedProps} />;
  }

  if (isMobile) {
    return <U02GoldenMobDark {...sharedProps} />;
  }

  if (isLight) {
    return <U02GoldenDeskLight {...sharedProps} />;
  }

  return <U02GoldenDeskDark {...sharedProps} />;
}
