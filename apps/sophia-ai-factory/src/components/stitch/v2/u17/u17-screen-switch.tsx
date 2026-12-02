'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import { buildU17Content, type U17Locale, type U17StudioMetrics } from './u17-contract';
import { U17GoldenDeskDark } from './u17-golden-desk-dark';
import { U17GoldenDeskLight } from './u17-golden-desk-light';
import { U17GoldenMobDark } from './u17-golden-mob-dark';
import { U17GoldenMobLight } from './u17-golden-mob-light';

export interface U17ScreenSwitchProps {
  locale: U17Locale;
  metrics: U17StudioMetrics;
  onOpenTemplateModal: () => void;
  onOpenWithdrawModal: () => void;
  errorAlertSlot: ReactNode;
  tabsSlot: ReactNode;
  modalsSlot: ReactNode;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function U17ScreenSwitch({
  locale,
  metrics,
  onOpenTemplateModal,
  onOpenWithdrawModal,
  errorAlertSlot,
  tabsSlot,
  modalsSlot,
  initialIsMobile = false,
}: U17ScreenSwitchProps) {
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

  const content = buildU17Content(locale);
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    metrics,
    onOpenTemplateModal,
    onOpenWithdrawModal,
    errorAlertSlot,
    tabsSlot,
    modalsSlot,
  };

  if (isMobile && isLight) {
    return <U17GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <U17GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <U17GoldenDeskLight {...variantProps} />;
  }

  return <U17GoldenDeskDark {...variantProps} />;
}
