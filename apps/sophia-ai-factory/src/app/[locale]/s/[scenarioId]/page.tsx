/**
 * Public Board-Ready SaaS TCO & ROI Scenario Permalink Page (/[locale]/s/[scenarioId]).
 *
 * Zen Design OS V2.1.0 (DS-MKT-01) compliant: semantic tokens only, Google Sans Flex
 * `tabular-nums lining-nums` for KPIs, JetBrains Mono strictly for scenarioId/codes,
 * >=44px touch targets, bilingual VI/EN, neutral editorial header support, 2-sided
 * Pros/Cons, verified partner coupon code, and 3 complementary adjacent stack tools.
 *
 * @module app/[locale]/s/[scenarioId]/page
 */

import { headers } from 'next/headers';
import { Link } from '@/navigation';
import { getD1 } from '@/seed/db/client';
import {
  formatUsdFromCents,
  resolveGeoComparisonPage,
  resolveGeoReviewPage,
  type RoiUsageMode,
} from '@/tree/affiliate/geo-landing';
import { getCuratedSaasProgramBySlug } from '@/tree/affiliate/offers/curated-saas-directory';
import {
  planAdjacentSaasCrossSells,
  resolveEditorialSurfaceBranding,
  type PlannedCrossSellRecommendation,
} from '@/tree/affiliate/b2b-vault';
import { getB2bScenarioById, type B2bSavedScenarioRecord } from '@/forest/b2b-vault';

interface ScenarioPermalinkPageProps {
  params: Promise<{ locale: string; scenarioId: string }>;
  searchParams?: Promise<{ verified?: string | string[] }>;
}

function firstParam(value?: string | string[]): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return typeof value === 'string' ? value : null;
}

function formatUsageMode(mode: RoiUsageMode, isVi: boolean): string {
  if (mode === 'one_off') return isVi ? 'Chạy thử 1 lần' : 'One-Off Project';
  if (mode === 'ai_automation_continuous') {
    return isVi ? 'Tự động hóa AI 24/7' : 'Continuous AI Automation';
  }
  return isVi ? 'Định kỳ hàng tuần' : 'Scheduled Recurring';
}

function ScenarioNotFoundView({ isVi }: { readonly isVi: boolean }) {
  return (
    <main className="min-h-screen bg-background px-4 py-12 text-foreground">
      <div className="mx-auto max-w-3xl rounded-2xl border border-border bg-card p-8 space-y-4">
        <p className="font-mono text-xs text-muted-foreground">SCENARIO_NOT_FOUND</p>
        <h1 className="text-2xl font-bold text-foreground">
          {isVi ? 'Không tìm thấy kịch bản TCO đã lưu' : 'Saved TCO Scenario Not Found'}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {isVi
            ? 'Liên kết kịch bản này không tồn tại hoặc đã hết hạn. Bạn có thể tạo báo cáo TCO mới từ trang đánh giá SaaS.'
            : 'This scenario permalink does not exist. You can generate a fresh deterministic TCO report from any SaaS review page.'}
        </p>
        <Link
          href="/best/ai-video-tools"
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
        >
          {isVi ? 'Khám phá danh mục SaaS xác minh' : 'Explore Verified SaaS Benchmarks'}
        </Link>
      </div>
    </main>
  );
}

function ScenarioKpiCards({
  scenario,
  isVi,
}: {
  readonly scenario: B2bSavedScenarioRecord;
  readonly isVi: boolean;
}) {
  const annualSavingsCents = scenario.estimatedSavingsCents * 12;
  return (
    <section className="grid gap-4 sm:grid-cols-3">
      <div className="rounded-2xl border border-border bg-card p-5 space-y-1">
        <p className="text-xs font-medium text-muted-foreground">
          {isVi ? 'Chi phí SaaS ước tính / tháng' : 'Estimated SaaS Spend / mo'}
        </p>
        <p className="font-sans text-2xl font-bold tabular-nums lining-nums text-foreground">
          {formatUsdFromCents(scenario.estimatedSpendCents)}
        </p>
      </div>
      <div className="rounded-2xl border border-border bg-card p-5 space-y-1">
        <p className="text-xs font-medium text-muted-foreground">
          {isVi ? 'Tiết kiệm ròng ước tính / năm' : 'Estimated Net Annual Savings'}
        </p>
        <p className="font-sans text-2xl font-bold tabular-nums lining-nums text-primary">
          {formatUsdFromCents(annualSavingsCents)}
        </p>
        <p className="text-xs tabular-nums lining-nums text-muted-foreground">
          ({formatUsdFromCents(scenario.estimatedSavingsCents)}/{isVi ? 'tháng' : 'mo'})
        </p>
      </div>
      <div className="rounded-2xl border border-border bg-card p-5 space-y-1">
        <p className="text-xs font-medium text-muted-foreground">
          {isVi ? 'Thời gian hòa vốn ước tính' : 'Estimated Break-Even'}
        </p>
        <p className="font-sans text-2xl font-bold tabular-nums lining-nums text-foreground">
          {scenario.breakEvenDays !== null ? `${scenario.breakEvenDays}d` : '—'}
        </p>
      </div>
    </section>
  );
}

function ScenarioPrimaryDealCard({
  primarySlug,
  title,
  couponCode,
  creatorRefCode,
  benchmarkHref,
  isVi,
}: {
  readonly primarySlug: string;
  readonly title: string;
  readonly couponCode: string | null;
  readonly creatorRefCode: string | null;
  readonly benchmarkHref: string;
  readonly isVi: boolean;
}) {
  const outboundHref = `/api/geo/b2b-vault/out/${encodeURIComponent(primarySlug)}${
    creatorRefCode ? `?track=${encodeURIComponent(creatorRefCode)}` : ''
  }`;
  return (
    <section
      aria-label={isVi ? 'Kích hoạt ưu đãi đối tác xác minh' : 'Primary Deal Activation'}
      className="rounded-2xl border border-border bg-card p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <span className="inline-flex items-center rounded-full border border-border bg-muted px-3 py-1 text-xs font-semibold text-foreground">
            {isVi ? 'KÍCH HOẠT ƯU ĐÃI ĐỐI TÁC XÁC MINH' : 'PRIMARY EVALUATED DEAL ACTIVATION'}
          </span>
          <h2 className="text-base font-bold text-foreground">
            {isVi ? `Triển khai ${title} với điều khoản đối tác xác minh` : `Activate ${title} with Verified Partner Terms`}
          </h2>
        </div>
        {couponCode ? (
          <span className="rounded-lg border border-border bg-muted px-3 py-1.5 text-xs text-foreground">
            {isVi ? 'Mã ưu đãi: ' : 'Verified Coupon: '}
            <strong className="font-mono font-semibold">{couponCode}</strong>
          </span>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <a
          href={outboundHref}
          rel="nofollow sponsored noopener noreferrer"
          target="_blank"
          data-testid="scenario-primary-deal-cta"
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm"
        >
          {isVi ? `Mở ưu đãi ${title} xác minh` : `Activate Verified ${title} Offer`}
        </a>
        <Link
          href={benchmarkHref}
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border bg-background px-5 py-2.5 text-sm font-semibold text-foreground hover:bg-muted"
        >
          {isVi ? 'Xem toàn bộ kiểm định' : 'Inspect Full Benchmark'}
        </Link>
      </div>
    </section>
  );
}

function ScenarioParametersSection({
  scenario,
  isVi,
}: {
  readonly scenario: B2bSavedScenarioRecord;
  readonly isVi: boolean;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-foreground">
          {isVi ? 'Tham Số Khối Lượng Đã Khóa' : 'Locked Workload Parameters'}
        </h2>
      </div>
      <dl className="grid gap-3 sm:grid-cols-4 text-sm">
        <div className="rounded-xl border border-border bg-muted p-3">
          <dt className="text-xs text-muted-foreground">{isVi ? 'Khối lượng / tháng' : 'Monthly Units'}</dt>
          <dd className="mt-1 font-semibold tabular-nums lining-nums text-foreground">
            {scenario.monthlyUnits.toLocaleString('en-US')}
          </dd>
        </div>
        <div className="rounded-xl border border-border bg-muted p-3">
          <dt className="text-xs text-muted-foreground">{isVi ? 'Số thành viên' : 'Team Seats'}</dt>
          <dd className="mt-1 font-semibold tabular-nums lining-nums text-foreground">
            {scenario.teamSeats}
          </dd>
        </div>
        <div className="rounded-xl border border-border bg-muted p-3">
          <dt className="text-xs text-muted-foreground">{isVi ? 'Chi phí nhân sự / giờ' : 'Hourly Rate'}</dt>
          <dd className="mt-1 font-semibold tabular-nums lining-nums text-foreground">
            {formatUsdFromCents(scenario.hourlyRateCents)}
          </dd>
        </div>
        <div className="rounded-xl border border-border bg-muted p-3">
          <dt className="text-xs text-muted-foreground">{isVi ? 'Chế độ vận hành' : 'Cadence'}</dt>
          <dd className="mt-1 font-semibold text-foreground">
            {formatUsageMode(scenario.usageMode, isVi)}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function ScenarioProsConsSection({
  pros,
  cons,
  isVi,
}: {
  readonly pros: readonly string[];
  readonly cons: readonly string[];
  readonly isVi: boolean;
}) {
  if (pros.length === 0 && cons.length === 0) return null;
  return (
    <section className="grid gap-4 md:grid-cols-2">
      <div className="rounded-2xl border border-border bg-card p-6 space-y-3">
        <h2 className="text-base font-semibold text-foreground">
          {isVi ? 'Ưu Điểm Xác Minh' : 'Verified Pros'}
        </h2>
        <ul className="space-y-2 text-sm leading-relaxed text-foreground">
          {pros.map((item, idx) => (
            <li key={idx} className="flex gap-2">
              <span aria-hidden="true" className="font-bold text-primary">+</span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-2xl border border-border bg-card p-6 space-y-3">
        <h2 className="text-base font-semibold text-foreground">
          {isVi ? 'Điểm Cần Cân Nhắc' : 'Trade-Offs & Cons'}
        </h2>
        <ul className="space-y-2 text-sm leading-relaxed text-muted-foreground">
          {cons.map((item, idx) => (
            <li key={idx} className="flex gap-2">
              <span aria-hidden="true" className="font-bold">-</span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function ScenarioComplementaryStackSection({
  tools,
  isVi,
}: {
  readonly tools: readonly PlannedCrossSellRecommendation[];
  readonly isVi: boolean;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-6 space-y-4">
      <div className="space-y-1">
        <h2 className="text-base font-semibold text-foreground">
          {isVi
            ? '3 Công Cụ Bổ Trợ Đề Xuất Cho B2B Stack Của Bạn'
            : '3 Recommended Complementary B2B Stack Tools'}
        </h2>
        <p className="text-xs text-muted-foreground">
          {isVi
            ? 'Chọn lọc từ danh mục Direct-Brand 7 phân khúc, tự động loại trừ công cụ bạn đã đánh giá.'
            : 'Selected from our 7-niche Direct-Brand directory, automatically excluding tools already in your scenario.'}
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {tools.map((rec) => (
          <article
            key={rec.program.slug}
            className="flex flex-col justify-between rounded-xl border border-border bg-muted p-4 space-y-3"
          >
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-primary">
                {isVi ? rec.roleLabelVi : rec.roleLabelEn}
              </p>
              <h3 className="text-base font-bold text-foreground">{rec.program.name}</h3>
              <p className="text-xs tabular-nums lining-nums text-muted-foreground">
                ${rec.program.verifiedStartingPriceUsd}/{isVi ? 'tháng' : 'mo'}
                {rec.program.vanityCouponCode ? (
                  <span className="ml-2 font-mono text-foreground">
                    {rec.program.vanityCouponCode}
                  </span>
                ) : null}
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {isVi ? rec.rationaleVi : rec.rationaleEn}
              </p>
            </div>
            <Link
              href={`/review/${rec.program.slug}`}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground hover:bg-card"
            >
              {isVi ? `Xem kiểm định ${rec.program.name}` : `Inspect ${rec.program.name} Benchmark`}
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}

async function resolveSafeHostHeader(): Promise<string | null> {
  try {
    const hdrs = await headers();
    return hdrs.get('host');
  } catch {
    return null;
  }
}

function resolveScenarioViewModel(scenario: B2bSavedScenarioRecord, locale: string, isVi: boolean) {
  const primarySlug =
    scenario.mode === 'compare'
      ? (scenario.slug.split('-vs-')[0] ?? scenario.slug)
      : scenario.slug;
  const program = getCuratedSaasProgramBySlug(primarySlug);
  const reviewModel = scenario.mode === 'review' ? resolveGeoReviewPage(scenario.slug, { locale }) : null;
  const compareModel = scenario.mode === 'compare' ? resolveGeoComparisonPage(scenario.slug, { locale }) : null;
  const title = reviewModel?.brandName ?? compareModel?.heading ?? program?.name ?? scenario.slug;
  const pros = reviewModel?.pros ?? (isVi ? program?.prosVi : program?.prosEn) ?? [];
  const cons = reviewModel?.cons ?? (isVi ? program?.consVi : program?.consEn) ?? [];
  const couponCode = reviewModel?.vanityCouponCode ?? program?.vanityCouponCode ?? null;
  const watchedSlugs =
    scenario.mode === 'compare'
      ? [scenario.slug, ...scenario.slug.split('-vs-').filter(Boolean)]
      : [scenario.slug, primarySlug];
  const complementaryTools = planAdjacentSaasCrossSells({
    primaryNiche: program?.niche ?? 'ai_video',
    watchedSlugs,
    leadTier: scenario.leadTier,
    consentVerified: true,
    unsubscribedAt: null,
    mode: 'permalink_preview',
  });
  return { primarySlug, title, pros, cons, couponCode, complementaryTools };
}

export default async function SavedScenarioPermalinkPage({
  params,
  searchParams,
}: ScenarioPermalinkPageProps) {
  const { locale, scenarioId } = await params;
  const resolvedSearch = searchParams ? await searchParams : undefined;
  const isVi = locale === 'vi';
  const isVerifiedBanner = firstParam(resolvedSearch?.verified) === '1';

  const branding = resolveEditorialSurfaceBranding(await resolveSafeHostHeader());
  const db = await getD1();
  const scenario = db ? await getB2bScenarioById(db, scenarioId, branding.tenantScopeId) : null;
  if (!scenario) return <ScenarioNotFoundView isVi={isVi} />;

  const { primarySlug, title, pros, cons, couponCode, complementaryTools } =
    resolveScenarioViewModel(scenario, locale, isVi);
  const benchmarkHref =
    scenario.mode === 'compare' ? `/compare/${scenario.slug}` : `/review/${scenario.slug}`;

  return (
    <main className="min-h-screen bg-background px-4 py-10 text-foreground">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted px-4 py-3 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">{branding.brandName}</span>
          <span>{isVi ? branding.taglineVi : branding.taglineEn}</span>
        </div>

        {isVerifiedBanner ? (
          <div role="status" className="rounded-xl border border-primary/40 bg-card px-4 py-3 text-sm font-medium text-foreground">
            {isVi
              ? 'Email đã được xác nhận 2 lớp (Double Opt-In). Hệ thống 24/7 Price-Drift Watchdog & Stack Perks đã kích hoạt.'
              : 'Email Double Opt-In confirmed. Your 24/7 SaaS Price-Drift Watchdog & Verified Stack Perks are now active.'}
          </div>
        ) : null}

        <header className="space-y-3 border-b border-border pb-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold text-muted-foreground">
              {isVi ? 'BÁO CÁO TCO & ROI ĐÃ LƯU • ESTIMATED' : 'BOARD-READY TCO & ROI PERMALINK • ESTIMATED'}
            </span>
            <span className="font-mono text-xs text-muted-foreground">id:{scenario.scenarioId}</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            {isVi ? `Kịch Bản TCO & Hòa Vốn: ${title}` : `TCO & Break-Even Scenario: ${title}`}
          </h1>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {isVi
              ? 'Mô hình tính toán tất định (integer USD cents, 0 LLM) dùng cho đề xuất ngân sách nội bộ. Không phải cam kết doanh thu.'
              : 'Deterministic integer-cent TCO benchmark (0 LLM) prepared for internal budget review. Modeled estimates only.'}
          </p>
        </header>

        <ScenarioKpiCards scenario={scenario} isVi={isVi} />
        <ScenarioPrimaryDealCard
          primarySlug={primarySlug}
          title={title}
          couponCode={couponCode}
          creatorRefCode={scenario.creatorRefCode}
          benchmarkHref={benchmarkHref}
          isVi={isVi}
        />
        <ScenarioParametersSection scenario={scenario} isVi={isVi} />
        <ScenarioProsConsSection pros={pros} cons={cons} isVi={isVi} />
        <ScenarioComplementaryStackSection tools={complementaryTools} isVi={isVi} />

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6 text-xs text-muted-foreground">
          <Link
            href={scenario.mode === 'compare' ? `/compare/${scenario.slug}` : `/review/${scenario.slug}`}
            className="inline-flex min-h-[44px] items-center underline underline-offset-4 hover:text-foreground"
          >
            {isVi ? '← Quay lại trang kiểm định gốc' : '← Back to Full Benchmark Page'}
          </Link>
          <span className="font-mono text-[11px]">scenario:{scenario.scenarioId}</span>
        </footer>
      </div>
    </main>
  );
}
