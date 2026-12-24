import type { Metadata } from 'next';
import { M02ScreenSwitch } from '@/components/stitch/v2/m02/m02-screen-switch';
import { buildCorePagePayload } from '@/seed/aeo';
import { getDefaultPublicOrigin } from '@/seed/domain';
import { normalizeAeoLocale } from '@/tree/aeo';
import { JsonLdScript } from '@/forest/components/aeo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const isVi = locale !== 'en';
  const m02Locale = isVi ? 'vi' : 'en';
  const origin = getDefaultPublicOrigin();
  const canonical = `${origin}/${m02Locale}/features`;
  const title = isVi
    ? 'Tính Năng ZAi Safety Shield v3 (95.5%), Dual-Read GEO Hub, HyperFrames 60fps & 5-Gate Viral — Sophia AI Factory'
    : 'ZAi Safety Shield v3 (95.5%), Dual-Read GEO Hub, HyperFrames 60fps & 5-Gate Viral Features — Sophia AI Factory';
  const description = isVi
    ? '1 khóa $10 FAL_KEY ($0/tháng) + ZAi Safety Shield v3 (95.5% bảo vệ, 6 hạ tầng Direct-Brand SaaS: FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom — không cần Shopify, 2-hop ITP Guard & 24/7 zai sentinel) → Programmatic Dual-Read GEO Hub (/review, /compare, /best, /deals + /md) → HyperFrames 60fps (Apache-2.0), 16:9→9:16 Hysteresis Clipper, 5-Gate 12 Ngôn Ngữ & Zero-Payout Direct $ (0% phí sàn).'
    : '1-Key $10 FAL_KEY ($0/mo) + ZAi Safety Shield v3 (95.5% Protection, 6 Direct-Brand SaaS stacks: FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom — Zero Shopify Required, 2-Hop Cookie/ITP Guard & 24/7 zai sentinel) → Programmatic Dual-Read GEO Hub (/review, /compare, /best, /deals + /md) → HyperFrames 60fps (Apache-2.0), 16:9→9:16 Hysteresis Clipper, 5-Gate 12-Language Viral & Zero-Payout Direct $ (0% platform fee).';

  return {
    title,
    description,
    alternates: {
      canonical,
      languages: {
        vi: `${origin}/vi/features`,
        en: `${origin}/en/features`,
        'x-default': `${origin}/vi/features`,
      },
    },
    openGraph: {
      title,
      description,
      url: canonical,
      type: 'website',
      locale: isVi ? 'vi_VN' : 'en_US',
      siteName: 'Sophia AI Factory',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  };
}

export default async function FeaturesRoute({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const m02Locale = locale === 'en' ? 'en' : 'vi';
  const normalizedLocale = normalizeAeoLocale(locale);
  const basePayload = buildCorePagePayload('home', normalizedLocale);
  const aeoPayload = {
    ...basePayload,
    pageKey: `features-${normalizedLocale}`,
    canonicalUrl: `${basePayload.canonicalUrl}/features`,
  };

  return (
    <M02ScreenSwitch
      locale={m02Locale}
      beforeFooterSlot={<JsonLdScript payload={aeoPayload} />}
    />
  );
}
