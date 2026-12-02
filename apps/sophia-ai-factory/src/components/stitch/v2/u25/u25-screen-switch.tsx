'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import {
  buildU25Content,
  type U25Locale,
  type U25ProgramStats,
} from './u25-contract';
import { U25GoldenDeskDark } from './u25-golden-desk-dark';
import { U25GoldenDeskLight } from './u25-golden-desk-light';
import { U25GoldenMobDark } from './u25-golden-mob-dark';
import { U25GoldenMobLight } from './u25-golden-mob-light';

export interface U25ScreenSwitchProps {
  locale: U25Locale;
  stats: U25ProgramStats;
  enrollmentSlot: ReactNode;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function U25ScreenSwitch({
  locale,
  stats,
  enrollmentSlot,
  initialIsMobile = false,
}: U25ScreenSwitchProps) {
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

  const content = buildU25Content(locale, stats);
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    enrollmentSlot,
  };

  if (isMobile && isLight) {
    return <U25GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <U25GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <U25GoldenDeskLight {...variantProps} />;
  }

  return <U25GoldenDeskDark {...variantProps} />;
}
