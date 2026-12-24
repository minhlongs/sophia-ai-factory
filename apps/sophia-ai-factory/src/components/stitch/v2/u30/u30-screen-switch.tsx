'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import {
  buildU30Content,
  type U30Locale,
  type U30TelemetrySnapshot,
} from './u30-contract';
import { U30GoldenDeskDark } from './u30-golden-desk-dark';
import { U30GoldenDeskLight } from './u30-golden-desk-light';
import { U30GoldenMobDark } from './u30-golden-mob-dark';
import { U30GoldenMobLight } from './u30-golden-mob-light';

export interface U30ScreenSwitchProps {
  locale: U30Locale;
  snapshot: U30TelemetrySnapshot;
  settingsSlot: ReactNode;
  initialIsMobile?: boolean;
  embeddedInShell?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function U30ScreenSwitch({
  locale,
  snapshot,
  settingsSlot,
  initialIsMobile = false,
  embeddedInShell = false,
}: U30ScreenSwitchProps) {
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

  const content = buildU30Content(locale, snapshot);
  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    settingsSlot,
    embeddedInShell,
  };

  if (isMobile && isLight) {
    return <U30GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <U30GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <U30GoldenDeskLight {...variantProps} />;
  }

  return <U30GoldenDeskDark {...variantProps} />;
}
