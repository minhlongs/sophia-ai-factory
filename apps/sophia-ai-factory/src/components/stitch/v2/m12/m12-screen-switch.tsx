'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import {
  buildM12Content,
  type M12LegalContractData,
  type M12Locale,
} from './m12-contract';
import { M12GoldenDeskDark } from './m12-golden-desk-dark';
import { M12GoldenDeskLight } from './m12-golden-desk-light';
import { M12GoldenMobDark } from './m12-golden-mob-dark';
import { M12GoldenMobLight } from './m12-golden-mob-light';

interface M12ScreenSwitchProps {
  locale: M12Locale;
  contractData: M12LegalContractData;
  vnRailsEnabled?: boolean;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function M12ScreenSwitch({
  locale,
  contractData,
  vnRailsEnabled = false,
  initialIsMobile = false,
}: M12ScreenSwitchProps) {
  const { resolvedTheme, setTheme } = useTheme();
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

  const content = buildM12Content(locale, contractData, vnRailsEnabled);
  const isLight = mounted && resolvedTheme === 'light';

  const handleSwitchLocale = (next: M12Locale) => {
    if (next === locale || typeof window === 'undefined') return;
    const strippedPath = window.location.pathname.replace(/^\/(vi|en)(?=\/|$)/, '') || '/terms';
    const target = `/${next}${strippedPath}${window.location.search}${window.location.hash}`;
    window.location.assign(target);
  };

  const handleToggleTheme = () => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  const sharedProps = {
    content,
    onSwitchLocale: handleSwitchLocale,
    onToggleTheme: handleToggleTheme,
  };

  if (isMobile && isLight) {
    return <M12GoldenMobLight {...sharedProps} />;
  }

  if (isMobile) {
    return <M12GoldenMobDark {...sharedProps} />;
  }

  if (isLight) {
    return <M12GoldenDeskLight {...sharedProps} />;
  }

  return <M12GoldenDeskDark {...sharedProps} />;
}
