'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import {
  buildU22Content,
  type U22Locale,
  type U22ScheduledJobSummary,
} from './u22-contract';
import { U22GoldenDeskDark } from './u22-golden-desk-dark';
import { U22GoldenDeskLight } from './u22-golden-desk-light';
import { U22GoldenMobDark } from './u22-golden-mob-dark';
import { U22GoldenMobLight } from './u22-golden-mob-light';

export interface U22ScreenSwitchProps {
  locale: U22Locale;
  jobs: readonly U22ScheduledJobSummary[];
  nowMs: number;
  scheduleSlot: ReactNode;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function U22ScreenSwitch({
  locale,
  jobs,
  nowMs,
  scheduleSlot,
  initialIsMobile = false,
}: U22ScreenSwitchProps) {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(initialIsMobile);

  useEffect(() => {
    setMounted(true);
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }
    const mq = window.matchMedia(MOBILE_MEDIA_QUERY);
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const content = buildU22Content(locale, jobs, nowMs);
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    scheduleSlot,
  };

  if (isMobile && isLight) {
    return <U22GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <U22GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <U22GoldenDeskLight {...variantProps} />;
  }

  return <U22GoldenDeskDark {...variantProps} />;
}
