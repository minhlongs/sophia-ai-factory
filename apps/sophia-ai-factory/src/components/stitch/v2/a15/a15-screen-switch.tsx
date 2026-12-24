'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import { buildA15Content, type A15Locale, type A15Telemetry } from './a15-contract';
import { A15GoldenDeskDark } from './a15-golden-desk-dark';
import { A15GoldenDeskLight } from './a15-golden-desk-light';
import { A15GoldenMobDark } from './a15-golden-mob-dark';
import { A15GoldenMobLight } from './a15-golden-mob-light';

export interface A15ScreenSwitchProps {
  locale: A15Locale;
  telemetry: A15Telemetry;
  queueSlot: ReactNode;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function A15ScreenSwitch({
  locale,
  telemetry,
  queueSlot,
  initialIsMobile = false,
}: A15ScreenSwitchProps) {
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

  const content = buildA15Content(locale);
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    telemetry,
    queueSlot,
  };

  if (isMobile && isLight) {
    return <A15GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <A15GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <A15GoldenDeskLight {...variantProps} />;
  }

  return <A15GoldenDeskDark {...variantProps} />;
}
