'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import { buildU03Content, type U03Locale } from './u03-contract';
import { U03GoldenDeskDark } from './u03-golden-desk-dark';
import { U03GoldenDeskLight } from './u03-golden-desk-light';
import { U03GoldenMobDark } from './u03-golden-mob-dark';
import { U03GoldenMobLight } from './u03-golden-mob-light';

export interface U03ScreenSwitchProps {
  locale: U03Locale;
  title: string;
  subtitle: string;
  wizardSlot: ReactNode;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function U03ScreenSwitch({
  locale,
  title,
  subtitle,
  wizardSlot,
  initialIsMobile = false,
}: U03ScreenSwitchProps) {
  const { resolvedTheme } = useTheme();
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

  const content = buildU03Content(locale);
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    title,
    subtitle,
    wizardSlot,
  };

  if (isMobile && isLight) {
    return <U03GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <U03GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <U03GoldenDeskLight {...variantProps} />;
  }

  return <U03GoldenDeskDark {...variantProps} />;
}
