'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import {
  buildA01Content,
  type A01Locale,
  type A01RecentSignup,
  type A01Telemetry,
} from './a01-contract';
import { A01GoldenDeskDark } from './a01-golden-desk-dark';
import { A01GoldenDeskLight } from './a01-golden-desk-light';
import { A01GoldenMobDark } from './a01-golden-mob-dark';
import { A01GoldenMobLight } from './a01-golden-mob-light';

export interface A01ScreenSwitchProps {
  locale: A01Locale;
  telemetry: A01Telemetry;
  recentSignups: readonly A01RecentSignup[];
  signupsLoadFailed: boolean;
  overviewSlot?: ReactNode;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function A01ScreenSwitch({
  locale,
  telemetry,
  recentSignups,
  signupsLoadFailed,
  overviewSlot,
  initialIsMobile = false,
}: A01ScreenSwitchProps) {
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

  const content = buildA01Content(locale);
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    telemetry,
    recentSignups,
    signupsLoadFailed,
    overviewSlot,
  };

  if (isMobile && isLight) {
    return <A01GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <A01GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <A01GoldenDeskLight {...variantProps} />;
  }

  return <A01GoldenDeskDark {...variantProps} />;
}
