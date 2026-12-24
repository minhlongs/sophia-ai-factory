'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import DataRoom from '@/app/investor-room/data-room';
import { buildM11Content, type M11Locale } from './m11-contract';
import { M11GoldenDeskDark } from './m11-golden-desk-dark';
import { M11GoldenDeskLight } from './m11-golden-desk-light';
import { M11GoldenMobDark } from './m11-golden-mob-dark';
import { M11GoldenMobLight } from './m11-golden-mob-light';

interface M11ScreenSwitchProps {
  dataRoomSlot?: ReactNode;
  initialLocale?: M11Locale;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function M11ScreenSwitch({
  dataRoomSlot,
  initialLocale = 'vi',
  initialIsMobile = false,
}: M11ScreenSwitchProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(initialIsMobile);
  const [locale, setLocale] = useState<M11Locale>(initialLocale);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    setMounted(true);
    const mq = window.matchMedia(MOBILE_MEDIA_QUERY);
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const content = buildM11Content(locale);
  const isLight = mounted && resolvedTheme === 'light';

  const handleToggleTheme = useCallback(() => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  }, [resolvedTheme, setTheme]);

  const handleToggleFaq = useCallback((index: number) => {
    setOpenFaq((prev) => (prev === index ? null : index));
  }, []);

  const sharedProps = {
    content,
    openFaq,
    onToggleFaq: handleToggleFaq,
    onSwitchLocale: setLocale,
    onToggleTheme: handleToggleTheme,
    dataRoomSlot: dataRoomSlot ?? <DataRoom locale={locale} />,
  };

  if (isMobile && isLight) {
    return <M11GoldenMobLight {...sharedProps} />;
  }

  if (isMobile) {
    return <M11GoldenMobDark {...sharedProps} />;
  }

  if (isLight) {
    return <M11GoldenDeskLight {...sharedProps} />;
  }

  return <M11GoldenDeskDark {...sharedProps} />;
}
