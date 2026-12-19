import type { Metadata } from 'next';
import { M08ScreenSwitch } from '@/components/stitch/v2/m08/m08-screen-switch';
import { PricingRoiCalculator } from '@/components/stitch/screens/pricing/view/pricing-roi-calculator';
import { buildCorePagePayload } from '@/seed/aeo';
import { isVnPaymentRailsEnabled } from '@/seed/config/flags';
import { getDefaultPublicOrigin } from '@/seed/domain';
import { normalizeAeoLocale } from '@/tree/aeo';
import { DualReadPageSection } from '@/forest/components/aeo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params?: Promise<{ locale?: string }>;
}): Promise<Metadata> {
  const resolved = params ? await params : {};
  const isVi = resolved.locale !== 'en';
  const m08Locale = isVi ? 'vi' : 'en';
  const origin = getDefaultPublicOrigin();
  const canonical = `${origin}/${m08Locale}/pricing`;
  const title = isVi
    ? 'Bảng Giá & Hạn Mức BYOK — Sophia AI Factory'
    : 'Pricing & Governed BYOK Capacity — Sophia AI Factory';
  const description = isVi
    ? 'Bảng giá minh bạch 4 gói Starter, Growth, Premium, Master. 100% BYOK giá gốc, thanh toán tự động qua NOWPayments (USDT).'
    : 'Transparent pricing across Starter, Growth, Premium, and Master tiers. 100% wholesale BYOK with automated NOWPayments (USDT) billing.';

  return {
    title,
    description,
    alternates: {
      canonical,
      languages: {
        vi: `${origin}/vi/pricing`,
        en: `${origin}/en/pricing`,
        'x-default': `${origin}/vi/pricing`,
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

export default async function PricingRoute({
  params,
}: {
  params?: Promise<{ locale?: string }>;
}) {
  const resolved = params ? await params : {};
  const m08Locale = resolved.locale === 'en' ? 'en' : 'vi';
  const payload = buildCorePagePayload('pricing', normalizeAeoLocale(resolved.locale));

  const vnRailsEnabled = isVnPaymentRailsEnabled();

  return (
    <M08ScreenSwitch
      locale={m08Locale}
      vnRailsEnabled={vnRailsEnabled}
      roiCalculatorSlot={<PricingRoiCalculator />}
      beforeFooterSlot={<DualReadPageSection payload={payload} />}
    />
  );
}
