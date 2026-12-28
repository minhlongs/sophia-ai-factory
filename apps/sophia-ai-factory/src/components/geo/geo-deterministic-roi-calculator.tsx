'use client';

/**
 * Interactive Zero-LLM Deterministic SaaS ROI & Break-Even Calculator.
 *
 * Zen Design OS V2.1.0 (DS-MKT-01) compliant: semantic tokens only, dashed estimate border,
 * Google Sans Flex tabular-nums lining-nums on all KPIs, JetBrains Mono on IDs/hashes only,
 * >=44px touch targets, explicit <label htmlFor>, keyboard-focusable comparison table,
 * zero network calls, zero D1 writes, ad-parameter anti-cloaking invariant.
 *
 * @module components/geo/geo-deterministic-roi-calculator
 */

import { useMemo, useState } from 'react';
import { dispatchGeoRoiState } from './geo-roi-state-sync';
import {
  buildDeterministicRoiMarkdownBlock,
  computeDeterministicComparisonRoi,
  computeReviewPageRoi,
  DEFAULT_GEO_BASE_URL,
  formatUsdFromCents,
  resolveSaasRoiPreset,
  type GeoComparisonPageModel,
  type GeoReviewPageModel,
  type RoiLeadTier,
  type RoiUsageMode,
  type SaasComparisonRoiResult,
  type SaasRoiCalculationResult,
  type SaasRoiPresetSpec,
} from '@/tree/affiliate/geo-landing';

export type GeoDeterministicRoiCalculatorProps =
  | { readonly mode: 'review'; readonly model: GeoReviewPageModel }
  | { readonly mode: 'compare'; readonly model: GeoComparisonPageModel };

const SEAT_OPTIONS = [1, 3, 10, 25] as const;
const HOURLY_RATE_CENTS_OPTIONS = [2_000, 3_500, 6_500, 10_000] as const;
const USAGE_MODES: readonly RoiUsageMode[] = [
  'one_off', 'scheduled_recurring', 'ai_automation_continuous',
] as const;

function usageModeLabel(mode: RoiUsageMode, isVi: boolean): string {
  if (mode === 'one_off') return isVi ? 'Chạy thử 1 lần' : 'One-Off Project';
  if (mode === 'scheduled_recurring') return isVi ? 'Định kỳ hàng tuần' : 'Scheduled Recurring';
  return isVi ? 'Tự động hóa AI 24/7' : 'Continuous AI Automation';
}

function leadTierMeta(tier: RoiLeadTier, isVi: boolean): { readonly label: string; readonly note: string } {
  if (tier === 'tier_a_whale') {
    return {
      label: isVi ? 'Tier A • Quy mô Doanh nghiệp' : 'Tier A • Enterprise Scale',
      note: isVi ? 'Quy trình lặp lại ổn định giúp hòa vốn nhanh và tối đa hóa giá trị dài hạn hơn hẳn các đợt chạy đơn lẻ.' : 'Recurring multi-seat automation compounds savings rapidly and avoids one-off project churn.',
    };
  }
  if (tier === 'tier_b_pro') {
    return {
      label: isVi ? 'Tier B • Tăng trưởng Pro' : 'Tier B • Pro Growth',
      note: isVi ? 'Tần suất định kỳ hàng tuần mang lại lợi tức bền vững hơn đáng kể so với mô hình dùng ngắt quãng.' : 'Consistent weekly cadence delivers repeatable ROI compared to sporadic one-off runs.',
    };
  }
  return {
    label: isVi ? 'Tier C • Khởi đầu / Đơn lẻ' : 'Tier C • Starter / One-Off',
    note: isVi ? 'Chạy thử đơn lẻ dễ bị gián đoạn — chuyển sang lịch định kỳ sẽ cải thiện rõ rệt tốc độ hòa vốn.' : 'One-off runs face higher churn drag; switching to a recurring cadence accelerates break-even.',
  };
}

function pillClass(active: boolean): string {
  return active
    ? 'inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground'
    : 'inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border bg-background px-3.5 text-xs font-medium text-foreground hover:bg-muted';
}

function UnverifiedRoiNotice({ brandName, isVi }: { readonly brandName: string; readonly isVi: boolean }) {
  const labels = isVi ? ['Chi phí SaaS ước tính', 'Tiết kiệm ròng / tháng', 'Ngày hòa vốn'] : ['Estimated SaaS Spend', 'Est. Net Monthly Savings', 'Break-Even Days'];
  return (
    <section aria-label={isVi ? 'Bộ tính ROI SaaS tất định' : 'Deterministic SaaS ROI Calculator'} className="rounded-2xl border border-dashed border-border bg-card p-6 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center rounded-full border border-dashed border-border bg-muted px-3 py-1 text-xs font-semibold text-foreground">
          {isVi ? '◆ UNAVAILABLE • Chờ kiểm duyệt bảng giá' : '◆ UNAVAILABLE • Pending Pricing Audit'}
        </span>
        <span className="font-mono text-[11px] text-muted-foreground">ZAI-POL-001 • UNAVAILABLE</span>
      </div>
      <p className="text-sm leading-relaxed text-muted-foreground">
        {isVi ? `${brandName} chưa có bảng giá khởi điểm được xác minh độc lập. Hệ thống hiển thị — thay vì ước tính ảo.` : `${brandName} does not yet have an independently verified starting price. Displaying — rather than fabricated savings.`}
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        {labels.map((label) => (
          <div key={label} className="rounded-xl border border-dashed border-border bg-muted p-4">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 font-sans text-xl font-bold tabular-nums lining-nums text-foreground">—</p>
          </div>
        ))}
      </div>
    </section>
  );
}

interface ControlsProps {
  readonly isVi: boolean; readonly sliderId: string; readonly preset: SaasRoiPresetSpec;
  readonly monthlyUnits: number; readonly teamSeats: number;
  readonly hourlyLaborRateCents: number; readonly usageMode: RoiUsageMode;
  readonly onUnits: (v: number) => void; readonly onSeats: (v: number) => void;
  readonly onRate: (v: number) => void; readonly onUsageMode: (v: RoiUsageMode) => void;
}

function RoiControlsPanel(p: ControlsProps) {
  const seatUnit = (seats: number) => (p.isVi ? 'ghế' : seats === 1 ? 'seat' : 'seats');
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor={p.sliderId} className="text-xs font-semibold text-foreground">
              {p.isVi ? 'Khối lượng hàng tháng' : 'Monthly Workload'}
            </label>
            <span className="font-sans text-sm font-bold tabular-nums lining-nums text-primary">
              {p.monthlyUnits.toLocaleString('en-US')} {p.isVi ? p.preset.unitLabelVi : p.preset.unitLabelEn}
            </span>
          </div>
          <input
            id={p.sliderId} type="range" min={p.preset.minUnits} max={p.preset.maxUnits}
            step={p.preset.stepUnits} value={p.monthlyUnits}
            onChange={(e) => p.onUnits(Number(e.target.value))}
            className="min-h-[44px] w-full cursor-pointer accent-primary"
          />
          <div className="flex flex-wrap gap-2">
            {p.preset.quickUnitPresets.map((qty) => (
              <button key={qty} type="button" aria-pressed={p.monthlyUnits === qty}
                onClick={() => p.onUnits(qty)} className={pillClass(p.monthlyUnits === qty)}>
                <span className="tabular-nums lining-nums">{qty.toLocaleString('en-US')}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-foreground">{p.isVi ? 'Số thành viên (Seats)' : 'Team Seats'}</p>
            <div className="flex flex-wrap gap-2">
              {SEAT_OPTIONS.map((seats) => (
                <button key={seats} type="button" aria-pressed={p.teamSeats === seats}
                  onClick={() => p.onSeats(seats)} className={pillClass(p.teamSeats === seats)}>
                  <span className="tabular-nums lining-nums">{seats} {seatUnit(seats)}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-foreground">
              {p.isVi ? 'Chi phí nhân sự quy đổi / giờ' : 'Blended Hourly Team Rate'}
            </p>
            <div className="flex flex-wrap gap-2">
              {HOURLY_RATE_CENTS_OPTIONS.map((cents) => (
                <button key={cents} type="button" aria-pressed={p.hourlyLaborRateCents === cents}
                  onClick={() => p.onRate(cents)} className={pillClass(p.hourlyLaborRateCents === cents)}>
                  <span className="tabular-nums lining-nums">${cents / 100}/h</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="space-y-1.5">
        <p className="text-xs font-semibold text-foreground">{p.isVi ? 'Nhịp vận hành quy trình' : 'Workflow Cadence'}</p>
        <div className="flex flex-wrap gap-2">
          {USAGE_MODES.map((m) => (
            <button key={m} type="button" aria-pressed={p.usageMode === m}
              onClick={() => p.onUsageMode(m)} className={pillClass(p.usageMode === m)}>
              {usageModeLabel(m, p.isVi)}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

function ReviewKpiGrid({ result, isVi }: { readonly result: SaasRoiCalculationResult; readonly isVi: boolean }) {
  const days = result.breakEvenDays !== null ? `${result.breakEvenDays} ${isVi ? 'ngày' : 'days'}` : '—';
  const cards = [
    { label: isVi ? 'Chi phí SaaS ước tính / tháng' : 'Est. SaaS Spend / mo', val: formatUsdFromCents(result.estimatedSaasSpendMonthlyCents), accent: false },
    { label: isVi ? 'Tiết kiệm ròng ước tính / tháng' : 'Est. Net Savings / mo', val: formatUsdFromCents(result.estimatedNetMonthlySavingsCents), accent: true },
    { label: isVi ? 'Thời gian hòa vốn' : 'Break-Even Payback', val: days, accent: false },
    { label: isVi ? 'Hoa hồng đối tác mô hình / tháng' : 'Modeled Partner Comm. / mo', val: formatUsdFromCents(result.modeledPartnerCommissionMonthlyCents), accent: false },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((kpi) => (
        <div key={kpi.label} className="rounded-xl border border-dashed border-border bg-muted p-4 space-y-1">
          <p className="text-xs text-muted-foreground">{kpi.label}</p>
          <p className={`font-sans text-xl font-bold tabular-nums lining-nums ${kpi.accent ? 'text-primary' : 'text-foreground'}`}>
            {kpi.val}
          </p>
        </div>
      ))}
    </div>
  );
}

function ComparisonRoiTable({ pair, isVi }: { readonly pair: SaasComparisonRoiResult; readonly isVi: boolean }) {
  const fmtMoney = (res: SaasRoiCalculationResult, cents: number) =>
    res.isUnverified ? '—' : formatUsdFromCents(cents);
  const fmtDays = (res: SaasRoiCalculationResult) =>
    res.breakEvenDays !== null ? `${res.breakEvenDays}d` : '—';
  const rows = [
    { label: isVi ? 'Chi phí SaaS ước tính / tháng' : 'Est. SaaS Spend / mo', l: fmtMoney(pair.leftResult, pair.leftResult.estimatedSaasSpendMonthlyCents), r: fmtMoney(pair.rightResult, pair.rightResult.estimatedSaasSpendMonthlyCents) },
    { label: isVi ? 'Tiết kiệm ròng ước tính / tháng' : 'Est. Net Monthly Savings', l: fmtMoney(pair.leftResult, pair.leftResult.estimatedNetMonthlySavingsCents), r: fmtMoney(pair.rightResult, pair.rightResult.estimatedNetMonthlySavingsCents) },
    { label: isVi ? 'Ngày hòa vốn' : 'Break-Even Days', l: fmtDays(pair.leftResult), r: fmtDays(pair.rightResult) },
    { label: isVi ? 'Hoa hồng đối tác mô hình / tháng' : 'Modeled Partner Comm. / mo', l: fmtMoney(pair.leftResult, pair.leftResult.modeledPartnerCommissionMonthlyCents), r: fmtMoney(pair.rightResult, pair.rightResult.modeledPartnerCommissionMonthlyCents) },
  ];
  return (
    <div tabIndex={0} className="overflow-x-auto rounded-xl border border-dashed border-border bg-muted p-3">
      <table className="w-full min-w-[480px] text-sm">
        <thead>
          <tr className="border-b border-border text-xs text-muted-foreground">
            <th className="py-2 pr-4 text-left font-semibold">{isVi ? 'Chỉ số (ESTIMATED)' : 'Metric (ESTIMATED)'}</th>
            <th className="py-2 px-3 text-right font-semibold">{pair.leftResult.brandName}</th>
            <th className="py-2 pl-3 text-right font-semibold">{pair.rightResult.brandName}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border text-foreground">
          {rows.map((row) => (
            <tr key={row.label}>
              <td className="py-2.5 pr-4 text-xs text-muted-foreground">{row.label}</td>
              <td className="py-2.5 px-3 text-right font-sans font-semibold tabular-nums lining-nums">{row.l}</td>
              <td className="py-2.5 pl-3 text-right font-sans font-semibold tabular-nums lining-nums">{row.r}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type ComputedRoiState =
  | { readonly kind: 'review'; readonly result: SaasRoiCalculationResult }
  | { readonly kind: 'compare'; readonly pair: SaasComparisonRoiResult };

function resolvePrimaryResult(computed: ComputedRoiState): SaasRoiCalculationResult | null {
  if (computed.kind === 'review') {
    return computed.result.isUnverified ? null : computed.result;
  }
  const { leftResult, rightResult } = computed.pair;
  if (leftResult.isUnverified && rightResult.isUnverified) return null;
  return leftResult.isUnverified ? rightResult : leftResult;
}

export function GeoDeterministicRoiCalculator(props: GeoDeterministicRoiCalculatorProps) {
  const { mode, model } = props;
  const isVi = model.locale === 'vi';
  const preset = useMemo(() => resolveSaasRoiPreset(model.slug), [model.slug]);

  const [monthlyUnits, setMonthlyUnits] = useState<number>(preset.defaultUnits);
  const [teamSeats, setTeamSeats] = useState<number>(1);
  const [hourlyLaborRateCents, setHourlyLaborRateCents] = useState<number>(3_500);
  const [usageMode, setUsageMode] = useState<RoiUsageMode>('scheduled_recurring');
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');

  const overrides = useMemo(
    () => ({ monthlyUnits, teamSeats, hourlyLaborRateCents, usageMode }),
    [monthlyUnits, teamSeats, hourlyLaborRateCents, usageMode],
  );
  const computed = useMemo<ComputedRoiState>(
    () =>
      mode === 'review'
        ? { kind: 'review', result: computeReviewPageRoi(model, overrides) }
        : { kind: 'compare', pair: computeDeterministicComparisonRoi(model, overrides) },
    [mode, model, overrides],
  );

  const primaryResult = resolvePrimaryResult(computed);
  if (!primaryResult) {
    const label = mode === 'review' ? model.brandName : model.heading;
    return <UnverifiedRoiNotice brandName={label} isVi={isVi} />;
  }
  const tierInfo = leadTierMeta(primaryResult.leadTier, isVi);

  const handleCopyMarkdown = async () => {
    const roiBlock = buildDeterministicRoiMarkdownBlock(
      model.locale,
      computed.kind === 'review' ? computed.result : computed.pair,
    );
    const seatLabel = isVi ? 'ghế' : 'seat(s)';
    const report = [
      `# ${model.heading}`, '', `> ${model.disclosureText}`, '',
      `- **Canonical URL:** ${DEFAULT_GEO_BASE_URL}${model.canonicalPath}`,
      `- **Workload:** ${monthlyUnits} ${isVi ? preset.unitLabelVi : preset.unitLabelEn} | ${teamSeats} ${seatLabel} | ${formatUsdFromCents(hourlyLaborRateCents)}/h | \`${usageMode}\``,
      '', roiBlock,
    ].join('\n');
    try {
      if (!navigator?.clipboard?.writeText) { setCopyState('error'); return; }
      await navigator.clipboard.writeText(report);
      setCopyState('copied');
    } catch {
      setCopyState('error');
    }
  };

  return (
    <section
      aria-label={isVi ? 'Bộ tính ROI & Hòa vốn SaaS tất định' : 'Deterministic SaaS ROI Calculator'}
      className="rounded-2xl border border-dashed border-border bg-card p-6 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
        <div className="space-y-1">
          <span className="inline-flex items-center rounded-full border border-dashed border-border bg-muted px-3 py-1 text-xs font-semibold text-foreground">
            {isVi ? '◆ ESTIMATED • Ước tính mô hình tất định (<1ms, 0 LLM)' : '◆ ESTIMATED • Deterministic Benchmark (<1ms, 0 LLM)'}
          </span>
          <h2 className="text-lg font-bold leading-relaxed text-foreground">
            {isVi ? `Tính ROI & Ngày Hòa Vốn: ${preset.labelVi}` : `ROI & Break-Even Calculator: ${preset.labelEn}`}
          </h2>
        </div>
        <span className="font-mono text-[11px] text-muted-foreground">ZAI-POL-001 • INTEGER_USD_CENTS</span>
      </div>

      <RoiControlsPanel
        isVi={isVi} sliderId={`geo-roi-workload-${model.slug}`} preset={preset}
        monthlyUnits={monthlyUnits} teamSeats={teamSeats}
        hourlyLaborRateCents={hourlyLaborRateCents} usageMode={usageMode}
        onUnits={(v) => {
          setMonthlyUnits(v);
          setCopyState('idle');
          dispatchGeoRoiState({ slug: model.slug, mode, monthlyUnits: v, teamSeats, hourlyLaborRateCents, usageMode });
        }}
        onSeats={(v) => {
          setTeamSeats(v);
          setCopyState('idle');
          dispatchGeoRoiState({ slug: model.slug, mode, monthlyUnits, teamSeats: v, hourlyLaborRateCents, usageMode });
        }}
        onRate={(v) => {
          setHourlyLaborRateCents(v);
          setCopyState('idle');
          dispatchGeoRoiState({ slug: model.slug, mode, monthlyUnits, teamSeats, hourlyLaborRateCents: v, usageMode });
        }}
        onUsageMode={(v) => {
          setUsageMode(v);
          setCopyState('idle');
          dispatchGeoRoiState({ slug: model.slug, mode, monthlyUnits, teamSeats, hourlyLaborRateCents, usageMode: v });
        }}
      />

      {computed.kind === 'review' ? (
        <ReviewKpiGrid result={computed.result} isVi={isVi} />
      ) : (
        <ComparisonRoiTable pair={computed.pair} isVi={isVi} />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background p-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-foreground">
            {tierInfo.label}{' '}
            <span className="font-sans tabular-nums lining-nums text-primary">({primaryResult.leadScore}/100)</span>
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">{tierInfo.note}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={handleCopyMarkdown}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground">
            {isVi ? 'Sao chép Báo cáo ROI (Markdown)' : 'Copy ROI Report (Markdown)'}
          </button>
          {copyState === 'copied' ? (
            <span role="status" className="text-xs font-medium text-primary">
              {isVi ? 'Đã sao chép Markdown' : 'Copied Markdown'}
            </span>
          ) : null}
          {copyState === 'error' ? (
            <span role="alert" className="text-xs font-medium text-foreground">
              {isVi ? 'Không thể truy cập clipboard' : 'Clipboard unavailable'}
            </span>
          ) : null}
        </div>
      </div>

      <details className="rounded-xl border border-border bg-background px-4 py-1">
        <summary className="flex min-h-[44px] cursor-pointer items-center text-xs font-medium text-muted-foreground">
          {isVi ? 'Công thức & Nguồn gốc dữ liệu (Provenance Inspector)' : 'Formula & Data Provenance Inspector'}
        </summary>
        <div className="space-y-1 pb-3 font-mono text-[11px] text-muted-foreground">
          <p>evidenceState: {primaryResult.evidenceState} | policy: {primaryResult.policyRuleId}</p>
          <p>presetId: {primaryResult.presetId} | verifiedAtIso: {primaryResult.verifiedAtIso}</p>
          <p>basis: {primaryResult.calculationBasis}</p>
          <p>sha256: {primaryResult.evidenceDigestSha256}</p>
        </div>
      </details>
    </section>
  );
}
