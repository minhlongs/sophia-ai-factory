/**
 * Programmatic GEO Direct-Brand SaaS Review Page (/[locale]/review/[slug]).
 *
 * Zen Design OS V2.1.0 (DS-MKT-01) compliant: semantic tokens only, zero raw hex,
 * Google Sans Flex + JetBrains Mono (hashes/codes/IDs only), >=44px touch targets,
 * bilingual VI/EN, FTC #ad disclosure, Schema.org @graph JSON-LD, and /md companion.
 *
 * @module app/[locale]/review/[slug]/page
 */

import { Link } from '@/navigation';
import {
  buildReviewJsonLd,
  resolveGeoReviewPage,
  serializeJsonLdSafe,
  type GeoReviewPageModel,
} from '@/tree/affiliate/geo-landing';
import { GeoDeterministicRoiCalculator } from '@/components/geo/geo-deterministic-roi-calculator';
import { GeoB2bStackVaultCard } from '@/components/geo/geo-b2b-stack-vault-card';
import { resolveVaultGuardedCtaHref } from '@/tree/affiliate/b2b-vault';
import { GeoReviewWebMcpBridge } from './geo-review-webmcp-bridge';

interface ReviewPageProps {
  params: Promise<{ locale: string; slug: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

function firstParam(value?: string | string[]): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return typeof value === 'string' ? value : null;
}

function ReviewMetricsGrid({ model, isVi }: { model: GeoReviewPageModel; isVi: boolean }) {
  return (
    <section className="grid gap-4 sm:grid-cols-3">
      <div className="rounded-2xl border border-border bg-card p-5 space-y-1">
        <p className="text-xs font-medium text-muted-foreground">
          {isVi ? 'Giá khởi điểm xác minh' : 'Verified Starting Price'}
        </p>
        <p className="text-2xl font-bold tabular-nums text-foreground">
          ${model.startingPriceUsd}
          <span className="text-sm font-normal text-muted-foreground">
            {isVi ? '/tháng' : '/mo'}
          </span>
        </p>
      </div>
      <div className="rounded-2xl border border-border bg-card p-5 space-y-1">
        <p className="text-xs font-medium text-muted-foreground">
          {isVi ? 'Hoa hồng định kỳ trực tiếp' : 'Direct Recurring Rate'}
        </p>
        <p className="text-2xl font-bold tabular-nums text-foreground">
          {model.recurringPct}%
          <span className="ml-2 text-xs font-normal text-muted-foreground">
            ({model.cookieDays}d cookie)
          </span>
        </p>
      </div>
      <div className="rounded-2xl border border-border bg-card p-5 space-y-1">
        <p className="text-xs font-medium text-muted-foreground">
          {isVi ? 'Hạ tầng đối tác' : 'Direct Partner Rail'}
        </p>
        <p className="text-lg font-semibold text-foreground">{model.directPlatform}</p>
        {model.vanityCouponCode ? (
          <p className="text-xs text-muted-foreground">
            {isVi ? 'Mã ưu đãi: ' : 'Code: '}
            <span className="font-mono font-semibold text-foreground">
              {model.vanityCouponCode}
            </span>
          </p>
        ) : null}
      </div>
    </section>
  );
}

function ReviewProsConsSection({ model, isVi }: { model: GeoReviewPageModel; isVi: boolean }) {
  return (
    <section className="grid gap-4 md:grid-cols-2">
      <div className="rounded-2xl border border-border bg-card p-6 space-y-3">
        <h2 className="text-base font-semibold text-foreground">
          {isVi ? 'Ưu điểm nổi bật' : 'Verified Pros'}
        </h2>
        <ul className="space-y-2 text-sm leading-relaxed text-foreground">
          {model.pros.map((item, idx) => (
            <li key={idx} className="flex gap-2">
              <span aria-hidden="true" className="font-bold text-primary">
                +
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-2xl border border-border bg-card p-6 space-y-3">
        <h2 className="text-base font-semibold text-foreground">
          {isVi ? 'Điểm cần lưu ý' : 'Trade-offs & Cons'}
        </h2>
        <ul className="space-y-2 text-sm leading-relaxed text-muted-foreground">
          {model.cons.map((item, idx) => (
            <li key={idx} className="flex gap-2">
              <span aria-hidden="true" className="font-bold">
                -
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
        <p className="pt-2 text-xs leading-relaxed text-foreground">
          <strong className="font-semibold">{isVi ? 'Phù hợp nhất: ' : 'Best for: '}</strong>
          {model.bestFor}
        </p>
      </div>
    </section>
  );
}

function ReviewScenariosSection({ model, isVi }: { model: GeoReviewPageModel; isVi: boolean }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-6 space-y-3">
      <h2 className="text-base font-semibold text-foreground">
        {isVi
          ? 'Mô hình ước tính hoa hồng (Bear / Base / Bull — Không cam kết)'
          : 'Modeled Partner Scenarios (Bear / Base / Bull — Estimates Only)'}
      </h2>
      <p className="text-xs leading-relaxed text-muted-foreground">{model.modeledDisclaimer}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        {model.modeledScenarios.map((scenario) => (
          <div
            key={scenario.label}
            className="rounded-xl border border-border bg-muted p-4 space-y-1"
          >
            <p className="text-xs font-semibold text-muted-foreground">
              {scenario.label} ({scenario.activeReferrals} {isVi ? 'khách' : 'refs'})
            </p>
            <p className="text-xl font-bold tabular-nums text-foreground">
              ${scenario.estimatedMonthlyUsd}
              <span className="text-xs font-normal text-muted-foreground">
                {isVi ? '/tháng' : '/mo'}
              </span>
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

export default async function GeoReviewPage({ params, searchParams }: ReviewPageProps) {
  const { locale, slug } = await params;
  const resolvedSearch = searchParams ? await searchParams : undefined;
  const trackCode = firstParam(resolvedSearch?.track);
  const highIntentDirect = firstParam(resolvedSearch?.intent) === 'direct';

  const model = resolveGeoReviewPage(slug, {
    locale,
    trackCode,
    highIntentDirect,
    creatorAffiliateCodeBound: Boolean(trackCode),
  });
  const isVi = model.locale === 'vi';
  const jsonLd = serializeJsonLdSafe(buildReviewJsonLd(model));
  const outboundCtaHref = resolveVaultGuardedCtaHref(
    model.slug,
    model.cta.href,
    resolvedSearch,
  );

  return (
    <main className="min-h-screen bg-background px-4 py-10 text-foreground">
      <link
        rel="alternate"
        type="text/markdown"
        href={`/${model.locale}/review/${model.slug}/md`}
      />
      <GeoReviewWebMcpBridge model={model} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <div className="mx-auto max-w-4xl space-y-6">
        <div
          role="note"
          className="rounded-xl border border-border bg-muted px-4 py-3 text-xs leading-relaxed text-muted-foreground"
        >
          {model.disclosureText}
        </div>

        <header className="space-y-3 border-b border-border pb-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
              {isVi ? 'ĐÁNH GIÁ SAAS TRỰC TIẾP • 2026' : 'DIRECT-BRAND SAAS REVIEW • 2026'}
            </span>
            <a
              href={model.mdPath}
              className="inline-flex min-h-[44px] items-center rounded-lg border border-border bg-card px-3.5 text-xs font-medium text-foreground hover:bg-muted"
            >
              {isVi ? 'Bản Markdown cho AI Agent (.md)' : 'AI Agent Markdown (.md)'}
            </a>
          </div>
          <h1 className="text-3xl font-bold tracking-tight leading-snug text-foreground">
            {model.heading}
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">{model.subtitle}</p>
        </header>

        <ReviewMetricsGrid model={model} isVi={isVi} />

        <section className="rounded-2xl border border-border bg-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">{model.cta.badgeText}</span>
            {model.cta.trackingLinkId ? (
              <span className="font-mono text-xs text-muted-foreground">
                track:{model.cta.trackingLinkId}
              </span>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={outboundCtaHref}
              rel={model.cta.rel}
              target="_blank"
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm"
            >
              {model.cta.label}
            </a>
            <Link
              href={`/compare/${model.relatedCompareSlug}`}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border bg-background px-5 py-2.5 text-sm font-semibold text-foreground"
            >
              {isVi ? 'So sánh đối thủ trực tiếp' : 'Compare Alternatives'}
            </Link>
          </div>
          {model.cta.creatorBindingHint ? (
            <p className="rounded-xl border border-border bg-muted p-3 text-xs leading-relaxed text-muted-foreground">
              {model.cta.creatorBindingHint}
            </p>
          ) : null}
        </section>

        <ReviewProsConsSection model={model} isVi={isVi} />
        <GeoDeterministicRoiCalculator mode="review" model={model} />
        <GeoB2bStackVaultCard
          slug={model.slug}
          brandName={model.brandName}
          mode="review"
          locale={model.locale}
          creatorRef={trackCode}
        />
        <ReviewScenariosSection model={model} isVi={isVi} />

        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-foreground">
            {isVi ? 'Câu hỏi thường gặp' : 'Frequently Asked Questions'}
          </h2>
          {model.faqs.map((faq, idx) => (
            <article key={idx} className="rounded-2xl border border-border bg-card p-5 space-y-1.5">
              <h3 className="text-sm font-semibold text-foreground">{faq.question}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{faq.answer}</p>
            </article>
          ))}
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 text-xs text-muted-foreground">
          <div className="flex flex-wrap gap-3">
            <Link
              href={`/best/${model.relatedCategorySlug}`}
              className="inline-flex min-h-[44px] items-center underline underline-offset-4 hover:text-foreground"
            >
              {isVi ? 'Xem Top Công Cụ Cùng Nhóm' : 'Explore Best-In-Category'}
            </Link>
            <Link
              href={`/deals/${model.relatedDealsSlug}`}
              className="inline-flex min-h-[44px] items-center underline underline-offset-4 hover:text-foreground"
            >
              {isVi ? 'Xem Ưu Đãi Đối Tác' : 'Browse Verified Deals'}
            </Link>
            <Link
              href={`/compare/${model.relatedCompareSlug}`}
              className="inline-flex min-h-[44px] items-center underline underline-offset-4 hover:text-foreground"
            >
              {isVi ? 'Trang So Sánh Trực Tiếp' : 'Direct Comparison'}
            </Link>
          </div>
          <p className="font-mono text-[11px]">
            sha256:{model.evidenceDigestSha256.slice(0, 16)}
          </p>
        </footer>
      </div>
    </main>
  );
}
