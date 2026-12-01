'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import {
  buildU21Content,
  type U21JobRecord,
  type U21Locale,
} from './u21-contract';
import { U21GoldenDeskDark } from './u21-golden-desk-dark';
import { U21GoldenDeskLight } from './u21-golden-desk-light';
import { U21GoldenMobDark } from './u21-golden-mob-dark';
import { U21GoldenMobLight } from './u21-golden-mob-light';

export interface U21ScreenSwitchProps {
  locale: U21Locale;
  jobs: readonly U21JobRecord[];
  workflowSlot: ReactNode;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function U21ScreenSwitch({
  locale,
  jobs,
  workflowSlot,
  initialIsMobile = false,
}: U21ScreenSwitchProps) {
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

  const content = buildU21Content(locale, jobs);
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    workflowSlot,
  };

  if (isMobile && isLight) {
    return <U21GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <U21GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <U21GoldenDeskLight {...variantProps} />;
  }

  return <U21GoldenDeskDark {...variantProps} />;
}
