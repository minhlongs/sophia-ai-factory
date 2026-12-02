import type { Metadata } from 'next';
import { NICHE_SLUGS } from '@/seed/config/niche-list';
import { buildNicheHubPayload } from '@/seed/aeo';
import { normalizeAeoLocale } from '@/tree/aeo';
import { JsonLdScript } from '@/forest/components/aeo';
import { M03ScreenSwitch } from '@/components/stitch/v2/m03/m03-screen-switch';
import { getNicheCard } from './niche-card-helpers';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const isVi = locale === 'vi';

  return {
    title: isVi
      ? `Video AI Cho ${NICHE_SLUGS.length} Ngành Nghề | Sophia AI Factory`
      : `AI Video for ${NICHE_SLUGS.length} Industries | Sophia AI Factory`,
    description: isVi
      ? `Tạo video AI chuyên nghiệp tự động cho ${NICHE_SLUGS.length} ngành nghề. Bất động sản, thương mại điện tử, tiền mã hóa, giáo dục, nhà hàng, và nhiều hơn nữa.`
      : `Create automated professional AI videos across ${NICHE_SLUGS.length} industries. Real estate, e-commerce, crypto, education, restaurants, and more.`,
    alternates: {
      languages: { en: '/en/ai-video', vi: '/vi/ai-video' },
      canonical: `/${isVi ? 'vi' : 'en'}/ai-video`,
    },
  };
}

export const dynamicParams = false;

export default async function AiVideoHubPage({ params }: PageProps) {
  const { locale } = await params;
  const isVi = locale === 'vi';
  const m03Locale = isVi ? 'vi' : 'en';
  const aeoPayload = buildNicheHubPayload(normalizeAeoLocale(locale));
  const niches = NICHE_SLUGS.map((slug) => getNicheCard(slug, isVi));

  return (
    <M03ScreenSwitch
      beforeFooterSlot={<JsonLdScript payload={aeoPayload} />}
      locale={m03Locale}
      niches={niches}
    />
  );
}
