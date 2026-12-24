'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import {
  buildU29Content,
  type U29CheckoutSummary,
  type U29Locale,
} from './u29-contract';
import { U29GoldenDeskDark } from './u29-golden-desk-dark';
import { U29GoldenDeskLight } from './u29-golden-desk-light';
import { U29GoldenMobDark } from './u29-golden-mob-dark';
import { U29GoldenMobLight } from './u29-golden-mob-light';

export interface U29ScreenSwitchProps {
  locale: U29Locale;
  summary: U29CheckoutSummary;
  checkoutSlot: ReactNode;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function U29ScreenSwitch({
  locale,
  summary,
  checkoutSlot,
  initialIsMobile = false,
}: U29ScreenSwitchProps) {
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

  const content = buildU29Content(locale, summary);
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    checkoutSlot,
  };

  if (isMobile && isLight) {
    return <U29GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <U29GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <U29GoldenDeskLight {...variantProps} />;
  }

  return <U29GoldenDeskDark {...variantProps} />;
}
