'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import { usePathname, useRouter } from '@/navigation';
import { buildM04Content, type M04Locale } from './m04-contract';
import { M04GoldenDeskDark } from './m04-golden-desk-dark';
import { M04GoldenDeskLight } from './m04-golden-desk-light';
import { M04GoldenMobDark } from './m04-golden-mob-dark';
import { M04GoldenMobLight } from './m04-golden-mob-light';

interface M04ScreenSwitchProps {
  locale: M04Locale;
  directorySlot: ReactNode;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function M04ScreenSwitch({ locale, directorySlot }: M04ScreenSwitchProps) {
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

  const content = buildM04Content(locale);
  const isLight = mounted && resolvedTheme === 'light';

  const handleSwitchLocale = (next: M04Locale) => {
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
      <M04GoldenMobLight
        content={content}
        directorySlot={directorySlot}
        onSwitchLocale={handleSwitchLocale}
        onToggleTheme={handleToggleTheme}
      />
    );
  }

  if (isMobile) {
    return (
      <M04GoldenMobDark
        content={content}
        directorySlot={directorySlot}
        onSwitchLocale={handleSwitchLocale}
        onToggleTheme={handleToggleTheme}
      />
    );
  }

  if (isLight) {
    return (
      <M04GoldenDeskLight
        content={content}
        directorySlot={directorySlot}
        onSwitchLocale={handleSwitchLocale}
        onToggleTheme={handleToggleTheme}
      />
    );
  }

  return (
    <M04GoldenDeskDark
      content={content}
      directorySlot={directorySlot}
      onSwitchLocale={handleSwitchLocale}
      onToggleTheme={handleToggleTheme}
    />
  );
}
