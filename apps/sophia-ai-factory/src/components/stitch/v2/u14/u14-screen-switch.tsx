'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import {
  buildU14Content,
  type U14FormatBreakdownItem,
  type U14Locale,
  type U14Metrics,
  type U14UpcomingItem,
} from './u14-contract';
import { U14GoldenDeskDark } from './u14-golden-desk-dark';
import { U14GoldenDeskLight } from './u14-golden-desk-light';
import { U14GoldenMobDark } from './u14-golden-mob-dark';
import { U14GoldenMobLight } from './u14-golden-mob-light';

export interface U14ScreenSwitchProps {
  locale: U14Locale;
  title: string;
  subtitle: string;
  currentMonthLabel: string;
  metrics: U14Metrics;
  formatBreakdown: readonly U14FormatBreakdownItem[];
  upcomingEntries: readonly U14UpcomingItem[];
  calendarGridSlot: ReactNode;
  initialIsMobile?: boolean;
  embeddedInShell?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function U14ScreenSwitch({
  locale,
  title,
  subtitle,
  currentMonthLabel,
  metrics,
  formatBreakdown,
  upcomingEntries,
  calendarGridSlot,
  initialIsMobile = false,
  embeddedInShell = false,
}: U14ScreenSwitchProps) {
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

  const content = buildU14Content(locale);
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    title,
    subtitle,
    currentMonthLabel,
    metrics,
    formatBreakdown,
    upcomingEntries,
    calendarGridSlot,
    embeddedInShell,
  };

  if (isMobile && isLight) {
    return <U14GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <U14GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <U14GoldenDeskLight {...variantProps} />;
  }

  return <U14GoldenDeskDark {...variantProps} />;
}
