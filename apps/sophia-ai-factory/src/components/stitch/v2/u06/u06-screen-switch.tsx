'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import { useLocale } from 'next-intl';
import type { DashboardData } from '@/forest/dashboard/types';
import type { SystemReadiness } from '@/tree/readiness/readiness-checker';
import { buildU06Content, type U06Locale, type U06UserSummary } from './u06-contract';
import { U06GoldenDeskDark } from './u06-golden-desk-dark';
import { U06GoldenDeskLight } from './u06-golden-desk-light';
import { U06GoldenMobDark } from './u06-golden-mob-dark';
import { U06GoldenMobLight } from './u06-golden-mob-light';

export interface U06ScreenSwitchProps {
  locale?: U06Locale;
  initialData?: DashboardData;
  loadFailed?: boolean;
  readiness?: SystemReadiness | null;
  user?: U06UserSummary | null;
  userName?: string | null;
  dashboardSlot?: ReactNode;
  isAuthenticated: boolean;
  initialIsMobile?: boolean;
  embeddedInShell?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function U06ScreenSwitch({
  locale,
  initialData,
  loadFailed = false,
  readiness = null,
  user = null,
  userName = null,
  isAuthenticated,
  initialIsMobile = false,
  embeddedInShell = false,
}: U06ScreenSwitchProps) {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(initialIsMobile);

  let detectedLocale: U06Locale = locale ?? 'vi';
  try {
    const rawLocale = useLocale();
    if (!locale) {
      detectedLocale = rawLocale === 'en' ? 'en' : 'vi';
    }
  } catch {
    detectedLocale = locale ?? 'vi';
  }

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

  const content = buildU06Content(detectedLocale);
  const isLight = mounted && resolvedTheme === 'light';

  const resolvedUser: U06UserSummary | null =
    user ?? (userName ? { name: userName, email: userName, tier: readiness?.tier ?? 'BASIC' } : null);

  const variantProps = {
    content,
    initialData,
    loadFailed,
    readiness,
    user: resolvedUser,
    isAuthenticated,
    embeddedInShell,
  };

  if (isMobile && isLight) {
    return <U06GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <U06GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <U06GoldenDeskLight {...variantProps} />;
  }

  return <U06GoldenDeskDark {...variantProps} />;
}
