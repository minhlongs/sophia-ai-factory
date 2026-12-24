'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import { buildA14Content, type A14Locale, type A14Telemetry } from './a14-contract';
import { A14GoldenDeskDark } from './a14-golden-desk-dark';
import { A14GoldenDeskLight } from './a14-golden-desk-light';
import { A14GoldenMobDark } from './a14-golden-mob-dark';
import { A14GoldenMobLight } from './a14-golden-mob-light';

export interface A14ScreenSwitchProps {
  locale: A14Locale;
  telemetry: A14Telemetry;
  dashboardSlot: ReactNode;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function A14ScreenSwitch({
  locale,
  telemetry,
  dashboardSlot,
  initialIsMobile = false,
}: A14ScreenSwitchProps) {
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

  const content = buildA14Content(locale);
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    telemetry,
    dashboardSlot,
  };

  if (isMobile && isLight) {
    return <A14GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <A14GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <A14GoldenDeskLight {...variantProps} />;
  }

  return <A14GoldenDeskDark {...variantProps} />;
}
