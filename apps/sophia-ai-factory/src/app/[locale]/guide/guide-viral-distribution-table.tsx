'use client';

import { useState } from 'react';
import { ChevronDown, ChevronUp, Layers, ShieldCheck } from 'lucide-react';
import {
  FOUR_TAB_COCKPIT_ROWS,
  VIRAL_DISTRIBUTION_GATES,
} from './guide-wave-operator-scenarios';

interface GuideViralDistributionTableProps {
  readonly locale: 'vi' | 'en';
}

function TableCollapseButton({
  expanded,
  collapseLabel,
  expandLabel,
  onToggle,
}: {
  readonly expanded: boolean;
  readonly collapseLabel: string;
  readonly expandLabel: string;
  readonly onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={expanded}
      className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:border-primary/50"
    >
      <span>{expanded ? collapseLabel : expandLabel}</span>
      {expanded ? (
        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
      )}
    </button>
  );
}

function FourTabCockpitTable({ locale }: { readonly locale: 'vi' | 'en' }) {
  const isVi = locale === 'vi';
  const [expanded, setExpanded] = useState(true);

  return (
    <div
      data-testid="guide-four-tab-cockpit-matrix"
      className="rounded-xl border border-border bg-background/60 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-primary" aria-hidden="true" />
          <h3 className="text-sm font-bold text-foreground sm:text-base">
            {isVi
              ? 'Bảng Tra Cứu Buồng Lái 4-Tab /video-studio & Bậc Thang Vốn Auto-Tier'
              : '4-Tab /video-studio Cockpit & Auto-Tier Capital Ladder Reference'}
          </h3>
        </div>
        <TableCollapseButton
          expanded={expanded}
          collapseLabel={isVi ? 'Thu gọn 4 Tab' : 'Collapse 4 Tabs'}
          expandLabel={isVi ? 'Mở 4 Tab' : 'Expand 4 Tabs'}
          onToggle={() => setExpanded((prev) => !prev)}
        />
      </div>

      {expanded && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-foreground">
                <th className="px-3 py-2.5 font-semibold">Tab</th>
                <th className="px-3 py-2.5 font-semibold">
                  {isVi ? 'Tên không gian làm việc' : 'Workspace Mode'}
                </th>
                <th className="px-3 py-2.5 font-semibold">
                  {isVi ? 'Động cơ & Chi phí BYOK' : 'Engine & BYOK Unit Economics'}
                </th>
                <th className="px-3 py-2.5 font-semibold">
                  {isVi ? 'Khi nào sử dụng' : 'Recommended Use Case'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {FOUR_TAB_COCKPIT_ROWS.map((row) => (
                <tr
                  key={row.tab}
                  data-testid={`guide-cockpit-tab-row-${row.tab.replace(/\s+/g, '-').toLowerCase()}`}
                  className="align-top transition-colors hover:bg-muted/20"
                >
                  <td className="px-3 py-2.5 font-mono font-semibold text-primary">{row.tab}</td>
                  <td className="px-3 py-2.5 font-semibold text-foreground">{row.name[locale]}</td>
                  <td className="px-3 py-2.5 leading-relaxed tabular-nums text-muted-foreground">
                    {row.engineAndCost[locale]}
                  </td>
                  <td className="px-3 py-2.5 leading-relaxed text-muted-foreground">
                    {row.bestFor[locale]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ViralDistributionGatesTable({ locale }: { readonly locale: 'vi' | 'en' }) {
  const isVi = locale === 'vi';
  const [expanded, setExpanded] = useState(true);

  return (
    <div
      data-testid="guide-viral-distribution-gates"
      className="rounded-xl border border-border bg-background/60 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
          <h3 className="text-sm font-bold text-foreground sm:text-base">
            {isVi
              ? 'Checklist 5-Gate Phân Phối Viral Đa Nền Tảng (YT Shorts · TikTok · IG Reels)'
              : '5-Gate Multi-Platform Viral Distribution Checklist (YT Shorts · TikTok · IG Reels)'}
          </h3>
        </div>
        <TableCollapseButton
          expanded={expanded}
          collapseLabel={isVi ? 'Thu gọn 5 Gate Viral' : 'Collapse 5 Viral Gates'}
          expandLabel={isVi ? 'Mở 5 Gate Viral' : 'Expand 5 Viral Gates'}
          onToggle={() => setExpanded((prev) => !prev)}
        />
      </div>

      {expanded && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-foreground">
                <th className="px-3 py-2.5 font-semibold">Gate</th>
                <th className="px-3 py-2.5 font-semibold">
                  {isVi ? 'Tiêu chuẩn thực thi' : 'Enforcement Standard'}
                </th>
                <th className="px-3 py-2.5 font-semibold">
                  {isVi ? 'Cờ API & Tham số chuẩn' : 'Canonical API Flags & Spec'}
                </th>
                <th className="px-3 py-2.5 font-semibold">
                  {isVi ? 'Bảo vệ Channel Trust Score' : 'Fail-Closed Trust Protection'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {VIRAL_DISTRIBUTION_GATES.map((row) => (
                <tr
                  key={row.gate}
                  data-testid={`guide-viral-gate-row-${row.gate}`}
                  className="align-top transition-colors hover:bg-muted/20"
                >
                  <td className="px-3 py-2.5 font-semibold text-foreground">{row.name[locale]}</td>
                  <td className="px-3 py-2.5 leading-relaxed tabular-nums text-muted-foreground">
                    {row.spec[locale]}
                  </td>
                  <td className="px-3 py-2.5">
                    <code className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-primary">
                      {row.platformFlags}
                    </code>
                  </td>
                  <td className="px-3 py-2.5 leading-relaxed tabular-nums text-muted-foreground">
                    {row.failClosedBlock[locale]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function GuideViralDistributionTable({ locale }: GuideViralDistributionTableProps) {
  return (
    <div className="space-y-6">
      <FourTabCockpitTable locale={locale} />
      <ViralDistributionGatesTable locale={locale} />
    </div>
  );
}
