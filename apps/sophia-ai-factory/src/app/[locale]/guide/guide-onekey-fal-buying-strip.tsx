import { Link } from '@/navigation';
import { AlertTriangle, ArrowRight, CheckCircle2, KeyRound, ShieldCheck, Wallet } from 'lucide-react';

interface GuideOnekeyFalBuyingStripProps {
  readonly locale: 'vi' | 'en';
}

const CLICK_STEPS_VI = [
  {
    step: 'CLICK 1',
    title: 'Mở fal.ai & đăng nhập 1 chạm',
    detail:
      'Truy cập https://fal.ai → đăng nhập ngay bằng Google hoặc GitHub (không cần phê duyệt doanh nghiệp).',
  },
  {
    step: 'CLICK 2',
    title: 'Nạp đúng $10 một lần & Tắt Auto-Topup',
    detail:
      'Vào https://fal.ai/dashboard/billing → nạp đúng $10 Pay-As-You-Go ($0/tháng, tiền không bao giờ hết hạn) → TẮT Auto-Topup để khóa trần chi tiêu 100%.',
  },
  {
    step: 'CLICK 3',
    title: 'Tạo 1 khóa API duy nhất (Scope: API)',
    detail:
      'Vào https://fal.ai/dashboard/keys → bấm Add Key (quyền API) → sao chép chuỗi key_id:key_secret.',
  },
  {
    step: 'CLICK 4',
    title: 'Dán 1 lần vào /setup → Mở trọn 8 Node + Failover',
    detail:
      'Dán duy nhất FAL_KEY vào /setup hoặc /dashboard/settings: mở trọn LLM (fal-ai/any-llm kèm nén token RTK), KOL Trung Quốc (Kling AI Avatar v2 $0.0562/giây & OmniHuman v2 $0.105/giây khóa giới tính giọng/mặt), TTS (MiniMax Speech-02 Turbo $0.06/1k ký tự & ElevenLabs-trên-Fal Karaoke 0ms), Whisper STT (fal-ai/wizper) và ghép cloud (fal-ai/ffmpeg-api), kèm tùy chọn dự phòng WaveSpeed / Replicate.',
  },
] as const;

const CLICK_STEPS_EN = [
  {
    step: 'CLICK 1',
    title: 'Open fal.ai & 1-Tap Sign In',
    detail:
      'Go to https://fal.ai → sign in immediately with Google or GitHub (zero enterprise waitlist).',
  },
  {
    step: 'CLICK 2',
    title: 'Load Exactly $10 Once & Turn OFF Auto-Topup',
    detail:
      'Open https://fal.ai/dashboard/billing → add exactly $10 Pay-As-You-Go credit ($0/mo subscription, never expires) → turn OFF Auto-Topup to hard-cap your spend.',
  },
  {
    step: 'CLICK 3',
    title: 'Generate 1 API Key (Scope: API)',
    detail:
      'Open https://fal.ai/dashboard/keys → click Add Key (select API scope) → copy the key_id:key_secret string.',
  },
  {
    step: 'CLICK 4',
    title: 'Paste Once in /setup → Unlock All 8 Nodes + Failover',
    detail:
      'Paste your single FAL_KEY into /setup or /dashboard/settings: unlocks LLM (fal-ai/any-llm with RTK token compression), Chinese KOLs (Kling AI Avatar v2 $0.0562/s & OmniHuman v2 $0.105/s with gender-locked voice/face sync), TTS (MiniMax Speech-02 Turbo $0.06/1k chars & ElevenLabs-on-Fal 0ms Karaoke), Whisper STT (fal-ai/wizper), and cloud compose (fal-ai/ffmpeg-api), with optional WaveSpeed / Replicate failover.',
  },
] as const;

const ECONOMICS_VI = [
  {
    label: 'Tier 0 · Browser Flow Split-Screen 60/40 Probe (60fps GPU)',
    cost: '$0.00 / video',
    note: 'Kiểm chứng góc quay Split-Screen 60/40 & ZAi Deal Radar (6 hạ tầng Direct-Brand SaaS) ngay trên trình duyệt, 0 xu API',
  },
  {
    label: 'Tier 1 · 4-Beat Standard / Probe & 3-in-1 Multi-Hook Matrix',
    cost: '~$0.12–$0.28 / video',
    note: '4-Beat Standard ~$0.28 (Probe ~$0.12–$0.19); 3 Hook 2.8s dùng chung 1 thân B-Roll tiết kiệm -38% đến -55%',
  },
  {
    label: 'KOL Hybrid De-AI (Kling Avatar v2) → Tier 2 Motion Pro',
    cost: '~$0.32–$0.65 / video',
    note: 'KOL Hybrid ~$0.32–$0.45 (~25–30 video/$10) · Tier 2 Motion Pro ~$0.45–$0.68 (~$0.65 mục tiêu) vs $2.00 studio cũ',
  },
] as const;

const ECONOMICS_EN = [
  {
    label: 'Tier 0 · Browser Flow Split-Screen 60/40 Probe (60fps GPU)',
    cost: '$0.00 / video',
    note: 'Validate Split-Screen 60/40 framing & ZAi Deal Radar (6 Direct-Brand SaaS stacks) in-browser at $0.00 API cost',
  },
  {
    label: 'Tier 1 · 4-Beat Standard / Probe & 3-in-1 Multi-Hook Matrix',
    cost: '~$0.12–$0.28 / video',
    note: '4-Beat Standard ~$0.28 (Probe ~$0.12–$0.19); 3 distinct 2.8s hooks sharing 1 B-Roll body save -38% to -55% BYOK',
  },
  {
    label: 'Chinese KOL Hybrid (Kling Avatar v2) → Tier 2 Motion Pro',
    cost: '~$0.32–$0.65 / video',
    note: 'KOL Hybrid ~$0.32–$0.45 (~25–30 videos/$10) · Tier 2 Motion Pro ~$0.45–$0.68 (~$0.65 target) vs $2.00 legacy studio',
  },
] as const;

export function GuideOnekeyFalBuyingStrip({ locale }: GuideOnekeyFalBuyingStripProps) {
  const isVi = locale === 'vi';
  const clicks = isVi ? CLICK_STEPS_VI : CLICK_STEPS_EN;
  const economics = isVi ? ECONOMICS_VI : ECONOMICS_EN;

  return (
    <div
      data-testid="guide-onekey-fal-buying-strip"
      className="mb-6 rounded-xl border border-primary/30 bg-primary/5 p-4 sm:p-5"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
        <div>
          <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            {isVi
              ? 'CẨM NANG TỰ PHỤC VỤ · 1 KHÓA FAL_KEY DUY NHẤT ($10 PAY-AS-YOU-GO)'
              : 'ZERO-QUESTION SELF-SERVE · 1 SINGLE FAL_KEY ($10 PAY-AS-YOU-GO)'}
          </p>
          <h3 className="mt-1 text-sm font-bold leading-snug text-foreground sm:text-base">
            {isVi
              ? '4 Cú Click Mua 1 Khóa FAL_KEY ($10 — $0/tháng) + Dự Phòng Đa Đám Mây'
              : '4 Clicks to Buy 1 FAL_KEY ($10 One-Time — $0/mo) + Multi-Cloud Failover'}
          </h3>
        </div>
        <Link
          href="/dashboard/settings?tab=apiKeys"
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90"
        >
          <span>{isVi ? 'Dán FAL_KEY Ngay' : 'Paste FAL_KEY Now'}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {clicks.map((item) => (
          <li key={item.step} className="rounded-lg border border-border bg-card p-3.5">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-primary">
                {item.step}
              </span>
              <CheckCircle2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            </div>
            <h4 className="text-xs font-semibold leading-snug text-foreground">{item.title}</h4>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{item.detail}</p>
          </li>
        ))}
      </ol>

      <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className="rounded-lg border border-border bg-card p-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-foreground">
            <AlertTriangle className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>
              {isVi
                ? 'Cảnh Báo Chống Lãng Phí Vốn (Tiết Kiệm 82% Vốn Nạp Ban Đầu: $54+ → $10)'
                : 'Anti-Waste Capital Guard (Save 82% Upfront Deposit: $54+ → $10)'}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {isVi
              ? 'Người mới TUYỆT ĐỐI KHÔNG CẦN mua gói thuê bao tháng đắt đỏ của HeyGen ($29–$49/tháng), TopView.ai ($18–$50/tháng — thiên về hàng vật lý & khóa credit API), hay ElevenLabs riêng ($5–$22/tháng). Các khóa dự phòng WaveSpeed / Replicate và khóa rời (OpenRouter, Anthropic, ElevenLabs, HeyGen) chỉ là tùy chọn nâng cao không bắt buộc.'
              : 'New operators DO NOT need expensive monthly subscriptions to HeyGen ($29–$49/mo), TopView.ai ($18–$50/mo — physical product focus & locked API credits), or standalone ElevenLabs ($5–$22/mo). Optional WaveSpeed / Replicate failover and dedicated keys (OpenRouter, Anthropic, ElevenLabs, HeyGen) remain power-user overrides only.'}
          </p>
        </div>

        <div className="rounded-lg border border-border bg-card p-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-foreground">
            <Wallet className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>
              {isVi
                ? 'Bậc Thang Vốn Auto-Tier Trên 1 Ví $10 FAL_KEY (0% Markup)'
                : 'Auto-Tier Capital Ladder on 1 $10 FAL_KEY Wallet (0% Markup)'}
            </span>
          </div>
          <ul className="space-y-1.5 text-xs">
            {economics.map((row) => (
              <li
                key={row.label}
                className="flex flex-col gap-0.5 border-b border-border/60 pb-1.5 last:border-b-0 last:pb-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-foreground">{row.label}</span>
                  <span className="shrink-0 font-semibold tabular-nums text-primary">{row.cost}</span>
                </div>
                <span className="text-[11px] leading-relaxed text-muted-foreground">{row.note}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            {isVi
              ? 'Failover: fal-ai (Kling Avatar v2 $0.0562/s → OmniHuman v2 $0.105/s) → WaveSpeed → Replicate.'
              : 'Failover: fal-ai (Kling Avatar v2 $0.0562/s → OmniHuman v2 $0.105/s) → WaveSpeed → Replicate.'}
          </p>
        </div>
      </div>
    </div>
  );
}
