'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import { usePathname, useRouter } from '@/navigation';
import { buildM01Content, type M01Locale } from './m01-contract';
import { M01GoldenDeskDark } from './m01-golden-desk-dark';
import { M01GoldenDeskLight } from './m01-golden-desk-light';
import { M01GoldenMobDark } from './m01-golden-mob-dark';
import { M01GoldenMobLight } from './m01-golden-mob-light';

interface M01ScreenSwitchProps {
  locale: M01Locale;
  vnRailsEnabled?: boolean;
  initialIsMobile?: boolean;
  beforeFooterSlot?: ReactNode;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function M01ScreenSwitch({
  locale,
  vnRailsEnabled = false,
  initialIsMobile = false,
  beforeFooterSlot,
}: M01ScreenSwitchProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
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

  const content = buildM01Content(locale, vnRailsEnabled);
  const isLight = mounted && resolvedTheme === 'light';

  const handleSwitchLocale = (next: M01Locale) => {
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
      <M01GoldenMobLight
        beforeFooterSlot={beforeFooterSlot}
        content={content}
        onSwitchLocale={handleSwitchLocale}
        onToggleTheme={handleToggleTheme}
      />
    );
  }

  if (isMobile) {
    return (
      <M01GoldenMobDark
        beforeFooterSlot={beforeFooterSlot}
        content={content}
        onSwitchLocale={handleSwitchLocale}
        onToggleTheme={handleToggleTheme}
      />
    );
  }

  if (isLight) {
    return (
      <M01GoldenDeskLight
        beforeFooterSlot={beforeFooterSlot}
        content={content}
        onSwitchLocale={handleSwitchLocale}
        onToggleTheme={handleToggleTheme}
      />
    );
  }

  return (
    <M01GoldenDeskDark
      beforeFooterSlot={beforeFooterSlot}
      content={content}
      onSwitchLocale={handleSwitchLocale}
      onToggleTheme={handleToggleTheme}
    />
  );
}
