'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import { buildA19Content, type A19Locale, type A19Telemetry } from './a19-contract';
import { A19GoldenDeskDark } from './a19-golden-desk-dark';
import { A19GoldenDeskLight } from './a19-golden-desk-light';
import { A19GoldenMobDark } from './a19-golden-mob-dark';
import { A19GoldenMobLight } from './a19-golden-mob-light';

export interface A19ScreenSwitchProps {
  locale: A19Locale;
  telemetry: A19Telemetry;
  consoleSlot: ReactNode;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function A19ScreenSwitch({
  locale,
  telemetry,
  consoleSlot,
  initialIsMobile = false,
}: A19ScreenSwitchProps) {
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

  const content = buildA19Content(locale);
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    telemetry,
    consoleSlot,
  };

  if (isMobile && isLight) {
    return <A19GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <A19GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <A19GoldenDeskLight {...variantProps} />;
  }

  return <A19GoldenDeskDark {...variantProps} />;
}
