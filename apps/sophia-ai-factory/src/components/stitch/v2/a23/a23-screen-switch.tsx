'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import { buildA23Content, type A23Locale, type A23Telemetry } from './a23-contract';
import { A23GoldenDeskDark } from './a23-golden-desk-dark';
import { A23GoldenDeskLight } from './a23-golden-desk-light';
import { A23GoldenMobDark } from './a23-golden-mob-dark';
import { A23GoldenMobLight } from './a23-golden-mob-light';

export interface A23ScreenSwitchProps {
  locale: A23Locale;
  telemetry: A23Telemetry;
  monitoringSlot: ReactNode;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function A23ScreenSwitch({
  locale,
  telemetry,
  monitoringSlot,
  initialIsMobile = false,
}: A23ScreenSwitchProps) {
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

  const content = buildA23Content(locale);
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    telemetry,
    monitoringSlot,
  };

  if (isMobile && isLight) {
    return <A23GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <A23GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <A23GoldenDeskLight {...variantProps} />;
  }

  return <A23GoldenDeskDark {...variantProps} />;
}
