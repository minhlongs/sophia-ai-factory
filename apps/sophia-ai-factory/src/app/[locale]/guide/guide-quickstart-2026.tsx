import { Link } from '@/navigation';
import { ArrowRight, CheckCircle2, Compass, Sparkles } from 'lucide-react';
import { GuideOnekeyFalBuyingStrip } from './guide-onekey-fal-buying-strip';
import { GuideS2sPreflightStrip } from './guide-s2s-preflight-strip';
import { GuidePureDataByokStrip } from './guide-pure-data-byok-strip';
import { GuideZaiRadarStrip } from './guide-zai-radar-strip';

interface GuideQuickstart2026Props {
  readonly locale: 'vi' | 'en';
}

const STEPS_VI = [
  {
    step: '01',
    title: 'Dán 1 Khóa FAL_KEY Duy Nhất ($10 · Failover Đa Đám Mây)',
    desc: 'Chỉ cần 1 khóa fal.ai ($10 một lần, tắt Auto-Topup, $0/tháng) để mở trọn 8 Node: LLM (fal-ai/any-llm kèm nén RTK), KOL Trung Quốc (Kling AI Avatar v2 $0.0562/s & OmniHuman v2 $0.105/s khóa giới tính giọng/mặt), TTS (MiniMax Speech-02 Turbo $0.06/1k & ElevenLabs-trên-Fal), Whisper STT (fal-ai/wizper) và ghép cloud (fal-ai/ffmpeg-api), kèm dự phòng tùy chọn WaveSpeed / Replicate & override OpenRouter/Anthropic, ElevenLabs, HeyGen.',
    cta: 'Dán 1 khóa FAL_KEY ngay',
    href: '/dashboard/settings?tab=apiKeys',
  },
  {
    step: '02',
    title: 'ZAi Safety Shield v3 (95.5%), Auto-Tier V_BE & Hub GEO Dual-Read',
    desc: 'Mở ZAi Safety Shield v3 (95.5% Direct-Brand Protection + 2-Hop Cookie/ITP Guard & 24/7 Sentinel) trên 6 hạ tầng Direct-Brand SaaS (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom — không qua sàn trung gian, không cần Shopify), Logo thương hiệu an toàn CSP, Bear/Base/Bull EV, nút Ẩn/Hoàn tác/Khôi phục theo workspace và Auto-Tier Capital Ladder (Tier 0 $0.00 → Tier 1 ~$0.28 → Tier 2 ~$0.65 + lượt xem hoàn vốn V_BE). Traffic thuộc Sophia (Video + Auto Dual-Read GEO Hub /[locale]/review/[slug], /compare/[slug], /best/[category], /deals/[niche] + /md, thay thế /c/[slug] cũ), Checkout thuộc Hãng SaaS.',
    cta: 'Mở ZAi Safety Shield v3 tại Video Studio',
    href: '/video-studio',
  },
  {
    step: '03',
    title: 'Vận Hành Buồng Lái 4-Tab /video-studio & 12 Ngôn Ngữ Bản Địa',
    desc: 'Tab 1: 8-Node Sun Tzu KOL Factory + 12 ngôn ngữ bản địa (vi, en, es, pt, ja, ko, de, fr, id, th, zh, ar) & Geo-Traffic Language Radar (1-click xoay theo tracking_clicks.country); Tab 2: Sophia Flow 9:16 Cinema NLE (60fps GPU · $0.00) mặc định Split-Screen 60/40 (Top 60% 1080×1152 Demo 1.65x + zoom 1.85x / Bottom 40% 1080×768 KOL, phụ đề y=1152px & 5 Archetype toàn cầu); Tab 3: Auto-Clipper 9:16 (Hysteresis 8% + Hard-Cut 35%) & 3-in-1 Multi-Hook (-38% đến -55%); Tab 4: Legacy Optional HeyGen Quick Studio.',
    cta: 'Mở Video Studio 4-Tab',
    href: '/video-studio',
  },
  {
    step: '04',
    title: 'Vượt 5-Gate Viral, Edge Micro-Bridge <4KB & Zero-Payout Đối Soát $ Trực Tiếp',
    desc: 'Kiểm định 5-Gate Viral Distribution (chặn clip <80/100 hoặc đuôi im >0.3s, 55 ký tự đầu 100% Hook, TikTok is_aigc: true, YouTube containsSyntheticMedia: true, IG share_to_feed: true, giãn cách Geo-Prime +32m/+64m) & 1-Click Copy Viral Pack tại /dashboard/approvals → đối soát /api/track/[id]?cid=... (<4KB Coupon-Lock Micro-Bridge trong WebView, auto-demote hook >= 30 click / 0 đơn) → Zero-Payout đối soát $ trực tiếp (0% phí sàn; 100% hoa hồng thuộc Creator, tự rút trực tiếp tại portal hãng SaaS; Apache-2.0 BYOC + ZAi MCP Key chỉ thu phí bản quyền SaaS Sophia).',
    cta: 'Mở Cổng Duyệt & Viral Pack',
    href: '/dashboard/approvals',
  },
] as const;

const STEPS_EN = [
  {
    step: '01',
    title: 'Paste 1 Single FAL_KEY ($10 · Multi-Cloud Failover)',
    desc: 'One $10 fal.ai key (Auto-Topup OFF, $0/mo subscription) unlocks all 8 Nodes: LLM (fal-ai/any-llm with RTK token compression), Chinese KOLs (Kling AI Avatar v2 $0.0562/s & OmniHuman v2 $0.105/s with gender-locked voice/face sync), TTS (MiniMax Speech-02 Turbo $0.06/1k & ElevenLabs-on-Fal), Whisper STT (fal-ai/wizper), and cloud compose (fal-ai/ffmpeg-api), plus optional WaveSpeed / Replicate failover & OpenRouter/Anthropic, ElevenLabs, HeyGen overrides.',
    cta: 'Paste FAL_KEY in Settings',
    href: '/dashboard/settings?tab=apiKeys',
  },
  {
    step: '02',
    title: 'ZAi Safety Shield v3 (95.5%), Auto-Tier V_BE & Dual-Read GEO Hub',
    desc: 'Use ZAi Safety Shield v3 (95.5% Direct-Brand Protection + 2-Hop Cookie/ITP Guard & 24/7 Sentinel) across 6 Direct-Brand SaaS stacks (FirstPromoter, Rewardful, Tolt, PromoteKit, Direct, Custom — Zero Intermediary Marketplaces, Zero Shopify Required) with CSP-safe Brand Logos, Bear/Base/Bull EV, per-workspace Dismiss/Undo/Restore, and Auto-Tier Capital Ladder (Tier 0 $0.00 → Tier 1 ~$0.28 → Tier 2 ~$0.65 + V_BE break-even views). Traffic belongs to Sophia (Video + Auto Dual-Read GEO Hub /[locale]/review/[slug], /compare/[slug], /best/[category], /deals/[niche] + /md, replacing legacy /c/[slug]); Checkout belongs to the SaaS Brand.',
    cta: 'Open ZAi Safety Shield v3 in Video Studio',
    href: '/video-studio',
  },
  {
    step: '03',
    title: 'Run the 4-Tab /video-studio Cockpit & 12 Native Languages',
    desc: 'Tab 1: 8-Node Sun Tzu KOL Factory + 12 Native Buyer Languages (vi, en, es, pt, ja, ko, de, fr, id, th, zh, ar) & Live Geo-Traffic Language Radar (1-click pivot from tracking_clicks.country); Tab 2: Sophia Flow 9:16 Cinema NLE (60fps GPU · $0.00) defaulting to Split-Screen 60/40 (Top 60% 1080×1152 Demo 1.65x + 1.85x zoom / Bottom 40% 1080×768 KOL, y=1152px captions & 5 Global Archetypes); Tab 3: 9:16 Auto-Clipper (8% Hysteresis + 35% Hard-Cut) & 3-in-1 Multi-Hook (-38% to -55%); Tab 4: Legacy Optional HeyGen Quick Studio.',
    cta: 'Open 4-Tab /video-studio',
    href: '/video-studio',
  },
  {
    step: '04',
    title: 'Pass 5-Gate Viral, <4KB Micro-Bridge & Zero-Payout Direct $ Reconciliation',
    desc: 'Pass the 5-Gate Multi-Platform Viral Standard (blocks <80/100 or >0.3s silent-tail clips, first 55 chars 100% Hook, TikTok is_aigc: true, YouTube containsSyntheticMedia: true, IG share_to_feed: true, +32m/+64m Geo-Prime stagger) & 1-Click Copy Viral Pack in /dashboard/approvals → track /api/track/[id]?cid=... (<4KB WebView Coupon-Lock Micro-Bridge, auto-demote >= 30 clicks / 0 conversions) → Zero-Payout Direct $ Reconciliation (0% platform fee; Commissions belong 100% to the Creator, self-withdrawn directly from SaaS brand portals; Apache-2.0 BYOC + ZAi MCP Key is strictly for Sophia SaaS license billing).',
    cta: 'Open Approvals & Viral Pack',
    href: '/dashboard/approvals',
  },
] as const;

const ROUTE_MAP_VI = [
  {
    goal: 'Dán 1 khóa FAL_KEY ($10) + dự phòng WaveSpeed/Replicate & tùy chọn khóa rời',
    tool: 'Cài đặt & BYOK',
    href: '/dashboard/settings?tab=apiKeys',
  },
  {
    goal: 'Gắn Cloudflare R2 miễn phí 10 GB (BYOS) để lưu trữ MP4 gốc vĩnh viễn',
    tool: 'Lưu trữ R2 (BYOS)',
    href: '/dashboard/settings?tab=storage',
  },
  {
    goal: 'Buồng lái 4 Tab: Sun Tzu 12 Ngôn Ngữ · Flow 60/40 · Auto-Clipper 3-in-1 · HeyGen',
    tool: 'Video Studio 4-Tab',
    href: '/video-studio',
  },
  {
    goal: 'Duyệt SHA-256, chấm điểm 5-Gate Viral (0–100) & 1-Click Copy Viral Pack YT/TT/IG',
    tool: 'Cổng Duyệt & Viral Pack',
    href: '/dashboard/approvals',
  },
  {
    goal: 'Gắn Social Relay BYOK (Postiz, Late, Upload-Post, Custom Webhook) & YouTube OAuth',
    tool: 'Kết nối Social Relay',
    href: '/dashboard/settings?tab=connections',
  },
  {
    goal: 'Tra cứu 10 SOP vận hành 1-Key FAL_KEY & xử lý 22+ mã lỗi tự phục vụ',
    tool: '10 SOP Runbooks',
    href: '/dashboard/docs/runbooks',
  },
] as const;

const ROUTE_MAP_EN = [
  {
    goal: 'Paste 1 FAL_KEY ($10) + optional WaveSpeed/Replicate failover & dedicated overrides',
    tool: 'Settings & BYOK',
    href: '/dashboard/settings?tab=apiKeys',
  },
  {
    goal: 'Connect Free 10 GB Cloudflare R2 (BYOS) for permanent raw MP4 archiving',
    tool: 'Storage R2 (BYOS)',
    href: '/dashboard/settings?tab=storage',
  },
  {
    goal: 'Unified 4-Tab Cockpit: Sun Tzu 12-Lang · Flow 60/40 · Auto-Clipper 3-in-1 · HeyGen',
    tool: '4-Tab Video Studio',
    href: '/video-studio',
  },
  {
    goal: 'SHA-256 Approval, 5-Gate Viral Scorecard (0–100) & 1-Click Copy Viral Pack YT/TT/IG',
    tool: 'Approvals & Viral Pack',
    href: '/dashboard/approvals',
  },
  {
    goal: 'Connect Social Relay BYOK (Postiz, Late, Upload-Post, Custom Webhook) & YouTube OAuth',
    tool: 'Social Relay Setup',
    href: '/dashboard/settings?tab=connections',
  },
  {
    goal: 'Read all 10 Self-Serve 1-Key FAL_KEY Runbooks & 22+ Error Playbooks',
    tool: '10 SOP Runbooks',
    href: '/dashboard/docs/runbooks',
  },
] as const;

export function GuideQuickstart2026({ locale }: GuideQuickstart2026Props) {
  const isVi = locale === 'vi';
  const steps = isVi ? STEPS_VI : STEPS_EN;
  const routes = isVi ? ROUTE_MAP_VI : ROUTE_MAP_EN;

  return (
    <section
      data-testid="guide-quickstart-2026"
      className="mb-12 rounded-2xl border border-border bg-card p-6 sm:p-8"
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {isVi
              ? 'Trung Tâm Tài Liệu Vận Hành Chuẩn Toàn Cầu • Diátaxis 2026'
              : 'Global-Standard Operator Documentation Hub • Diátaxis 2026'}
          </p>
          <h2 className="mt-1 text-xl font-bold leading-snug text-foreground sm:text-2xl">
            {isVi
              ? '4 bước vận hành nhà máy KOL Video Affiliate 4-Tab & Phân phối 5-Gate'
              : '4 Steps to Operate the 4-Tab KOL Video Factory & 5-Gate Distribution'}
          </h2>
        </div>
        <Link
          href="/video-studio"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
        >
          <span>{isVi ? 'Mở Video Studio 4-Tab' : 'Open 4-Tab Video Studio'}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <GuideOnekeyFalBuyingStrip locale={locale} />

      <GuideZaiRadarStrip locale={locale} />

      <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((item) => (
          <li
            key={item.step}
            className="flex flex-col justify-between rounded-xl border border-border bg-background/60 p-4"
          >
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-primary">STEP {item.step}</span>
                <CheckCircle2 className="h-3.5 w-3.5 text-muted-foreground/50" aria-hidden="true" />
              </div>
              <h3 className="text-sm font-semibold leading-snug text-foreground">{item.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{item.desc}</p>
            </div>
            <Link
              href={item.href}
              className="mt-3 inline-flex min-h-11 items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <span>{item.cta}</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ol>

      <GuidePureDataByokStrip locale={locale} />

      <GuideS2sPreflightStrip locale={locale} />

      <div className="mt-6 rounded-xl border border-border bg-muted/30 p-4">
        <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-foreground">
          <Compass className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>
            {isVi ? 'Bản đồ nhanh: Khi nào dùng mục nào?' : 'Quick Map: Which Tool for Which Goal?'}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {routes.map((row) => (
            <Link
              key={row.tool}
              href={row.href}
              className="flex min-h-11 items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs transition-colors hover:border-primary/50"
            >
              <span className="leading-relaxed text-muted-foreground">{row.goal}</span>
              <span className="shrink-0 font-semibold text-primary">{row.tool} →</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
