import type { Metadata } from 'next';
import { getDefaultPublicOrigin } from '@/seed/domain';

const SITE_URL = getDefaultPublicOrigin();

export async function buildHomeMetadata(locale: string): Promise<Metadata> {
  const isVi = locale !== 'en';
  const normalizedLocale = isVi ? 'vi' : 'en';
  const title = isVi
    ? 'Sophia AI Factory — 1 Khóa $10 FAL_KEY, Video Affiliate 9:16 Split-Screen, 12 Ngôn Ngữ & 5-Gate Viral'
    : 'Sophia AI Factory — 1-Key $10 FAL_KEY, 9:16 Split-Screen Affiliate Video, 12 Languages & 5-Gate Viral';
  const description = isVi
    ? 'Nhà máy Video Affiliate Direct-Brand (không cần Shopify) với 1 khóa $10 FAL_KEY ($0/tháng thuê bao AI) + Thang Vốn Auto-Tier ($0.00 Flow GPU Probe → ~$0.28 4-Beat → ~$0.65 Motion Pro & V_BE), ZAi Safety Shield v3 (95.5%) & 5-Layer ZAiKit OS (6 hạ tầng Direct-Brand SaaS), Split-Screen 60/40, 16:9→9:16 Auto-Clipper, 3-in-1 Hook Matrix (-38% đến -55%), 12 ngôn ngữ, Edge Coupon-Lock (<4KB), 5-Gate Viral & Zero-Payout đối soát $ trực tiếp (0% phí sàn).'
    : 'Autonomous Direct-Brand Affiliate Video Factory (Zero Shopify Required) powered by 1-Key $10 FAL_KEY ($0/mo AI subscriptions) + Auto-Tier Capital Ladder ($0.00 Flow GPU Probe → ~$0.28 4-Beat → ~$0.65 Motion Pro & V_BE), ZAi Safety Shield v3 (95.5%) & 5-Layer ZAiKit OS (6 Direct-Brand SaaS stacks), 9:16 Split-Screen 60/40, 16:9→9:16 Auto-Clipper, 3-in-1 Hook Matrix (-38% to -55%), 12 native languages, <4KB Edge Coupon-Lock, 5-Gate Viral & Zero-Payout Direct $ Reconciliation (0% platform fee).';
  const url = `${SITE_URL}/${normalizedLocale}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
      locale: isVi ? 'vi_VN' : 'en_US',
      url,
      siteName: 'Sophia AI Factory',
      images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'Sophia AI Factory' }],
    },
    twitter: { card: 'summary_large_image', title, description, images: ['/og-image.png'] },
    alternates: {
      canonical: url,
      languages: {
        en: `${SITE_URL}/en`,
        vi: `${SITE_URL}/vi`,
        'x-default': `${SITE_URL}/en`,
      },
    },
  };
}
