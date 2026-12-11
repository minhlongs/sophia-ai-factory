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
    ? 'Tính năng & Quy trình 5 Chặng — Sophia AI Factory'
    : 'Features & 5-Stage Pipeline — Sophia AI Factory';
  const description = isVi
    ? '39 động cơ AI trong 5 chặng khép kín, 100% BYOK giá gốc và điều khiển qua Telegram @Sophia_Bbot.'
    : '39 AI engines across 5 automated stages, 100% wholesale BYOK, and Telegram @Sophia_Bbot control.';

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
