'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import { buildA10Content, type A10Locale, type A10Telemetry } from './a10-contract';
import { A10GoldenDeskDark } from './a10-golden-desk-dark';
import { A10GoldenDeskLight } from './a10-golden-desk-light';
import { A10GoldenMobDark } from './a10-golden-mob-dark';
import { A10GoldenMobLight } from './a10-golden-mob-light';

export interface A10ScreenSwitchProps {
  locale: A10Locale;
  telemetry: A10Telemetry;
  managerSlot: ReactNode;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function A10ScreenSwitch({
  locale,
  telemetry,
  managerSlot,
  initialIsMobile = false,
}: A10ScreenSwitchProps) {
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

  const content = buildA10Content(locale);
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    telemetry,
    managerSlot,
  };

  if (isMobile && isLight) {
    return <A10GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <A10GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <A10GoldenDeskLight {...variantProps} />;
  }

  return <A10GoldenDeskDark {...variantProps} />;
}
