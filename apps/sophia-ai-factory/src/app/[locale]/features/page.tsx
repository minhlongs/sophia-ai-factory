import type { Metadata } from 'next';
import { M02ScreenSwitch } from '@/components/stitch/v2/m02/m02-screen-switch';
import { buildCorePagePayload } from '@/seed/aeo';
import { PUBLIC_PRODUCT_TRUTH } from '@/seed/config/public-product-truth';
import { getDefaultPublicOrigin } from '@/seed/domain';
import { normalizeAeoLocale } from '@/tree/aeo';
import { JsonLdScript } from '@/forest/components/aeo';

const COUNTS = PUBLIC_PRODUCT_TRUTH.counts;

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
    ? `Tính Năng ZAi Safety Shield v3 (95.5%), ${COUNTS.zaiCliTopCommands} CLI + ${COUNTS.dualTotalMcpTools} Dual MCP, HyperFrames 60fps & Mastering -14 LUFS — Sophia AI Factory`
    : `ZAi Safety Shield v3 (95.5%), ${COUNTS.zaiCliTopCommands} CLI + ${COUNTS.dualTotalMcpTools} Dual MCP, HyperFrames 60fps & -14 LUFS Mastering Features — Sophia AI Factory`;
  const description = isVi
    ? `1 khóa $10 FAL_KEY ($0/tháng) + ZAi Safety Shield v3 (95.5% bảo vệ, ${COUNTS.directBrandStacks} hạ tầng Direct-Brand SaaS: FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom — không cần Shopify, 2-hop ITP Guard & 24/7 zai sentinel) + ${COUNTS.zaiCliTopCommands} lệnh CLI (+ ${COUNTS.zaiMktSubcommands} zai mkt) & ${COUNTS.dualTotalMcpTools} Dual MCP (${COUNTS.zaiLocalMcpTools} zai-local [${COUNTS.zaiCoreProfileMcpTools}-Core] + ${COUNTS.sophiaCloudMcpTools} Sophia /api/mcp, Black-Box ZAI_MCP_KEY / RemoteZAiMcpAdapter) → Programmatic Dual-Read GEO Hub (/review, /compare, /best, /deals + /md, GEO 40-word citability) → De-AI Talking-Head FX (48kHz foley, né khuôn mặt, 60fps shutter-blur), HyperFrames 60fps (Apache-2.0), Broadcast Mastering (-14 LUFS / -1.0 dBTP, C2PA), SceneTakeLock BYOK Budget Guard & YouTube Retention Correlator (1-Long -> 3-5 Shorts EDL).`
    : `1-Key $10 FAL_KEY ($0/mo) + ZAi Safety Shield v3 (95.5% Protection, ${COUNTS.directBrandStacks} Direct-Brand SaaS stacks: FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom — Zero Shopify Required, 2-Hop Cookie/ITP Guard & 24/7 zai sentinel) + ${COUNTS.zaiCliTopCommands} CLI commands (+ ${COUNTS.zaiMktSubcommands} zai mkt) & ${COUNTS.dualTotalMcpTools} Dual MCP tools (${COUNTS.zaiLocalMcpTools} zai-local [${COUNTS.zaiCoreProfileMcpTools}-Core] + ${COUNTS.sophiaCloudMcpTools} Sophia /api/mcp, Black-Box ZAI_MCP_KEY / RemoteZAiMcpAdapter) → Programmatic Dual-Read GEO Hub (/review, /compare, /best, /deals + /md, GEO 40-word citability) → De-AI Talking-Head FX (48kHz procedural foley, face-safe caption dodge, 60fps shutter-blur), HyperFrames 60fps (Apache-2.0), Broadcast Mastering (-14 LUFS / -1.0 dBTP, C2PA), SceneTakeLock BYOK Budget Guard & YouTube Retention Correlator (1-Long -> 3-5 Shorts EDL).`;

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
