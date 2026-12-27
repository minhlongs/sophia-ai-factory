'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import { useRouter } from '@/navigation';
import { InviteAffiliateModal } from '@/components/stitch/screens/affiliates/invite-affiliate-modal';
import {
  buildU26Content,
  type U26Locale,
  type U26RefreshState,
  type U26StatusFilter,
  type U26Tab,
  type U26TelemetryStats,
} from './u26-contract';
import { U26GoldenDeskDark } from './u26-golden-desk-dark';
import { U26GoldenDeskLight } from './u26-golden-desk-light';
import { U26GoldenMobDark } from './u26-golden-mob-dark';
import { U26GoldenMobLight } from './u26-golden-mob-light';

export interface U26ScreenSwitchProps {
  locale: U26Locale;
  initialStats: U26TelemetryStats;
  discoverySlot: ReactNode;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

export function U26ScreenSwitch({
  locale,
  initialStats,
  discoverySlot,
  initialIsMobile = false,
}: U26ScreenSwitchProps) {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(initialIsMobile);
  const [isPending, startTransition] = useTransition();
  const refreshRequestedRef = useRef(false);

  const [activeTab, setActiveTab] = useState<U26Tab>('partners');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<U26StatusFilter>('all');
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [refreshState, setRefreshState] = useState<U26RefreshState>('idle');
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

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

  useEffect(() => {
    if (!isPending && refreshRequestedRef.current) {
      refreshRequestedRef.current = false;
      setRefreshState((prev) => (prev === 'error' ? 'error' : 'success'));
    }
  }, [isPending]);

  const content = useMemo(() => buildU26Content(locale, initialStats), [locale, initialStats]);

  const filteredPartners = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return content.partners.filter((partner) => {
      if (statusFilter !== 'all' && partner.status !== statusFilter) {
        return false;
      }
      if (!query) {
        return true;
      }
      return (
        partner.name.toLowerCase().includes(query) ||
        partner.codeOrEmail.toLowerCase().includes(query) ||
        (partner.routingPath?.toLowerCase().includes(query) ?? false)
      );
    });
  }, [content.partners, searchQuery, statusFilter]);

  const handleRefreshStats = useCallback(() => {
    setRefreshState('loading');
    setRefreshError(null);
    refreshRequestedRef.current = true;
    try {
      startTransition(() => {
        router.refresh();
      });
    } catch {
      refreshRequestedRef.current = false;
      setRefreshState('error');
      setRefreshError(content.refreshErrorFallback);
    }
  }, [content.refreshErrorFallback, router]);

  const scheduleClearCopied = useCallback((id: string) => {
    window.setTimeout(() => {
      setCopiedId((current) => (current === id ? null : current));
    }, 2000);
  }, []);

  const handleCopyEndpoint = useCallback(
    (id: string, routingPath: string) => {
      if (typeof window === 'undefined' || !navigator.clipboard) {
        return;
      }
      const fullUrl = routingPath.startsWith('http')
        ? routingPath
        : `${window.location.origin}${routingPath}`;
      navigator.clipboard
        .writeText(fullUrl)
        .then(() => {
          setCopiedId(id);
          scheduleClearCopied(id);
        })
        .catch(() => {
          // Clipboard permission denied — keep UI stable
        });
    },
    [scheduleClearCopied],
  );

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setStatusFilter('all');
  }, []);

  const isLight = mounted && resolvedTheme === 'light';

  const enrichedDiscoverySlot = (
    <div className="space-y-4">
      <section
        data-testid="u26-self-selling-spotlight"
        className="rounded-card border border-primary/35 bg-surface-container p-5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-primary">
            {content.selfSellingSpotlight.badge}
          </span>
        </div>
        <h3 className="font-headline text-lg font-bold text-on-surface">
          {content.selfSellingSpotlight.title}
        </h3>
        <p className="text-sm text-on-surface-variant leading-relaxed">
          {content.selfSellingSpotlight.summary}
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono text-xs">
          <div className="rounded-xl border border-outline-variant/30 bg-surface-container-low p-3 overflow-x-auto text-on-surface">
            <code>{content.selfSellingSpotlight.playCommand}</code>
          </div>
          <div className="rounded-xl border border-outline-variant/30 bg-surface-container-low p-3 overflow-x-auto text-on-surface">
            <code>{content.selfSellingSpotlight.atozCommand}</code>
          </div>
        </div>
      </section>
      {discoverySlot}
    </div>
  );

  const variantProps = {
    content,
    filteredPartners,
    activeTab,
    onSelectTab: setActiveTab,
    searchQuery,
    onSearchChange: setSearchQuery,
    statusFilter,
    onStatusFilterChange: setStatusFilter,
    onResetFilters: handleResetFilters,
    onOpenInviteModal: () => setIsInviteModalOpen(true),
    onRefreshStats: handleRefreshStats,
    refreshState: isPending ? 'loading' : refreshState,
    refreshError,
    copiedId,
    onCopyEndpoint: handleCopyEndpoint,
    discoverySlot: enrichedDiscoverySlot,
  };

  let screen: ReactNode;
  if (isMobile && isLight) {
    screen = <U26GoldenMobLight {...variantProps} />;
  } else if (isMobile) {
    screen = <U26GoldenMobDark {...variantProps} />;
  } else if (isLight) {
    screen = <U26GoldenDeskLight {...variantProps} />;
  } else {
    screen = <U26GoldenDeskDark {...variantProps} />;
  }

  return (
    <>
      {screen}
      <InviteAffiliateModal
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
        onInviteSuccess={handleRefreshStats}
      />
    </>
  );
}
