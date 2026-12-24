'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import { buildU16Content, type U16Locale, type U16Metrics } from './u16-contract';
import { U16GoldenDeskDark } from './u16-golden-desk-dark';
import { U16GoldenDeskLight } from './u16-golden-desk-light';
import { U16GoldenMobDark } from './u16-golden-mob-dark';
import { U16GoldenMobLight } from './u16-golden-mob-light';

export interface U16ScreenSwitchProps {
  locale: U16Locale;
  title: string;
  subtitle: string;
  scriptListSlot: ReactNode;
  scriptViewerSlot: ReactNode;
  metrics: U16Metrics;
  initialIsMobile?: boolean;
  embeddedInShell?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function U16ScreenSwitch({
  locale,
  title,
  subtitle,
  scriptListSlot,
  scriptViewerSlot,
  metrics,
  initialIsMobile = false,
  embeddedInShell = false,
}: U16ScreenSwitchProps) {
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

  const content = buildU16Content(locale);
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    title,
    subtitle,
    scriptListSlot,
    scriptViewerSlot,
    metrics,
    embeddedInShell,
  };

  if (isMobile && isLight) {
    return <U16GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <U16GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <U16GoldenDeskLight {...variantProps} />;
  }

  return <U16GoldenDeskDark {...variantProps} />;
}
