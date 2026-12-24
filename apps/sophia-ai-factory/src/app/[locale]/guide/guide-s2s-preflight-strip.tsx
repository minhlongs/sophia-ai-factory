import { CheckCircle2, Globe2, KeyRound, Webhook } from 'lucide-react';

interface GuideS2sPreflightStripProps {
  readonly locale: 'vi' | 'en';
}

const BYOK_KEYS = [
  {
    nameVi: 'fal.ai (1-Key $10 All-in-One · Bắt buộc)',
    nameEn: 'fal.ai (1-Key $10 All-in-One · Required)',
    roleVi:
      'Mở trọn 8 Node: fal-ai/any-llm (+RTK), MiniMax Speech-02 Turbo & ElevenLabs-trên-Fal, Kling AI Avatar v2 ($0.0562/s) & OmniHuman v2 ($0.105/s), fal-ai/wizper STT, fal-ai/ffmpeg-api & Veo 3.1',
    roleEn:
      'Unlocks all 8 Nodes: fal-ai/any-llm (+RTK), MiniMax Speech-02 Turbo & ElevenLabs-on-Fal, Kling AI Avatar v2 ($0.0562/s) & OmniHuman v2 ($0.105/s), fal-ai/wizper STT, fal-ai/ffmpeg-api & Veo 3.1',
  },
  {
    nameVi: 'WaveSpeed / Replicate (Dự phòng tùy chọn)',
    nameEn: 'WaveSpeed / Replicate (Optional Failover)',
    roleVi: 'Tự động tiếp quản render video/I2V khi hàng đợi fal.ai quá tải',
    roleEn: 'Automatic video/I2V failover if fal.ai queues spike',
  },
  {
    nameVi: 'OpenRouter / Anthropic / ElevenLabs (Tùy chọn)',
    nameEn: 'OpenRouter / Anthropic / ElevenLabs (Optional)',
    roleVi: 'Override kịch bản Spoken-UGC hoặc voice clone riêng với phụ đề Karaoke 0ms',
    roleEn: 'Optional override for direct Spoken-UGC scripting or custom 0ms Karaoke voice clones',
  },
  {
    nameVi: 'HeyGen Avatar IV (Tab 4 · Tùy chọn)',
    nameEn: 'HeyGen Avatar IV (Tab 4 · Optional)',
    roleVi: 'Override trên Tab 4 (Legacy Optional: HeyGen Quick Studio) nếu đã có gói sẵn',
    roleEn: 'Optional override on Tab 4 (Legacy Optional: HeyGen Quick Studio) for existing plans',
  },
] as const;

const S2S_ENDPOINTS = [
  '/api/postback/firstpromoter',
  '/api/postback/rewardful',
  '/api/postback/tolt',
  '/api/postback/dub',
  '/api/postback/binance',
  '/api/postback/bybit',
] as const;

export function GuideS2sPreflightStrip({ locale }: GuideS2sPreflightStripProps) {
  const isVi = locale === 'vi';

  return (
    <div
      data-testid="guide-s2s-preflight-strip"
      className="mt-6 grid grid-cols-1 gap-4 rounded-xl border border-border bg-muted/30 p-4 lg:grid-cols-3"
    >
      <div className="rounded-lg border border-border bg-background p-4">
        <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-foreground">
          <KeyRound className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>
            {isVi
              ? 'Pre-Flight: 1 Khóa FAL_KEY ($10) + Failover & Override'
              : 'Pre-Flight: 1 FAL_KEY ($10) + Failover & Overrides'}
          </span>
        </div>
        <ul className="space-y-1.5 text-xs leading-relaxed text-muted-foreground">
          {BYOK_KEYS.map((item) => (
            <li key={item.nameEn} className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span>
                <strong className="font-mono text-foreground">{isVi ? item.nameVi : item.nameEn}</strong> —{' '}
                {isVi ? item.roleVi : item.roleEn}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 rounded-md border border-border bg-muted/40 px-2.5 py-1.5 text-[11px] font-medium tabular-nums text-foreground">
          {isVi
            ? 'Tier 0 Flow: $0.00 · Tier 1 4-Beat: ~$0.28 (Probe ~$0.12–$0.19) · KOL Hybrid: ~$0.32–$0.45 · Tier 2 Motion Pro: ~$0.65 (~$0.45–$0.68) · Standard: ~$2.00'
            : 'Tier 0 Flow: $0.00 · Tier 1 4-Beat: ~$0.28 (Probe ~$0.12–$0.19) · KOL Hybrid: ~$0.32–$0.45 · Tier 2 Motion Pro: ~$0.65 (~$0.45–$0.68) · Standard: ~$2.00'}
        </p>
      </div>

      <div className="rounded-lg border border-border bg-background p-4">
        <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-foreground">
          <Globe2 className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>
            {isVi
              ? '12 Ngôn Ngữ Bản Địa & Ma Trận Pháp Lý Thị Trường'
              : '12 Native Buyer Languages & Jurisdiction Matrix'}
          </span>
        </div>
        <ul className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <li>
            <span className="font-mono font-semibold text-foreground">
              vi, en, es, pt, ja, ko, de, fr, id, th, zh, ar
            </span>
            :{' '}
            {isVi
              ? 'Live Geo-Traffic Language Radar đọc tracking_clicks.country và xoay kịch bản + TTS language_boost + phụ đề lower-third trong 1 click.'
              : 'Live Geo-Traffic Language Radar reads tracking_clicks.country and pivots script + TTS language_boost + lower-third subtitles in 1 click.'}
          </li>
          <li>
            <span className="font-mono font-semibold text-foreground">saas_global</span>:{' '}
            {isVi
              ? 'Mở toàn cầu (FTC #ad cuối dòng, giữ 55 ký tự đầu 100% Hook).'
              : 'Allowed globally (trailing FTC #ad, keeping first 55 chars 100% pure Hook).'}
          </li>
          <li>
            <span className="font-mono font-semibold text-foreground">crypto_global</span>:{' '}
            {isVi
              ? 'Chỉ mở cho thị trường đã thẩm định US / EU / JP; VN / SG / GLOBAL bị chặn fail-closed (NĐ 52/2024 & MAS PSN08).'
              : 'Allowed only for assessed US / EU / JP markets; VN / SG / GLOBAL fail-closed blocked (Decree 52/2024 & MAS PSN08).'}
          </li>
        </ul>
      </div>

      <div className="rounded-lg border border-border bg-background p-4">
        <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-foreground">
          <Webhook className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>
            {isVi
              ? 'Edge Micro-Bridge <4KB, S2S Postback & Auto-Demote'
              : '<4KB Edge Micro-Bridge, S2S Postback & Auto-Demote'}
          </span>
        </div>
        <p className="mb-2 text-xs leading-relaxed text-muted-foreground">
          <code className="font-mono text-foreground">/api/track/[id]?cid=...</code>{' '}
          {isVi
            ? 'trả 302 tức thì cho trình duyệt/bot và phát <4KB Coupon-Lock Micro-Bridge sạch CSP trong TikTok/IG/FB WebView để người mua desktop giữ nguyên Vanity Coupon. S2S đồng bộ persona_hook_vault & tự hạ bậc hook clickbait chết (>= 30 click, 0 chuyển đổi). Zero-Payout đối soát $ trực tiếp (0% phí sàn; tự rút 100% tại portal hãng SaaS).'
            : 'serves an instant 302 for standard browsers/bots and a <4KB CSP-clean Coupon-Lock Micro-Bridge inside TikTok/IG/FB WebViews so desktop buyers keep your Vanity Coupon. S2S syncs persona_hook_vault & auto-demotes dead clickbait (>= 30 clicks, 0 conversions). Zero-Payout Direct $ Reconciliation (0% fee; self-withdraw 100% from SaaS brand portals).'}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {S2S_ENDPOINTS.map((endpoint) => (
            <code
              key={endpoint}
              className="rounded border border-border bg-muted/50 px-2 py-0.5 font-mono text-[11px] text-foreground"
            >
              {endpoint}
            </code>
          ))}
        </div>
      </div>
    </div>
  );
}
