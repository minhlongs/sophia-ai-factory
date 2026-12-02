import type { Metadata } from 'next';
import { M08ScreenSwitch } from '@/components/stitch/v2/m08/m08-screen-switch';
import { PricingRoiCalculator } from '@/components/stitch/screens/pricing/view/pricing-roi-calculator';
import { buildCorePagePayload } from '@/seed/aeo';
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
  return {
    title: isVi
      ? 'Bảng Giá & Hạn Mức BYOK — Sophia AI Factory'
      : 'Pricing & Governed BYOK Capacity — Sophia AI Factory',
    description: isVi
      ? 'Bảng giá minh bạch 4 gói Starter, Growth, Premium, Master và gói Pilot 14 ngày (1.990.000 VND). 100% BYOK giá gốc, thanh toán qua NOWPayments và PayOS.'
      : 'Transparent pricing across Starter, Growth, Premium, Master tiers and 14-Day Paid Pilot (1,990,000 VND). 100% wholesale BYOK with NOWPayments and PayOS billing.',
    alternates: {
      canonical: `/${m08Locale}/pricing`,
      languages: {
        vi: '/vi/pricing',
        en: '/en/pricing',
      },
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

  return (
    <M08ScreenSwitch
      locale={m08Locale}
      roiCalculatorSlot={<PricingRoiCalculator />}
      beforeFooterSlot={<DualReadPageSection payload={payload} />}
    />
  );
}
