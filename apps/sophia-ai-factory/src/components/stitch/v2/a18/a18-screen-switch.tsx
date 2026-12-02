'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import { buildA18Content, type A18Locale, type A18Telemetry } from './a18-contract';
import { A18GoldenDeskDark } from './a18-golden-desk-dark';
import { A18GoldenDeskLight } from './a18-golden-desk-light';
import { A18GoldenMobDark } from './a18-golden-mob-dark';
import { A18GoldenMobLight } from './a18-golden-mob-light';

export interface A18ScreenSwitchProps {
  locale: A18Locale;
  telemetry: A18Telemetry;
  dashboardSlot: ReactNode;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function A18ScreenSwitch({
  locale,
  telemetry,
  dashboardSlot,
  initialIsMobile = false,
}: A18ScreenSwitchProps) {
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

  const content = buildA18Content(locale);
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    telemetry,
    dashboardSlot,
  };

  if (isMobile && isLight) {
    return <A18GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <A18GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <A18GoldenDeskLight {...variantProps} />;
  }

  return <A18GoldenDeskDark {...variantProps} />;
}
