'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import { buildU13Content, type U13Locale, type U13Metrics } from './u13-contract';
import { U13GoldenDeskDark } from './u13-golden-desk-dark';
import { U13GoldenDeskLight } from './u13-golden-desk-light';
import { U13GoldenMobDark } from './u13-golden-mob-dark';
import { U13GoldenMobLight } from './u13-golden-mob-light';

export interface U13ScreenSwitchProps {
  locale: U13Locale;
  title: string;
  subtitle: string;
  channelConfigsLabel: string;
  channelConfigsCountText: string;
  metrics: U13Metrics;
  triggerSlot: ReactNode;
  strategyHistorySlot: ReactNode;
  initialIsMobile?: boolean;
  embeddedInShell?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function U13ScreenSwitch({
  locale,
  title,
  subtitle,
  channelConfigsLabel,
  channelConfigsCountText,
  metrics,
  triggerSlot,
  strategyHistorySlot,
  initialIsMobile = false,
  embeddedInShell = false,
}: U13ScreenSwitchProps) {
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

  const content = buildU13Content(locale);
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    title,
    subtitle,
    channelConfigsLabel,
    channelConfigsCountText,
    metrics,
    triggerSlot,
    strategyHistorySlot,
    embeddedInShell,
  };

  if (isMobile && isLight) {
    return <U13GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <U13GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <U13GoldenDeskLight {...variantProps} />;
  }

  return <U13GoldenDeskDark {...variantProps} />;
}
