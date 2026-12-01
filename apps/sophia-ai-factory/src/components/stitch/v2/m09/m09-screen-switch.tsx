'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import { usePathname, useRouter } from '@/navigation';
import { buildM09Content, type M09Locale } from './m09-contract';
import { M09GoldenDeskDark } from './m09-golden-desk-dark';
import { M09GoldenDeskLight } from './m09-golden-desk-light';
import { M09GoldenMobDark } from './m09-golden-mob-dark';
import { M09GoldenMobLight } from './m09-golden-mob-light';

interface M09ScreenSwitchProps {
  locale: M09Locale;
  eyebrow?: string;
  interactiveGuideSlot: ReactNode;
  aeoSlot: ReactNode;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function M09ScreenSwitch({
  locale,
  eyebrow,
  interactiveGuideSlot,
  aeoSlot,
  initialIsMobile = false,
}: M09ScreenSwitchProps) {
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

  const content = buildM09Content(locale, eyebrow);
  const isLight = mounted && resolvedTheme === 'light';

  const handleSwitchLocale = (next: M09Locale) => {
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
    interactiveGuideSlot,
    aeoSlot,
    onSwitchLocale: handleSwitchLocale,
    onToggleTheme: handleToggleTheme,
  };

  if (isMobile && isLight) {
    return <M09GoldenMobLight {...sharedProps} />;
  }

  if (isMobile) {
    return <M09GoldenMobDark {...sharedProps} />;
  }

  if (isLight) {
    return <M09GoldenDeskLight {...sharedProps} />;
  }

  return <M09GoldenDeskDark {...sharedProps} />;
}
