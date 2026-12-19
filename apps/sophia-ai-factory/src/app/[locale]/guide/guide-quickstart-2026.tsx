import { Link } from '@/navigation';
import { ArrowRight, CheckCircle2, Compass, Sparkles } from 'lucide-react';
import { GuideS2sPreflightStrip } from './guide-s2s-preflight-strip';
import { GuidePureDataByokStrip } from './guide-pure-data-byok-strip';

interface GuideQuickstart2026Props {
  readonly locale: 'vi' | 'en';
}

const STEPS_VI = [
  {
    step: '01',
    title: 'Kết nối 4 khóa BYOK (0% Markup)',
    desc: 'Cấu hình OpenRouter (Kịch bản & Miếu Toán) + ElevenLabs (voice_id hợp lệ) + HeyGen (avatar_id) + fal.ai (Flux Schnell B-Roll & ffmpeg-api/compose). Chi phí gốc: Hybrid 12s/48s ~$0.45/video vs Standard 60s ~$2.00/video.',
    cta: 'Cấu hình 4 khóa BYOK',
    href: '/dashboard/settings',
  },
  {
    step: '02',
    title: 'Tạo KOL Persona & GEO Toolkit Hub (/c/[slug])',
    desc: 'Khóa ngách saas_global hoặc crypto_global, ghim tối đa 3 công cụ SaaS hoa hồng định kỳ vào Anchor Stack và xuất bản trang /c/[slug] cùng /c/[slug]/md cho AI Search trích dẫn.',
    cta: 'Mở KOL Personas',
    href: '/dashboard/personas',
  },
  {
    step: '03',
    title: 'Khởi chạy 8-Node Sun Tzu tại Niche Studio',
    desc: 'Nhập kinh tế học Offer (cổng hoàn vốn Miếu Toán 90 ngày cho SaaS, Proof Cards 0% ảo giác giá) và chọn thị trường mục tiêu: saas_global mở toàn cầu; crypto_global mở US/EU/JP, chặn cứng VN/SG/GLOBAL.',
    cta: 'Mở Niche Studio',
    href: '/dashboard/niche-studio',
  },
  {
    step: '04',
    title: 'Duyệt SHA-256, Auto-Publish & S2S 6+ Mạng',
    desc: 'Duyệt 1 chạm trên Web hoặc @Sophia_Bbot → tự động dựng & đăng YouTube Shorts → đối soát Sub-ID /api/track/[id]?cid=... & S2S postback với 21 ngày trial baking, Cửu Biến Stop-Loss và 80/20 Chính/Kỳ Hook Vault.',
    cta: 'Mở Cổng Duyệt CEO',
    href: '/dashboard/approvals',
  },
] as const;

const STEPS_EN = [
  {
    step: '01',
    title: 'Connect the 4-Key BYOK Stack (0% Markup)',
    desc: 'Configure OpenRouter (Script & Unit Economics) + ElevenLabs (valid voice_id) + HeyGen (valid avatar_id) + fal.ai (Flux Schnell B-Roll & ffmpeg-api/compose). Direct cost: Hybrid 12s/48s ~$0.45/video vs Standard 60s ~$2.00/video.',
    cta: 'Configure 4 BYOK Keys',
    href: '/dashboard/settings',
  },
  {
    step: '02',
    title: 'Publish KOL Persona & GEO Toolkit Hub (/c/[slug])',
    desc: 'Lock your niche (saas_global vs crypto_global), pin up to 3 recurring SaaS Anchor Stack tools, and publish /c/[slug] + /c/[slug]/md for AI Search citations.',
    cta: 'Open KOL Personas',
    href: '/dashboard/personas',
  },
  {
    step: '03',
    title: 'Launch 8-Node Sun Tzu in Niche Studio',
    desc: 'Enter offer economics (Miếu Toán 90-day recurring SaaS payback gate, deterministic Proof Cards with 0% hallucinated pricing) and Target Audience Jurisdiction: saas_global global FTC; crypto_global US/EU/JP only (VN/SG/GLOBAL fail-closed).',
    cta: 'Open Niche Studio',
    href: '/dashboard/niche-studio',
  },
  {
    step: '04',
    title: 'CEO SHA-256 Approval, Auto-Publish & S2S Revenue',
    desc: 'One-tap approve on Web or @Sophia_Bbot → auto-render & YouTube Shorts publish → composite Sub-ID /api/track/[id]?cid=... & S2S webhooks with 21-day SaaS trial baking, Cửu Biến Stop-Loss, and 80/20 Chính/Kỳ Hook Vault scaling.',
    cta: 'Open CEO Approvals',
    href: '/dashboard/approvals',
  },
] as const;

const ROUTE_MAP_VI = [
  { goal: 'Cấu hình 4 khóa BYOK (OpenRouter, ElevenLabs, HeyGen, fal.ai) & Social Relay', tool: 'Cài đặt & BYOK', href: '/dashboard/settings' },
  { goal: 'Gắn Cloudflare R2 miễn phí 10 GB (BYOS) để lưu trữ MP4 gốc vĩnh viễn', tool: 'Lưu trữ R2 (BYOS)', href: '/dashboard/settings/storage' },
  { goal: 'Tạo KOL Persona, Anchor Stack & GEO Hub /c/[slug]', tool: 'KOL Personas', href: '/dashboard/personas' },
  { goal: 'Chạy dây chuyền 8-Node Sun Tzu KOL Video Factory', tool: 'Niche Studio', href: '/dashboard/niche-studio' },
  { goal: 'Tra cứu 10 SOP vận hành Pure-Data BYOK & xử lý mã lỗi tự phục vụ', tool: '10 SOP Runbooks', href: '/dashboard/docs/runbooks' },
] as const;

const ROUTE_MAP_EN = [
  { goal: 'Configure the 4-Key BYOK Stack (OpenRouter, ElevenLabs, HeyGen, fal.ai) & Social Relay', tool: 'Settings & BYOK', href: '/dashboard/settings' },
  { goal: 'Connect Free 10 GB Cloudflare R2 (BYOS) for permanent raw MP4 archiving', tool: 'Storage R2 (BYOS)', href: '/dashboard/settings/storage' },
  { goal: 'Build KOL Persona, Anchor Stack & /c/[slug] GEO Hub', tool: 'KOL Personas', href: '/dashboard/personas' },
  { goal: 'Launch the 8-Node Sun Tzu KOL Video Factory', tool: 'Niche Studio', href: '/dashboard/niche-studio' },
  { goal: 'Read all 10 Pure-Data BYOK Runbooks & Self-Serve Error Playbooks', tool: '10 SOP Runbooks', href: '/dashboard/docs/runbooks' },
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
              ? '8-Node Sun Tzu KOL Video Factory • Cập nhật 2026'
              : '8-Node Sun Tzu KOL Video Factory • 2026 Edition'}
          </p>
          <h2 className="mt-1 text-xl font-bold leading-snug text-foreground sm:text-2xl">
            {isVi
              ? '4 bước vận hành nhà máy KOL Video Affiliate 1.000+ tài khoản'
              : '4 Steps to Launch Your 8-Node KOL Affiliate Video Factory'}
          </h2>
        </div>
        <Link
          href="/dashboard/niche-studio"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
        >
          <span>{isVi ? 'Mở Niche Studio' : 'Open Niche Studio'}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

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
          <span>{isVi ? 'Bản đồ nhanh: Khi nào dùng mục nào?' : 'Quick Map: Which Tool for Which Goal?'}</span>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {routes.map((row) => (
            <Link
              key={row.href}
              href={row.href}
              className="flex min-h-11 items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs transition-colors hover:border-primary/50"
            >
              <span className="text-muted-foreground">{row.goal}</span>
              <span className="shrink-0 font-semibold text-primary">{row.tool} →</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
