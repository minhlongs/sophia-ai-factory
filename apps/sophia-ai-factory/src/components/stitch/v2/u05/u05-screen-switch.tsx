'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import { buildU05Content, type U05Locale } from './u05-contract';
import { U05GoldenDeskDark } from './u05-golden-desk-dark';
import { U05GoldenDeskLight } from './u05-golden-desk-light';
import { U05GoldenMobDark } from './u05-golden-mob-dark';
import { U05GoldenMobLight } from './u05-golden-mob-light';

export interface U05ScreenSwitchProps {
  locale: U05Locale;
  title: string;
  subtitle: string;
  backToDashboardLabel: string;
  isPilot: boolean;
  journeySlot: ReactNode;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function U05ScreenSwitch({
  locale,
  title,
  subtitle,
  backToDashboardLabel,
  isPilot,
  journeySlot,
  initialIsMobile = false,
}: U05ScreenSwitchProps) {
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

  const content = buildU05Content(locale);
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    title,
    subtitle,
    backToDashboardLabel,
    isPilot,
    journeySlot,
  };

  if (isMobile && isLight) {
    return <U05GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <U05GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <U05GoldenDeskLight {...variantProps} />;
  }

  return <U05GoldenDeskDark {...variantProps} />;
}
