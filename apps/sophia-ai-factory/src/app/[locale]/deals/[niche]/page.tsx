/**
 * Programmatic GEO Direct-Brand SaaS Deals Hub (/[locale]/deals/[niche]).
 *
 * Zen Design OS V2.1.0 (DS-MKT-01) compliant: semantic tokens only, zero raw hex,
 * Google Sans Flex + JetBrains Mono (coupon codes/hashes/IDs only), >=44px touch targets,
 * bilingual VI/EN, FTC #ad disclosure, Schema.org ItemList + FAQPage JSON-LD, and /md companion.
 *
 * @module app/[locale]/deals/[niche]/page
 */

import { Link } from '@/navigation';
import {
  buildDealsNicheJsonLd,
  resolveGeoDealsNichePage,
  serializeJsonLdSafe,
} from '@/tree/affiliate/geo-landing';

interface DealsNichePageProps {
  params: Promise<{ locale: string; niche: string }>;
  searchParams?: Promise<{ track?: string | string[]; intent?: string | string[] }>;
}

function firstParam(value?: string | string[]): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return typeof value === 'string' ? value : null;
}

export default async function GeoDealsNichePage({ params, searchParams }: DealsNichePageProps) {
  const { locale, niche } = await params;
  const resolvedSearch = searchParams ? await searchParams : undefined;
  const trackCode = firstParam(resolvedSearch?.track);
  const highIntentDirect = firstParam(resolvedSearch?.intent) === 'direct';

  const model = resolveGeoDealsNichePage(niche, {
    locale,
    trackCode,
    highIntentDirect,
    creatorAffiliateCodeBound: Boolean(trackCode),
  });
  const isVi = model.locale === 'vi';
  const jsonLd = serializeJsonLdSafe(buildDealsNicheJsonLd(model));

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
              {isVi ? 'ƯU ĐÃI ĐỐI TÁC TRỰC TIẾP • 2026' : 'DIRECT-BRAND SAAS DEALS • 2026'}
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

        <section className="grid gap-4 md:grid-cols-2">
          {model.deals.map((deal) => (
            <article
              key={deal.slug}
              className="flex flex-col justify-between rounded-2xl border border-border bg-card p-6 space-y-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-foreground">{deal.name}</h2>
                  <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">
                    {deal.directPlatform}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">{deal.offerSummary}</p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-base font-bold tabular-nums text-foreground">
                    ${deal.startingPriceUsd}
                    {isVi ? '/tháng' : '/mo'}
                  </span>
                  {deal.vanityCouponCode ? (
                    <span className="rounded-lg border border-border bg-muted px-2.5 py-1 font-mono text-xs font-semibold text-foreground">
                      {deal.vanityCouponCode}
                    </span>
                  ) : null}
                  {deal.directHighIntentAllowed ? (
                    <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-[11px] font-medium text-primary">
                      {isVi ? 'Hỗ trợ 1-Hop Direct' : '1-Hop Direct Ready'}
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <a
                  href={deal.cta.href}
                  rel={deal.cta.rel}
                  target="_blank"
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
                >
                  {deal.cta.label}
                </a>
                <Link
                  href={`/review/${deal.slug}`}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border bg-background px-4 text-sm font-semibold text-foreground"
                >
                  {isVi ? 'Đánh giá' : 'Review'}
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
              href={`/best/${model.relatedCategorySlug}`}
              className="inline-flex min-h-[44px] items-center underline underline-offset-4 hover:text-foreground"
            >
              {isVi ? 'Xem Bảng Xếp Hạng Danh Mục' : 'View Category Rankings'}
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
