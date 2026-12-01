'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { usePathname, useRouter } from '@/navigation';
import type { BlogPost } from '@/app/[locale]/blog/blog-posts-data';
import { buildM07Content, type M07Locale } from './m07-contract';
import { M07GoldenDeskDark } from './m07-golden-desk-dark';
import { M07GoldenDeskLight } from './m07-golden-desk-light';
import { M07GoldenMobDark } from './m07-golden-mob-dark';
import { M07GoldenMobLight } from './m07-golden-mob-light';

interface M07ScreenSwitchProps {
  locale: M07Locale;
  posts: BlogPost[];
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function M07ScreenSwitch({
  locale,
  posts,
  initialIsMobile = false,
}: M07ScreenSwitchProps) {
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

  const content = buildM07Content(locale);
  const isLight = mounted && resolvedTheme === 'light';

  const handleSwitchLocale = (next: M07Locale) => {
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
    posts,
    onSwitchLocale: handleSwitchLocale,
    onToggleTheme: handleToggleTheme,
  };

  if (isMobile && isLight) {
    return <M07GoldenMobLight {...sharedProps} />;
  }

  if (isMobile) {
    return <M07GoldenMobDark {...sharedProps} />;
  }

  if (isLight) {
    return <M07GoldenDeskLight {...sharedProps} />;
  }

  return <M07GoldenDeskDark {...sharedProps} />;
}
