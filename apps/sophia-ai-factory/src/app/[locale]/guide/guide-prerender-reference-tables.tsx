'use client';

import { useState } from 'react';
import { ChevronDown, ChevronUp, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import {
  GUIDE_BE_EXECUTION_GATES,
  GUIDE_STUDIO_FIELD_CONTRACTS,
  type GuideStudioFieldContract,
} from '@/seed/guide';
import { GuideViralDistributionTable } from './guide-viral-distribution-table';

function getFieldRequiredLabel(
  required: GuideStudioFieldContract['required'],
  locale: 'vi' | 'en',
): string {
  if (required === 'mandatory') return locale === 'vi' ? 'Bắt buộc' : 'Mandatory';
  if (required === 'conditional') return locale === 'vi' ? 'Có điều kiện' : 'Conditional';
  return locale === 'vi' ? 'Tùy chọn' : 'Optional';
}

interface GuidePrerenderReferenceTablesProps {
  readonly locale: 'vi' | 'en';
}

function ExpandToggleButton({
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

function StudioFieldContractsSection({ locale }: { readonly locale: 'vi' | 'en' }) {
  const isVi = locale === 'vi';
  const [expanded, setExpanded] = useState(true);

  return (
    <div
      data-testid="guide-studio-field-contracts"
      className="rounded-xl border border-border bg-background/60 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-primary" aria-hidden="true" />
          <h3 className="text-sm font-bold text-foreground sm:text-base">
            {isVi
              ? 'Từ điển 14 Trường Đầu Vào /video-studio (NicheCampaignForm Contract)'
              : '14-Field /video-studio Input Contract Dictionary (NicheCampaignForm)'}
          </h3>
        </div>
        <ExpandToggleButton
          expanded={expanded}
          collapseLabel={isVi ? 'Thu gọn 14 trường' : 'Collapse 14 Fields'}
          expandLabel={isVi ? 'Mở 14 trường' : 'Expand 14 Fields'}
          onToggle={() => setExpanded((prev) => !prev)}
        />
      </div>

      {expanded && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-foreground">
                <th className="px-3 py-2.5 font-semibold">#</th>
                <th className="px-3 py-2.5 font-semibold">
                  {isVi ? 'Trường & Tham số BE' : 'UI Field & BE Parameter'}
                </th>
                <th className="px-3 py-2.5 font-semibold">
                  {isVi ? 'Luật kiểm định BE' : 'Backend Validation Rule'}
                </th>
                <th className="px-3 py-2.5 font-semibold">
                  {isVi ? 'Giá trị mẫu hợp lệ' : 'Valid Example'}
                </th>
                <th className="px-3 py-2.5 font-semibold">
                  {isVi ? 'Lỗi thường gặp & Mã BE' : 'Common Mistake & BE Error Code'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {GUIDE_STUDIO_FIELD_CONTRACTS.map((row) => (
                <tr
                  key={row.fieldKey}
                  data-testid={`guide-field-row-${row.order}`}
                  className="align-top transition-colors hover:bg-muted/20"
                >
                  <td className="px-3 py-2.5 font-mono text-muted-foreground">
                    {String(row.order).padStart(2, '0')}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-foreground">{row.uiLabel[locale]}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                      <code className="inline-block rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-primary">
                        {row.fieldKey}
                      </code>
                      <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary">
                        {getFieldRequiredLabel(row.required, locale)}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 leading-relaxed text-muted-foreground">
                    {row.backendRule[locale]}
                  </td>
                  <td className="px-3 py-2.5">
                    <code className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] text-primary">
                      {row.validExample}
                    </code>
                  </td>
                  <td className="px-3 py-2.5 leading-relaxed text-muted-foreground">
                    {row.errorCodeAndFix[locale]}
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

function BeExecutionGatesSection({ locale }: { readonly locale: 'vi' | 'en' }) {
  const isVi = locale === 'vi';
  const [expanded, setExpanded] = useState(true);

  return (
    <div
      data-testid="guide-be-execution-gates"
      className="rounded-xl border border-border bg-background/60 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
          <h3 className="text-sm font-bold text-foreground sm:text-base">
            {isVi
              ? 'Ma Trận 7 Cổng Kiểm Định BE (Gate 1–6: $0.00 → Gate 7: Render BYOK Thật)'
              : '7-Gate Backend Execution Matrix (Gates 1–6: $0.00 → Gate 7: Live BYOK Render)'}
          </h3>
        </div>
        <ExpandToggleButton
          expanded={expanded}
          collapseLabel={isVi ? 'Thu gọn 7 cổng' : 'Collapse 7 Gates'}
          expandLabel={isVi ? 'Mở 7 cổng' : 'Expand 7 Gates'}
          onToggle={() => setExpanded((prev) => !prev)}
        />
      </div>

      {expanded && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-foreground">
                <th className="px-3 py-2.5 font-semibold">
                  {isVi ? 'Cổng & Chi phí' : 'Gate & Cost'}
                </th>
                <th className="px-3 py-2.5 font-semibold">
                  {isVi ? 'Luật BE thực thi' : 'Backend Guard Rule'}
                </th>
                <th className="px-3 py-2.5 font-semibold">
                  {isVi ? 'Trạng thái đạt (PASS)' : 'Pass State'}
                </th>
                <th className="px-3 py-2.5 font-semibold">
                  {isVi ? 'Mã chặn Fail-Closed & Cách xử lý' : 'Fail-Closed Code & Self-Serve Fix'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {GUIDE_BE_EXECUTION_GATES.map((gate) => (
                <tr
                  key={gate.step}
                  data-testid={`guide-gate-row-${gate.step}`}
                  className="align-top transition-colors hover:bg-muted/20"
                >
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-foreground">{gate.gateName[locale]}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary">
                        {gate.cost}
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {gate.sourceRef}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 leading-relaxed text-muted-foreground">
                    {gate.guardRule[locale]}
                  </td>
                  <td className="px-3 py-2.5 leading-relaxed text-foreground">
                    {gate.passState[locale]}
                  </td>
                  <td className="px-3 py-2.5 leading-relaxed text-muted-foreground">
                    {gate.failCodeAndFix[locale]}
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

export function GuidePrerenderReferenceTables({ locale }: GuidePrerenderReferenceTablesProps) {
  return (
    <div className="mt-8 space-y-6">
      <GuideViralDistributionTable locale={locale} />
      <StudioFieldContractsSection locale={locale} />
      <BeExecutionGatesSection locale={locale} />
    </div>
  );
}
