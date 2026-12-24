'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import {
  buildU27Content,
  type U27CampaignSummary,
  type U27LinkAttributionRow,
  type U27Locale,
  type U27TimelinePoint,
} from './u27-contract';
import {
  U27GoldenDeskDark,
  type U27ActionFeedback,
  type U27ActionState,
} from './u27-golden-desk-dark';
import { U27GoldenDeskLight } from './u27-golden-desk-light';
import { U27GoldenMobDark } from './u27-golden-mob-dark';
import { U27GoldenMobLight } from './u27-golden-mob-light';

export interface U27ScreenSwitchProps {
  locale: U27Locale;
  pageTitle?: string;
  campaign: U27CampaignSummary;
  links: readonly U27LinkAttributionRow[];
  timeline?: readonly U27TimelinePoint[];
  nowMs: number;
  statusBadgeSlot: ReactNode;
  attributionChartSlot: ReactNode;
  truthBadgeSlot: ReactNode;
  initialIsMobile?: boolean;
}

const MOBILE_MEDIA_QUERY = '(max-width: 767px)';

function escapeCsvField(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function U27ScreenSwitch({
  locale,
  pageTitle,
  campaign,
  links,
  timeline = [],
  nowMs,
  statusBadgeSlot,
  attributionChartSlot,
  truthBadgeSlot,
  initialIsMobile = false,
}: U27ScreenSwitchProps) {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(initialIsMobile);
  const [refreshState, setRefreshState] = useState<U27ActionState>('idle');
  const [actionFeedback, setActionFeedback] = useState<U27ActionFeedback | null>(null);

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

  const content = buildU27Content({
    locale,
    campaign,
    links,
    timeline,
    nowMs,
    pageTitle,
  });

  const handleRefresh = useCallback(() => {
    setRefreshState('loading');
    setActionFeedback(null);
    try {
      router.refresh();
      setRefreshState('success');
      setActionFeedback({
        tone: 'success',
        message: content.refreshedLabel,
      });
    } catch {
      setRefreshState('error');
      setActionFeedback({
        tone: 'error',
        message: content.refreshErrorLabel,
      });
    }
  }, [router, content.refreshedLabel, content.refreshErrorLabel]);

  const handleExportCsv = useCallback(() => {
    if (links.length === 0) {
      setActionFeedback({
        tone: 'error',
        message: content.exportEmptyLabel,
      });
      return;
    }

    try {
      const headers = [
        'Campaign',
        'Code',
        'Target URL',
        'Routing Link',
        'Clicks',
        'Conversions',
        'Conversion Rate (%)',
        'Pending USD',
        'Settled USD',
        'Status',
      ];
      const rows = links.map((row) =>
        [
          row.name,
          row.code,
          row.targetUrl,
          row.routingEndpoint,
          row.clicks,
          row.conversions,
          row.conversionRatePct.toFixed(2),
          row.pendingUsd.toFixed(2),
          row.settledUsd.toFixed(2),
          row.status,
        ]
          .map(escapeCsvField)
          .join(','),
      );

      const csv = [headers.join(','), ...rows].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `campaign-${campaign.id}-roi-ledger.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);

      setActionFeedback({
        tone: 'success',
        message: content.exportedCsvLabel,
      });
    } catch {
      setActionFeedback({
        tone: 'error',
        message: content.refreshErrorLabel,
      });
    }
  }, [
    links,
    campaign.id,
    content.exportEmptyLabel,
    content.exportedCsvLabel,
    content.refreshErrorLabel,
  ]);

  const isLight = mounted && resolvedTheme === 'light';

  const variantProps = {
    content,
    statusBadgeSlot,
    attributionChartSlot,
    truthBadgeSlot,
    refreshState,
    actionFeedback,
    onRefresh: handleRefresh,
    onExportCsv: handleExportCsv,
  };

  if (isMobile && isLight) {
    return <U27GoldenMobLight {...variantProps} />;
  }

  if (isMobile) {
    return <U27GoldenMobDark {...variantProps} />;
  }

  if (isLight) {
    return <U27GoldenDeskLight {...variantProps} />;
  }

  return <U27GoldenDeskDark {...variantProps} />;
}
