'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { usePathname, useRouter } from '@/navigation';
import type {
  BenchmarkItem,
  ProviderComparison,
} from '@/app/[locale]/benchmarks/components/types';
import { buildM06Content, type M06Locale } from './m06-contract';
import { M06GoldenDeskDark } from './m06-golden-desk-dark';
import { M06GoldenDeskLight } from './m06-golden-desk-light';
import { M06GoldenMobDark } from './m06-golden-mob-dark';
import { M06GoldenMobLight } from './m06-golden-mob-light';

interface M06ScreenSwitchProps {
  locale: M06Locale;
  benchmarks: BenchmarkItem[];
  providers: ProviderComparison[];
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function M06ScreenSwitch({
  locale,
  benchmarks,
  providers,
  initialIsMobile = false,
}: M06ScreenSwitchProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(initialIsMobile);

  useEffect(() => {
    setMounted(true);
    const mq = window.matchMedia(MOBILE_MEDIA_QUERY);
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const content = buildM06Content(locale);
  const isLight = mounted && resolvedTheme === 'light';

  const handleSwitchLocale = (next: M06Locale) => {
    if (next === locale) return;
    const search = typeof window !== 'undefined' ? window.location.search : '';
    const hash = typeof window !== 'undefined' ? window.location.hash : '';
    router.replace(`${pathname}${search}${hash}`, { locale: next });
  };

  const handleToggleTheme = () => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  const sharedProps = {
    content,
    benchmarks,
    providers,
    onSwitchLocale: handleSwitchLocale,
    onToggleTheme: handleToggleTheme,
  };

  if (isMobile && isLight) {
    return <M06GoldenMobLight {...sharedProps} />;
  }

  if (isMobile) {
    return <M06GoldenMobDark {...sharedProps} />;
  }

  if (isLight) {
    return <M06GoldenDeskLight {...sharedProps} />;
  }

  return <M06GoldenDeskDark {...sharedProps} />;
}
