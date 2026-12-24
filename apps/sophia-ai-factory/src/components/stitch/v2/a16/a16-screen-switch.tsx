'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import { buildA16Content, type A16Locale, type A16Telemetry } from './a16-contract';
import { A16GoldenDeskDark } from './a16-golden-desk-dark';
import { A16GoldenDeskLight } from './a16-golden-desk-light';
import { A16GoldenMobDark } from './a16-golden-mob-dark';
import { A16GoldenMobLight } from './a16-golden-mob-light';

export interface A16ScreenSwitchProps {
  locale: A16Locale;
  telemetry: A16Telemetry;
  dealsSlot: ReactNode;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function A16ScreenSwitch({
  locale,
  telemetry,
  dealsSlot,
  initialIsMobile = false,
}: A16ScreenSwitchProps) {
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

  const content = buildA16Content(locale);
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    telemetry,
    dealsSlot,
  };

  if (isMobile && isLight) {
    return <A16GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <A16GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <A16GoldenDeskLight {...variantProps} />;
  }

  return <A16GoldenDeskDark {...variantProps} />;
}
