'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import {
  buildU20Content,
  type U20Locale,
  type U20TelemetryStats,
} from './u20-contract';
import { U20GoldenDeskDark } from './u20-golden-desk-dark';
import { U20GoldenDeskLight } from './u20-golden-desk-light';
import { U20GoldenMobDark } from './u20-golden-mob-dark';
import { U20GoldenMobLight } from './u20-golden-mob-light';

export interface U20ScreenSwitchProps {
  locale: U20Locale;
  stats: U20TelemetryStats;
  provenanceSlot: ReactNode;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function U20ScreenSwitch({
  locale,
  stats,
  provenanceSlot,
  initialIsMobile = false,
}: U20ScreenSwitchProps) {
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

  const content = buildU20Content(locale, stats);
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    provenanceSlot,
  };

  if (isMobile && isLight) {
    return <U20GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <U20GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <U20GoldenDeskLight {...variantProps} />;
  }

  return <U20GoldenDeskDark {...variantProps} />;
}
