'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import {
  buildU28Content,
  type U28ChannelSummary,
  type U28Locale,
  type U28Metrics,
} from './u28-contract';
import { U28GoldenDeskDark } from './u28-golden-desk-dark';
import { U28GoldenDeskLight } from './u28-golden-desk-light';
import { U28GoldenMobDark } from './u28-golden-mob-dark';
import { U28GoldenMobLight } from './u28-golden-mob-light';

export interface U28ScreenSwitchProps {
  locale: U28Locale;
  title: string;
  subtitle: string;
  metrics: U28Metrics;
  topChannels: readonly U28ChannelSummary[];
  summaryCardsSlot: ReactNode;
  channelTableSlot: ReactNode;
  userName?: string;
  initialIsMobile?: boolean;
  embeddedInShell?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function U28ScreenSwitch({
  locale,
  title,
  subtitle,
  metrics,
  topChannels,
  summaryCardsSlot,
  channelTableSlot,
  userName,
  initialIsMobile = false,
  embeddedInShell = false,
}: U28ScreenSwitchProps) {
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

  const content = buildU28Content(locale);
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    title,
    subtitle,
    metrics,
    topChannels,
    summaryCardsSlot,
    channelTableSlot,
    userName,
    embeddedInShell,
  };

  if (isMobile && isLight) {
    return <U28GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <U28GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <U28GoldenDeskLight {...variantProps} />;
  }

  return <U28GoldenDeskDark {...variantProps} />;
}
