'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import {
  buildU09Content,
  type U09Locale,
  type U09TelemetryStats,
} from './u09-contract';
import { U09GoldenDeskDark } from './u09-golden-desk-dark';
import { U09GoldenDeskLight } from './u09-golden-desk-light';
import { U09GoldenMobDark } from './u09-golden-mob-dark';
import { U09GoldenMobLight } from './u09-golden-mob-light';

export interface U09ScreenSwitchProps {
  locale: U09Locale;
  title: string;
  subtitle: string;
  stats: U09TelemetryStats;
  cockpitSlot: ReactNode;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function U09ScreenSwitch({
  locale,
  title,
  subtitle,
  stats,
  cockpitSlot,
  initialIsMobile = false,
}: U09ScreenSwitchProps) {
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

  const content = buildU09Content(locale, stats);
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    title,
    subtitle,
    cockpitSlot,
  };

  if (isMobile && isLight) {
    return <U09GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <U09GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <U09GoldenDeskLight {...variantProps} />;
  }

  return <U09GoldenDeskDark {...variantProps} />;
}
