import type { Metadata } from 'next';
import { M08ScreenSwitch } from '@/components/stitch/v2/m08/m08-screen-switch';
import { PricingRoiCalculator } from '@/components/stitch/screens/pricing/view/pricing-roi-calculator';
import { buildCorePagePayload } from '@/seed/aeo';
import { isVnPaymentRailsEnabled } from '@/seed/config/flags';
import { PUBLIC_PRODUCT_TRUTH } from '@/seed/config/public-product-truth';
import { getDefaultPublicOrigin } from '@/seed/domain';
import { normalizeAeoLocale } from '@/tree/aeo';
import { DualReadPageSection } from '@/forest/components/aeo';

const COUNTS = PUBLIC_PRODUCT_TRUTH.counts;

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
    ? `Bảng Giá ZAi Safety Shield v3 (95.5%), VIP MASTER White-Label Trọn Đời (${COUNTS.zaiCliTopCommands} CLI + ${COUNTS.dualTotalMcpTools} Dual MCP) & Apache-2.0 BYOC + ZAi MCP Key — Sophia AI Factory`
    : `Pricing: ZAi Safety Shield v3 (95.5%), VIP MASTER Lifetime White-Label (${COUNTS.zaiCliTopCommands} CLI + ${COUNTS.dualTotalMcpTools} Dual MCP) & Apache-2.0 BYOC + ZAi MCP Key — Sophia AI Factory`;
  const description = isVi
    ? `Bảng giá minh bạch 4 gói Starter (Tự Cài Apache-2.0 $0), Growth, Premium và VIP MASTER Bàn giao White-Label Trọn Đời — hoàn tiền 100% trong 14 ngày (1-Key $10 FAL_KEY BYOK, 0% phí trung gian, ZAi Marketing Kit ${COUNTS.zaiCliTopCommands} CLI + ${COUNTS.zaiMktSubcommands} zai mkt & ${COUNTS.dualTotalMcpTools} Dual MCP: ${COUNTS.zaiLocalMcpTools} zai-local [${COUNTS.zaiCoreProfileMcpTools}-Core] + ${COUNTS.sophiaCloudMcpTools} Sophia /api/mcp, Black-Box ZAI_MCP_KEY / RemoteZAiMcpAdapter, Broadcast Mastering -14 LUFS / -1.0 dBTP, SceneTakeLock BYOK Budget Guard, Claude Code Director Mode $0 token LLM thêm, 24/7 zai sentinel, SQLite WAL 127.0.0.1:4310, BYOS R2 & Sovereign White-Label). Tích hợp ZAi Safety Shield v3 (95.5%), Dual-Read GEO Hub (/review · /compare · /best · /deals) & Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key.`
    : `Transparent pricing across Starter (Self-Host Apache-2.0 $0), Growth, Premium, and VIP MASTER One-Time Lifetime White-Label Handover — 14-day full refund (1-Key $10 FAL_KEY BYOK, 0% intermediary fees, ZAi Marketing Kit ${COUNTS.zaiCliTopCommands} CLI + ${COUNTS.zaiMktSubcommands} zai mkt & ${COUNTS.dualTotalMcpTools} Dual MCP: ${COUNTS.zaiLocalMcpTools} zai-local [${COUNTS.zaiCoreProfileMcpTools}-Core] + ${COUNTS.sophiaCloudMcpTools} Sophia /api/mcp, Black-Box ZAI_MCP_KEY / RemoteZAiMcpAdapter, -14 LUFS / -1.0 dBTP Broadcast Mastering, SceneTakeLock BYOK Budget Guard, Claude Code Director Mode at $0 extra LLM cost, 24/7 zai sentinel, 127.0.0.1:4310 SQLite WAL, BYOS R2 & Sovereign White-Label). Includes ZAi Safety Shield v3 (95.5%), Dual-Read GEO Hub (/review · /compare · /best · /deals) & Apache-2.0 BYOC + Turnkey SOPs & ZAi MCP Key.`;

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
