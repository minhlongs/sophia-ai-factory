import { CheckCircle2, Globe2, KeyRound, Webhook } from 'lucide-react';

interface GuideS2sPreflightStripProps {
  readonly locale: 'vi' | 'en';
}

const BYOK_KEYS = [
  { name: 'OpenRouter', roleVi: 'Kịch bản LLM & Miếu Toán', roleEn: 'LLM Script & Unit Economics' },
  { name: 'ElevenLabs', roleVi: 'Giọng đọc + voice_id hợp lệ', roleEn: 'Voiceover + valid voice_id' },
  { name: 'HeyGen', roleVi: 'Avatar KOL + avatar_id', roleEn: 'KOL Avatar + valid avatar_id' },
  { name: 'fal.ai', roleVi: 'Flux Schnell B-Roll & Compose', roleEn: 'Flux Schnell B-Roll & Compose' },
] as const;

const S2S_ENDPOINTS = [
  '/api/postback/partnerstack',
  '/api/postback/rewardful',
  '/api/postback/dub',
  '/api/postback/firstpromoter',
  '/api/postback/tolt',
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
          <span>{isVi ? 'Pre-Flight: 4 Khóa BYOK Bắt Buộc' : 'Pre-Flight: 4 Required BYOK Keys'}</span>
        </div>
        <ul className="space-y-1.5 text-xs leading-relaxed text-muted-foreground">
          {BYOK_KEYS.map((item) => (
            <li key={item.name} className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span>
                <strong className="font-mono text-foreground">{item.name}</strong> —{' '}
                {isVi ? item.roleVi : item.roleEn}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 rounded-md border border-border bg-muted/40 px-2.5 py-1.5 font-mono text-[11px] text-foreground">
          {isVi
            ? 'Hybrid 12s/48s: ~$0.45/video · Standard 60s: ~$2.00/video (0% markup)'
            : 'Hybrid 12s/48s: ~$0.45/video · Standard 60s: ~$2.00/video (0% markup)'}
        </p>
      </div>

      <div className="rounded-lg border border-border bg-background p-4">
        <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-foreground">
          <Globe2 className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>{isVi ? 'Ma Trận Thị Trường Mục Tiêu' : 'Target Audience Jurisdiction Matrix'}</span>
        </div>
        <ul className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <li>
            <span className="font-mono font-semibold text-foreground">saas_global</span>:{' '}
            {isVi
              ? 'Mở toàn cầu (gắn nhãn FTC tự động — phù hợp test từ VN).'
              : 'Allowed globally (auto FTC disclosure — ideal when testing from VN).'}
          </li>
          <li>
            <span className="font-mono font-semibold text-foreground">crypto_global</span>:{' '}
            {isVi
              ? 'Chỉ mở cho thị trường đã thẩm định US / EU / JP.'
              : 'Allowed only for assessed target markets: US / EU / JP.'}
          </li>
          <li>
            <span className="font-mono font-semibold text-foreground">VN / SG / GLOBAL</span>:{' '}
            {isVi
              ? 'Fail-closed chặn cứng cho crypto_global (NĐ 52/2024 & MAS PSN08 — không phải chặn IP).'
              : 'Fail-closed hard block for crypto_global (Decree 52/2024 & MAS PSN08 — audience rule, not IP block).'}
          </li>
        </ul>
      </div>

      <div className="rounded-lg border border-border bg-background p-4">
        <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-foreground">
          <Webhook className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>{isVi ? 'Endpoint S2S Postback & Sub-ID' : 'Copy-Paste S2S Postback & Sub-ID'}</span>
        </div>
        <p className="mb-2 text-xs leading-relaxed text-muted-foreground">
          {isVi ? 'Link theo dõi Composite Sub-ID:' : 'Composite Sub-ID tracking link:'}{' '}
          <code className="font-mono text-foreground">/api/track/[id]?cid=...</code>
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
