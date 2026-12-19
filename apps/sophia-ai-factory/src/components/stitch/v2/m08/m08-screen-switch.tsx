'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { usePathname, useRouter } from '@/navigation';
import {
  buildM08Content,
  type M08BillingPeriod,
  type M08Locale,
} from './m08-contract';
import { M08GoldenDeskDark } from './m08-golden-desk-dark';
import { M08GoldenDeskLight } from './m08-golden-desk-light';
import { M08GoldenMobDark } from './m08-golden-mob-dark';
import { M08GoldenMobLight } from './m08-golden-mob-light';

interface M08ScreenSwitchProps {
  locale: M08Locale;
  vnRailsEnabled?: boolean;
  roiCalculatorSlot?: React.ReactNode;
  beforeFooterSlot?: React.ReactNode;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function M08ScreenSwitch({
  locale,
  vnRailsEnabled = false,
  roiCalculatorSlot,
  beforeFooterSlot,
  initialIsMobile = false,
}: M08ScreenSwitchProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(initialIsMobile);
  const [billing, setBilling] = useState<M08BillingPeriod>('monthly');
  const [selectedTier, setSelectedTier] = useState<string>('growth');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    setMounted(true);
    const mq = window.matchMedia(MOBILE_MEDIA_QUERY);
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const content = buildM08Content(locale, vnRailsEnabled);
  const isLight = mounted && resolvedTheme === 'light';

  const handleSwitchLocale = useCallback(
    (next: M08Locale) => {
      if (next === locale) return;
      const search = typeof window !== 'undefined' ? window.location.search : '';
      const hash = typeof window !== 'undefined' ? window.location.hash : '';
      router.replace(`${pathname}${search}${hash}`, { locale: next });
    },
    [locale, pathname, router]
  );

  const handleToggleTheme = useCallback(() => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  }, [resolvedTheme, setTheme]);

  const handleToggleFaq = useCallback((index: number) => {
    setOpenFaq((prev) => (prev === index ? null : index));
  }, []);

  const sharedProps = {
    content,
    billing,
    onBillingChange: setBilling,
    selectedTier,
    onSelectTier: setSelectedTier,
    openFaq,
    onToggleFaq: handleToggleFaq,
    onSwitchLocale: handleSwitchLocale,
    onToggleTheme: handleToggleTheme,
    vnRailsEnabled,
    roiCalculatorSlot,
    beforeFooterSlot,
  };

  if (isMobile && isLight) {
    return <M08GoldenMobLight {...sharedProps} />;
  }

  if (isMobile) {
    return <M08GoldenMobDark {...sharedProps} />;
  }

  if (isLight) {
    return <M08GoldenDeskLight {...sharedProps} />;
  }

  return <M08GoldenDeskDark {...sharedProps} />;
}
