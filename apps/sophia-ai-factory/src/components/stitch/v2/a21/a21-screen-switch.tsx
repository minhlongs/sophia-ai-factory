'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import { buildA21Content, type A21Locale, type A21Telemetry } from './a21-contract';
import { A21GoldenDeskDark } from './a21-golden-desk-dark';
import { A21GoldenDeskLight } from './a21-golden-desk-light';
import { A21GoldenMobDark } from './a21-golden-mob-dark';
import { A21GoldenMobLight } from './a21-golden-mob-light';

export interface A21ScreenSwitchProps {
  locale: A21Locale;
  telemetry: A21Telemetry;
  explorerSlot: ReactNode;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function A21ScreenSwitch({
  locale,
  telemetry,
  explorerSlot,
  initialIsMobile = false,
}: A21ScreenSwitchProps) {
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

  const content = buildA21Content(locale);
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    telemetry,
    explorerSlot,
  };

  if (isMobile && isLight) {
    return <A21GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <A21GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <A21GoldenDeskLight {...variantProps} />;
  }

  return <A21GoldenDeskDark {...variantProps} />;
}
