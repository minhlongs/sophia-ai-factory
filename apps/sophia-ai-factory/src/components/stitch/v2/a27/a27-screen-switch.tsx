'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import { buildA27Content, type A27Locale, type A27Telemetry } from './a27-contract';
import { A27GoldenDeskDark } from './a27-golden-desk-dark';
import { A27GoldenDeskLight } from './a27-golden-desk-light';
import { A27GoldenMobDark } from './a27-golden-mob-dark';
import { A27GoldenMobLight } from './a27-golden-mob-light';

export interface A27ScreenSwitchProps {
  locale: A27Locale;
  telemetry: A27Telemetry;
  consoleSlot: ReactNode;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function A27ScreenSwitch({
  locale,
  telemetry,
  consoleSlot,
  initialIsMobile = false,
}: A27ScreenSwitchProps) {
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

  const content = buildA27Content(locale);
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    telemetry,
    consoleSlot,
  };

  if (isMobile && isLight) {
    return <A27GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <A27GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <A27GoldenDeskLight {...variantProps} />;
  }

  return <A27GoldenDeskDark {...variantProps} />;
}
