import { Link } from '@/navigation';
import { ArrowRight, Radar, ShieldCheck, Terminal } from 'lucide-react';
import { NON_VN_USDT_JURISDICTION_NOTICE } from '@/seed/config/legal-brand-firewall';
import { PUBLIC_PRODUCT_TRUTH } from '@/seed/config/public-product-truth';

const COUNTS = PUBLIC_PRODUCT_TRUTH.counts;

interface GuideZaiRadarStripProps {
  readonly locale: 'vi' | 'en';
}

const HIGHLIGHTS_VI = [
  {
    id: 'zai-radar',
    badge: 'BƯỚC 0 · ZAi DEAL RADAR V3 (100% TRỰC TIẾP HÃNG SAAS)',
    title: '24 Kèo Trực Tiếp Hãng · Chặn Cứng 13+ Sàn Trung Gian · Chỉ Đối Soát $',
    body: 'Chỉ chấp nhận 5 hạ tầng trực tiếp hãng SaaS (In-House Direct, FirstPromoter qua cdn.firstpromoter.com/fpr.js, Rewardful, Tolt, PromoteKit; cùng hệ công cụ gắn trực tiếp web hãng như LemonSqueezy, Paddle, Tapfiliate, Reditus, Cello, LinkMink, LeadDyno, PostAffiliatePro, Everflow, Refersion, Tune) và chặn cứng 13+ sàn trung gian giữ tiền/chi trả hộ (PartnerStack, Impact, Dub Marketplace, CJ, ShareASale, Awin, ClickBank, Rakuten, Digistore24, JVZoo, WarriorPlus, AccessTrade, Partnerize). Sophia không giữ tiền hay Payout — chỉ đối soát $ (Bear/Base/Bull) để bạn tự rút $ trực tiếp tại cổng đối tác của hãng SaaS, kèm Logo an toàn CSP và nút Ẩn/Hoàn tác (Dismiss/Undo) theo workspace.',
    cta: 'Mở Radar v3 & Nạp 1 Chạm Vào /video-studio',
    href: '/video-studio',
    icon: Radar,
  },
  {
    id: 'node-in-node',
    badge: 'AUTO-TIER MARGIN GUARD · V_BE BREAK-EVEN',
    title: 'Bậc Thang Vốn $0.00 → ~$0.28 → ~$0.65 & Kiểm Định Lượt Xem Hoàn Vốn V_BE',
    body: 'Cổng Miếu Toán $0.00 tính lượt xem hoàn vốn V_BE và tự động khóa bậc vốn: Tier 0 Browser Flow Probe ($0.00) → Tier 1 4-Beat Standard (~$0.28; Probe ~$0.12–$0.19) → Tier 2 Motion Pro (~$0.65; ~$0.45–$0.68, KOL Hybrid ~$0.32–$0.45 vs $2.00 studio cũ). Ghép với 3-in-1 Multi-Hook Batch Matrix (-38% đến -55% BYOK), 60/40 Hook Bandit ngày 2 và PinnedCommentCopyCard 1 chạm.',
    cta: 'Kiểm định V_BE tại Video Studio',
    href: '/video-studio',
    icon: ShieldCheck,
  },
  {
    id: 'master-workstation',
    badge: 'ĐẶC QUYỀN VIP MASTER (WHITE-LABEL TRỌN ĐỜI)',
    title: `ZAi Safety Shield v3 (95.5%) + ${COUNTS.verifiedDeepScanDeals}-Deal MASTER Vault & War-Room Màn Hình Đơn`,
    body: `Gói MASTER tự cài 5 phút (~/.zai/bin/zai): ZAi Safety Shield v3 (95.5% Direct-Brand Protection + 2-Hop Cookie/ITP Guard & 24/7 Sentinel), ZAi Marketing Kit Harness (${COUNTS.zaiCliTopCommands} lệnh CLI gồm zai atoz & ${COUNTS.zaiMktSubcommands} lệnh zai mkt + ${COUNTS.dualTotalMcpTools} công cụ Dual Local/Cloud MCP [${COUNTS.zaiLocalMcpTools} zai-local hỗ trợ ${COUNTS.zaiCoreProfileMcpTools}-Core Profile + ${COUNTS.sophiaCloudMcpTools} Sophia Cloud /api/mcp] + Claude Code authoredCreativeOverrides Director Passthrough & Cổng Duyệt Người Thật Exit-7 bằng Option+A), hậu kỳ De-AI 48kHz reel-fx / verify-delivery (-14 LUFS / -1.0 dBTP) / yt-studio / geo-guard, Kho ${COUNTS.verifiedDeepScanDeals} Kèo MASTER Vault (100 FirstPromoter + 100 Rewardful + 147 In-House Direct), Màn Hình Đơn Terminal.app War-Room (Trái 56% Claude + Phải 44% Radar 10Hz) kèm Dashboard cục bộ 127.0.0.1:4310 — tự đồng bộ 4K UHD (1 Dài + 3 Ngắn) về /video-studio.`,
    cta: 'Xem 10 SOP Bàn Giao VIP MASTER',
    href: '/dashboard/docs/runbooks',
    icon: Terminal,
  },
] as const;

const HIGHLIGHTS_EN = [
  {
    id: 'zai-radar',
    badge: 'STEP 0 · ZAi DEAL RADAR V3 (100% DIRECT-BRAND SAAS)',
    title: '24 Direct-Brand Deals · Blocks 13+ Middleman Marketplaces · $ Reconciliation Only',
    body: 'Accepts only 5 direct-brand SaaS partner stacks (In-House Direct, FirstPromoter via cdn.firstpromoter.com/fpr.js, Rewardful, Tolt, PromoteKit; alongside direct brand-owned billing/tracking tools such as LemonSqueezy, Paddle, Tapfiliate, Reditus, Cello, LinkMink, LeadDyno, PostAffiliatePro, Everflow, Refersion, Tune) and hard-rejects 13+ intermediary payout marketplaces (PartnerStack, Impact, Dub Marketplace, CJ, ShareASale, Awin, ClickBank, Rakuten, Digistore24, JVZoo, WarriorPlus, AccessTrade, Partnerize). Zero Sophia payout custody — strictly tracks clicks/SubIDs and Bear/Base/Bull $ reconciliation so you self-withdraw directly on each SaaS brand portal, with CSP-safe logos and per-workspace Dismiss/Undo.',
    cta: 'Open Radar v3 & 1-Click Load into /video-studio',
    href: '/video-studio',
    icon: Radar,
  },
  {
    id: 'node-in-node',
    badge: 'AUTO-TIER MARGIN GUARD · V_BE BREAK-EVEN',
    title: 'Capital Ladder $0.00 → ~$0.28 → ~$0.65 & V_BE Break-Even Views',
    body: '$0.00 Sun Tzu Margin Guard computes V_BE break-even views and enforces the Auto-Tier Capital Ladder: Tier 0 Browser Flow Probe ($0.00) → Tier 1 4-Beat Standard (~$0.28; Probe ~$0.12–$0.19) → Tier 2 Motion Pro (~$0.65; ~$0.45–$0.68, KOL Hybrid ~$0.32–$0.45 vs $2.00 legacy). Paired with 3-in-1 Multi-Hook Batch Matrix (-38% to -55% BYOK), Day-2 60/40 Hook Bandit, and 1-Click PinnedCommentCopyCard.',
    cta: 'Verify V_BE in Video Studio',
    href: '/video-studio',
    icon: ShieldCheck,
  },
  {
    id: 'master-workstation',
    badge: 'VIP MASTER (LIFETIME WHITE-LABEL) EXCLUSIVE PERK',
    title: `ZAi Safety Shield v3 (95.5%) + ${COUNTS.verifiedDeepScanDeals}-Deal MASTER Vault & Single-Screen War-Room`,
    body: `MASTER unlocks the 5-minute self-install workstation (~/.zai/bin/zai): ZAi Safety Shield v3 (95.5% Direct-Brand Protection + 2-Hop Cookie/ITP Guard & 24/7 Sentinel), ZAi Marketing Kit Harness (${COUNTS.zaiCliTopCommands} CLI Commands including zai atoz & ${COUNTS.zaiMktSubcommands} zai mkt subcommands + ${COUNTS.dualTotalMcpTools} Dual Local/Cloud MCP Tools [${COUNTS.zaiLocalMcpTools} zai-local with ${COUNTS.zaiCoreProfileMcpTools}-Core Profile + ${COUNTS.sophiaCloudMcpTools} Sophia Cloud /api/mcp tools] + Claude Code authoredCreativeOverrides Director Passthrough & Option+A Exit-7 Human Approval Gate), 48kHz De-AI reel-fx / verify-delivery (-14 LUFS / -1.0 dBTP) / yt-studio / geo-guard, ${COUNTS.verifiedDeepScanDeals}-Deal MASTER Vault (100 FirstPromoter + 100 Rewardful + 147 In-House Direct), Single-Screen Terminal.app War-Room (Left 56% Claude + Right 44% 10Hz Radar) plus 127.0.0.1:4310 local dashboard — auto-syncing 4K UHD (1 Long + 3 Short) to /video-studio.`,
    cta: 'Read 10 VIP MASTER Handover SOPs',
    href: '/dashboard/docs/runbooks',
    icon: Terminal,
  },
] as const;

export function GuideZaiRadarStrip({ locale }: GuideZaiRadarStripProps) {
  const isVi = locale === 'vi';
  const items = isVi ? HIGHLIGHTS_VI : HIGHLIGHTS_EN;

  return (
    <div
      data-testid="guide-zai-radar-strip"
      className="mb-6 rounded-xl border border-primary/20 bg-primary/5 p-4 sm:p-5"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
        <div>
          <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
            <Radar className="h-3.5 w-3.5" aria-hidden="true" />
            {isVi
              ? 'Bước 0 · Zen Affiliate Intelligence (ZAi) v3 — Kèo Trực Tiếp Hãng & Đối Soát $'
              : 'Step 0 · Zen Affiliate Intelligence (ZAi) v3 — Direct-Brand Only & $ Reconciliation'}
          </p>
          <h3 className="mt-1 text-sm font-bold leading-snug text-foreground sm:text-base">
            {isVi
              ? '100% Kèo Trực Tiếp Hãng SaaS · Chặn 13+ Sàn Trung Gian · Tự Rút $ Tại Web Hãng → Nạp 1 Chạm'
              : '100% Direct-Brand SaaS · Blocks 13+ Marketplaces · Self-Withdraw $ on SaaS → 1-Click Load'}
          </h3>
        </div>
        <span className="inline-flex shrink-0 items-center rounded-md border border-primary/20 bg-primary/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-primary">
          {isVi ? 'ZAI RADAR V3 · DIRECT-ONLY' : 'ZAI RADAR V3 · DIRECT-ONLY'}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-lg border border-border bg-card p-4"
            >
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                    {item.badge}
                  </span>
                  <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                </div>
                <h4 className="text-xs font-semibold leading-snug text-foreground sm:text-sm">
                  {item.title}
                </h4>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  {item.body}
                </p>
              </div>
              <Link
                href={item.href}
                className="mt-3 inline-flex min-h-11 items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <span>{item.cta}</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
          );
        })}
      </div>

      <p
        data-testid="guide-jurisdiction-notice"
        className="mt-4 border-t border-border pt-3 text-[11px] leading-relaxed text-muted-foreground"
      >
        {isVi ? NON_VN_USDT_JURISDICTION_NOTICE.vi : NON_VN_USDT_JURISDICTION_NOTICE.en}
      </p>
    </div>
  );
}
