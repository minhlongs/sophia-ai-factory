'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import { usePathname, useRouter } from '@/navigation';
import { buildM02Content, type M02Locale } from './m02-contract';
import { M02GoldenDeskDark } from './m02-golden-desk-dark';
import { M02GoldenDeskLight } from './m02-golden-desk-light';
import { M02GoldenMobDark } from './m02-golden-mob-dark';
import { M02GoldenMobLight } from './m02-golden-mob-light';

interface M02ScreenSwitchProps {
  locale: M02Locale;
  beforeFooterSlot?: ReactNode;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function M02ScreenSwitch({ locale, beforeFooterSlot }: M02ScreenSwitchProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    setMounted(true);
    const mq = window.matchMedia(MOBILE_MEDIA_QUERY);
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const content = buildM02Content(locale);
  const isLight = mounted && resolvedTheme === 'light';

  const handleSwitchLocale = (next: M02Locale) => {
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
      <M02GoldenMobLight
        beforeFooterSlot={beforeFooterSlot}
        content={content}
        onSwitchLocale={handleSwitchLocale}
        onToggleTheme={handleToggleTheme}
      />
    );
  }

  if (isMobile) {
    return (
      <M02GoldenMobDark
        beforeFooterSlot={beforeFooterSlot}
        content={content}
        onSwitchLocale={handleSwitchLocale}
        onToggleTheme={handleToggleTheme}
      />
    );
  }

  if (isLight) {
    return (
      <M02GoldenDeskLight
        beforeFooterSlot={beforeFooterSlot}
        content={content}
        onSwitchLocale={handleSwitchLocale}
        onToggleTheme={handleToggleTheme}
      />
    );
  }

  return (
    <M02GoldenDeskDark
      beforeFooterSlot={beforeFooterSlot}
      content={content}
      onSwitchLocale={handleSwitchLocale}
      onToggleTheme={handleToggleTheme}
    />
  );
}
