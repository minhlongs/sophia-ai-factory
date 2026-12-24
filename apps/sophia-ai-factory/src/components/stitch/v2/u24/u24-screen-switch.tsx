'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import type { ChannelCardData } from '@/components/social-publisher/channel-credentials-grid';
import {
  buildU24Content,
  type U24DraftSummary,
  type U24Locale,
} from './u24-contract';
import { U24GoldenDeskDark } from './u24-golden-desk-dark';
import { U24GoldenDeskLight } from './u24-golden-desk-light';
import { U24GoldenMobDark } from './u24-golden-mob-dark';
import { U24GoldenMobLight } from './u24-golden-mob-light';

export interface U24ScreenSwitchProps {
  locale: U24Locale;
  channels: readonly ChannelCardData[];
  drafts: readonly U24DraftSummary[];
  publisherSlot: ReactNode;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function U24ScreenSwitch({
  locale,
  channels,
  drafts,
  publisherSlot,
  initialIsMobile = false,
}: U24ScreenSwitchProps) {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(initialIsMobile);

  useEffect(() => {
    setMounted(true);
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }
    const mq = window.matchMedia(MOBILE_MEDIA_QUERY);
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const content = buildU24Content(locale, channels, drafts);
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    publisherSlot,
  };

  if (isMobile && isLight) {
    return <U24GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <U24GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <U24GoldenDeskLight {...variantProps} />;
  }

  return <U24GoldenDeskDark {...variantProps} />;
}
