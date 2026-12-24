'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import { usePathname, useRouter } from '@/navigation';
import { buildM03Content, type M03Locale, type M03NicheItem } from './m03-contract';
import { M03GoldenDeskDark } from './m03-golden-desk-dark';
import { M03GoldenDeskLight } from './m03-golden-desk-light';
import { M03GoldenMobDark } from './m03-golden-mob-dark';
import { M03GoldenMobLight } from './m03-golden-mob-light';

interface M03ScreenSwitchProps {
  locale: M03Locale;
  niches: readonly M03NicheItem[];
  beforeFooterSlot?: ReactNode;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function M03ScreenSwitch({ locale, niches, beforeFooterSlot }: M03ScreenSwitchProps) {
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

  const content = buildM03Content(locale, niches.length);
  const isLight = mounted && resolvedTheme === 'light';

  const handleSwitchLocale = (next: M03Locale) => {
    if (next === locale) return;
    const search = typeof window !== 'undefined' ? window.location.search : '';
    const hash = typeof window !== 'undefined' ? window.location.hash : '';
    router.replace(`${pathname}${search}${hash}`, { locale: next });
  };

  const handleToggleTheme = () => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  if (isMobile) {
    if (isLight) {
      return (
        <M03GoldenMobLight
          beforeFooterSlot={beforeFooterSlot}
          content={content}
          niches={niches}
          onSwitchLocale={handleSwitchLocale}
          onToggleTheme={handleToggleTheme}
        />
      );
    }

    return (
      <M03GoldenMobDark
        beforeFooterSlot={beforeFooterSlot}
        content={content}
        niches={niches}
        onSwitchLocale={handleSwitchLocale}
        onToggleTheme={handleToggleTheme}
      />
    );
  }

  if (isLight) {
    return (
      <M03GoldenDeskLight
        beforeFooterSlot={beforeFooterSlot}
        content={content}
        niches={niches}
        onSwitchLocale={handleSwitchLocale}
        onToggleTheme={handleToggleTheme}
      />
    );
  }

  return (
    <M03GoldenDeskDark
      beforeFooterSlot={beforeFooterSlot}
      content={content}
      niches={niches}
      onSwitchLocale={handleSwitchLocale}
      onToggleTheme={handleToggleTheme}
    />
  );
}
