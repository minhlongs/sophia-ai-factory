/**
 * Programmatic & Curated GEO Direct-Brand SaaS Comparison Hub (/[locale]/compare/[slug]).
 *
 * Preserves curated Sophia comparisons while resolving `<toolA>-vs-<toolB>` pairs
 * from the verified Direct-Brand SaaS directory (eliminating legacy crypto fallbacks).
 *
 * @module app/[locale]/compare/[slug]/page
 */

import { GeoDeterministicRoiCalculator } from '@/components/geo/geo-deterministic-roi-calculator';
import { GeoB2bStackVaultCard } from '@/components/geo/geo-b2b-stack-vault-card';
import { Link } from '@/navigation';
import { resolveVaultGuardedCtaHref } from '@/tree/affiliate/b2b-vault';
import {
  buildComparisonJsonLd,
  resolveGeoComparisonPage,
  serializeJsonLdSafe,
} from '@/tree/affiliate/geo-landing';

interface ComparisonPageProps {
  params: Promise<{ locale: string; slug: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

function firstParam(value?: string | string[]): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return typeof value === 'string' ? value : null;
}

export default async function ProgrammaticComparisonPage({
  params,
  searchParams,
}: ComparisonPageProps) {
  const { locale, slug } = await params;
  const resolvedSearch = searchParams ? await searchParams : undefined;
  const trackCode = firstParam(resolvedSearch?.track);
  const highIntentDirect = firstParam(resolvedSearch?.intent) === 'direct';

  const model = resolveGeoComparisonPage(slug, {
    locale,
    trackCode,
    highIntentDirect,
    creatorAffiliateCodeBound: Boolean(trackCode),
  });
  const isVi = model.locale === 'vi';
  const jsonLd = serializeJsonLdSafe(buildComparisonJsonLd(model));

  return (
    <main className="min-h-screen bg-background px-4 py-10 text-foreground">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <div className="mx-auto max-w-4xl space-y-6">
        <div
          role="note"
          className="rounded-xl border border-border bg-muted px-4 py-3 text-xs leading-relaxed text-muted-foreground"
        >
          {model.disclosureText}
        </div>

        <header className="space-y-3 border-b border-border pb-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              {model.eyebrow}
            </p>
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

        {model.tldr ? (
          <section className="rounded-2xl border border-border bg-card p-6 space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-primary">
              {isVi ? 'Tóm Tắt Nhanh (TL;DR)' : 'Executive Summary (TL;DR)'}
            </h2>
            <ul className="space-y-2.5 text-sm leading-relaxed text-foreground">
              {model.tldr.map((bullet, idx) => (
                <li key={idx} className="flex gap-2.5">
                  <span aria-hidden="true" className="font-bold text-primary">
                    •
                  </span>
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {model.left && model.right ? (
          <section className="grid gap-4 md:grid-cols-2">
            {[model.left, model.right].map((side, idx) => (
              <article
                key={`${side.slug}-${idx}`}
                className="flex flex-col justify-between rounded-2xl border border-border bg-card p-6 space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-xl font-bold text-foreground">{side.name}</h2>
                    <span className="rounded-full border border-border bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                      {side.directPlatform}
                    </span>
                  </div>
                  <p className="text-2xl font-bold tabular-nums text-foreground">
                    ${side.startingPriceUsd}
                    <span className="text-xs font-normal text-muted-foreground">
                      {isVi ? '/tháng' : '/mo'}
                    </span>
                  </p>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {side.pricingSummary}
                  </p>
                  <p className="text-xs leading-relaxed text-foreground">
                    <strong>{isVi ? 'Phù hợp nhất: ' : 'Best for: '}</strong>
                    {side.bestFor}
                  </p>
                  <p className="text-xs tabular-nums text-muted-foreground">
                    {isVi
                      ? `Hoa hồng tham khảo: ${side.recurringPct}% • Cookie ${side.cookieDays} ngày`
                      : `Published partner terms: ${side.recurringPct}% recurring • ${side.cookieDays}d cookie`}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  <a
                    href={resolveVaultGuardedCtaHref(side.slug, side.cta.href, resolvedSearch)}
                    rel={side.cta.rel}
                    target="_blank"
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
                  >
                    {side.cta.label}
                  </a>
                  <Link
                    href={`/review/${side.slug}`}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border bg-background px-4 text-sm font-semibold text-foreground"
                  >
                    {isVi ? 'Đánh giá chi tiết' : 'Full Review'}
                  </Link>
                </div>
              </article>
            ))}
          </section>
        ) : null}

        <GeoDeterministicRoiCalculator mode="compare" model={model} />
        <GeoB2bStackVaultCard
          slug={model.slug}
          brandName={
            model.left && model.right ? `${model.left.name} vs ${model.right.name}` : model.slug
          }
          mode="compare"
          locale={model.locale}
          creatorRef={trackCode}
        />

        {model.faqs.map((faq, idx) => (
          <section key={idx} className="rounded-2xl border border-border bg-muted p-5 space-y-2">
            <h2 className="text-base font-semibold text-foreground">{faq.question}</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">{faq.answer}</p>
          </section>
        ))}

        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/register"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm"
          >
            {isVi ? 'Chạy Thử Pilot Ngay ($0 RaaS)' : 'Launch Free Pilot Now ($0 RaaS)'}
          </Link>
          <Link
            href="/video-studio"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground"
          >
            {isVi ? 'Xem Xưởng 34 Động Cơ AI' : 'Explore 34 AI Engines'}
          </Link>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 text-xs text-muted-foreground">
          <div className="flex flex-wrap gap-3">
            <Link
              href={`/best/${model.relatedCategorySlug}`}
              className="inline-flex min-h-[44px] items-center underline underline-offset-4 hover:text-foreground"
            >
              {isVi ? 'Top Công Cụ Theo Danh Mục' : 'Best-In-Category Rankings'}
            </Link>
            <Link
              href={`/deals/${model.relatedDealsSlug}`}
              className="inline-flex min-h-[44px] items-center underline underline-offset-4 hover:text-foreground"
            >
              {isVi ? 'Ưu Đãi Đối Tác Trực Tiếp' : 'Direct-Brand Deals'}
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
