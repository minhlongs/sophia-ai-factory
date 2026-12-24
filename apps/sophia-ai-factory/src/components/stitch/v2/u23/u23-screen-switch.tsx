'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import {
  buildU23Content,
  type U23Locale,
  type U23QueueJobSummary,
} from './u23-contract';
import { U23GoldenDeskDark } from './u23-golden-desk-dark';
import { U23GoldenDeskLight } from './u23-golden-desk-light';
import { U23GoldenMobDark } from './u23-golden-mob-dark';
import { U23GoldenMobLight } from './u23-golden-mob-light';

export interface U23ScreenSwitchProps {
  locale: U23Locale;
  title?: string;
  subtitle?: string;
  jobs: readonly U23QueueJobSummary[];
  activeChannelCount: number;
  showApprovalBanner: boolean;
  nowMs: number;
  queueSlot: ReactNode;
  initialIsMobile?: boolean;
  embeddedInShell?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function U23ScreenSwitch({
  locale,
  title,
  subtitle,
  jobs,
  activeChannelCount,
  showApprovalBanner,
  nowMs,
  queueSlot,
  initialIsMobile = false,
  embeddedInShell = false,
}: U23ScreenSwitchProps) {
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

  const content = buildU23Content(locale, jobs, {
    activeChannelCount,
    showApprovalBanner,
    nowMs,
    title,
    subtitle,
  });
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    queueSlot,
    embeddedInShell,
  };

  if (isMobile && isLight) {
    return <U23GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <U23GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <U23GoldenDeskLight {...variantProps} />;
  }

  return <U23GoldenDeskDark {...variantProps} />;
}
