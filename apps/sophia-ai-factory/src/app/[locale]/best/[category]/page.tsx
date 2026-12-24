/**
 * Programmatic GEO Best-In-Category SaaS Roundup (/[locale]/best/[category]).
 *
 * Zen Design OS V2.1.0 (DS-MKT-01) compliant: semantic tokens only, zero raw hex,
 * Google Sans Flex + JetBrains Mono (codes/hashes/IDs only), >=44px touch targets,
 * bilingual VI/EN, FTC #ad disclosure, Schema.org ItemList + FAQPage JSON-LD, and /md companion.
 *
 * @module app/[locale]/best/[category]/page
 */

import { Link } from '@/navigation';
import {
  buildBestCategoryJsonLd,
  resolveGeoBestCategoryPage,
  serializeJsonLdSafe,
} from '@/tree/affiliate/geo-landing';

interface BestCategoryPageProps {
  params: Promise<{ locale: string; category: string }>;
  searchParams?: Promise<{ track?: string | string[]; intent?: string | string[] }>;
}

function firstParam(value?: string | string[]): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return typeof value === 'string' ? value : null;
}

export default async function GeoBestCategoryPage({
  params,
  searchParams,
}: BestCategoryPageProps) {
  const { locale, category } = await params;
  const resolvedSearch = searchParams ? await searchParams : undefined;
  const trackCode = firstParam(resolvedSearch?.track);
  const highIntentDirect = firstParam(resolvedSearch?.intent) === 'direct';

  const model = resolveGeoBestCategoryPage(category, {
    locale,
    trackCode,
    highIntentDirect,
    creatorAffiliateCodeBound: Boolean(trackCode),
  });
  const isVi = model.locale === 'vi';
  const jsonLd = serializeJsonLdSafe(buildBestCategoryJsonLd(model));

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

        <header className="space-y-3 border-b border-border pb-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
              {isVi ? 'BẢNG XẾP HẠNG SAAS TRỰC TIẾP • 2026' : 'VERIFIED DIRECT-BRAND RANKINGS • 2026'}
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

        <section className="space-y-4">
          {model.entries.map((entry) => (
            <article
              key={entry.slug}
              className="rounded-2xl border border-border bg-card p-6 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold tabular-nums text-primary-foreground">
                      #{entry.rank}
                    </span>
                    <h2 className="text-xl font-bold text-foreground">{entry.name}</h2>
                    <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">
                      {entry.directPlatform}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {entry.pricingSummary}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold tabular-nums text-foreground">
                    ${entry.startingPriceUsd}
                    <span className="text-xs font-normal text-muted-foreground">
                      {isVi ? '/tháng' : '/mo'}
                    </span>
                  </p>
                  <p className="text-xs tabular-nums text-muted-foreground">
                    {entry.recurringPct}% • {entry.cookieDays}d cookie
                  </p>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-foreground">
                <strong>{isVi ? 'Phù hợp nhất: ' : 'Best for: '}</strong>
                {entry.bestFor}
                {entry.vanityCouponCode ? (
                  <span className="ml-2 text-muted-foreground">
                    • {isVi ? 'Mã: ' : 'Code: '}
                    <span className="font-mono font-semibold text-foreground">
                      {entry.vanityCouponCode}
                    </span>
                  </span>
                ) : null}
              </p>

              <div className="flex flex-wrap gap-3">
                <a
                  href={entry.cta.href}
                  rel={entry.cta.rel}
                  target="_blank"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
                >
                  {entry.cta.label}
                </a>
                <Link
                  href={`/review/${entry.slug}`}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border bg-background px-5 text-sm font-semibold text-foreground"
                >
                  {isVi ? 'Đọc đánh giá chi tiết' : 'Read Full Review'}
                </Link>
              </div>
            </article>
          ))}
        </section>

        <section className="space-y-3">
          {model.faqs.map((faq, idx) => (
            <article key={idx} className="rounded-2xl border border-border bg-muted p-5 space-y-1.5">
              <h2 className="text-sm font-semibold text-foreground">{faq.question}</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">{faq.answer}</p>
            </article>
          ))}
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 text-xs text-muted-foreground">
          <div className="flex flex-wrap gap-3">
            <Link
              href={`/compare/${model.relatedCompareSlug}`}
              className="inline-flex min-h-[44px] items-center underline underline-offset-4 hover:text-foreground"
            >
              {isVi ? 'So sánh trực tiếp 2 công cụ đầu bảng' : 'Compare Top Contenders'}
            </Link>
            <Link
              href={`/deals/${model.relatedDealsSlug}`}
              className="inline-flex min-h-[44px] items-center underline underline-offset-4 hover:text-foreground"
            >
              {isVi ? 'Xem Ưu Đãi & Mã Giảm Giá' : 'Browse Partner Deals'}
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
