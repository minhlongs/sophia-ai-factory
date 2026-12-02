'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import { buildA06Content, type A06Locale, type A06Telemetry } from './a06-contract';
import { A06GoldenDeskDark } from './a06-golden-desk-dark';
import { A06GoldenDeskLight } from './a06-golden-desk-light';
import { A06GoldenMobDark } from './a06-golden-mob-dark';
import { A06GoldenMobLight } from './a06-golden-mob-light';

export interface A06ScreenSwitchProps {
  locale: A06Locale;
  telemetry: A06Telemetry;
  rotationConsoleSlot: ReactNode;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function A06ScreenSwitch({
  locale,
  telemetry,
  rotationConsoleSlot,
  initialIsMobile = false,
}: A06ScreenSwitchProps) {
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

  const content = buildA06Content(locale);
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    telemetry,
    rotationConsoleSlot,
  };

  if (isMobile && isLight) {
    return <A06GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <A06GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <A06GoldenDeskLight {...variantProps} />;
  }

  return <A06GoldenDeskDark {...variantProps} />;
}
