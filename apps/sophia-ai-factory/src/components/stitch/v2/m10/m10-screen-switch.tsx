'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { usePathname, useRouter } from '@/navigation';
import { buildM10Content, type M10Locale } from './m10-contract';
import { M10GoldenDeskDark } from './m10-golden-desk-dark';
import { M10GoldenDeskLight } from './m10-golden-desk-light';
import { M10GoldenMobDark } from './m10-golden-mob-dark';
import { M10GoldenMobLight } from './m10-golden-mob-light';

interface M10ScreenSwitchProps {
  locale: M10Locale;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function M10ScreenSwitch({
  locale,
  initialIsMobile = false,
}: M10ScreenSwitchProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(initialIsMobile);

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

  const content = buildM10Content(locale);
  const isLight = mounted && resolvedTheme === 'light';

  const handleSwitchLocale = (next: M10Locale) => {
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
    onSwitchLocale: handleSwitchLocale,
    onToggleTheme: handleToggleTheme,
  };

  if (isMobile && isLight) {
    return <M10GoldenMobLight {...sharedProps} />;
  }

  if (isMobile) {
    return <M10GoldenMobDark {...sharedProps} />;
  }

  if (isLight) {
    return <M10GoldenDeskLight {...sharedProps} />;
  }

  return <M10GoldenDeskDark {...sharedProps} />;
}
