import { Link } from '@/navigation';
import { ArrowRight, Cloud, Database, HardDrive, Share2 } from 'lucide-react';

interface GuidePureDataByokStripProps {
  readonly locale: 'vi' | 'en';
}

const STAGES_VI = [
  {
    id: 'day1-zero-setup',
    badge: 'NGÀY 1 · 1 KHÓA $10 FAL_KEY + FAILOVER',
    title: 'Render Cloud-to-Cloud & Flow 60fps ($0/tháng · $0 Lưu Trữ Phụ)',
    body: 'Chỉ cần 1 khóa FAL_KEY ($10 nạp một lần, tắt Auto-Topup) chạy trọn LLM (fal-ai/any-llm + nén RTK), TTS (MiniMax Speech-02 Turbo & ElevenLabs-trên-Fal), KOL Trung Quốc (Kling AI Avatar v2 $0.0562/s & OmniHuman v2 $0.105/s), Whisper STT (fal-ai/wizper) và ghép cloud (fal-ai/ffmpeg-api) — kèm dự phòng WaveSpeed / Replicate hoặc override OpenRouter/Anthropic, ElevenLabs v3, HeyGen Avatar IV. Media chạy Cloud-to-Cloud qua v3.fal.media (CDN 7 ngày) + Flow 60fps Split-Screen 60/40 (0% markup, 0 byte media trên máy chủ Sophia).',
    cta: 'Dán 1 khóa FAL_KEY',
    href: '/dashboard/settings?tab=apiKeys',
    icon: Cloud,
  },
  {
    id: 'permanent-vault',
    badge: 'KHO MP4 VĨNH VIỄN · 10 GB FREE',
    title: 'Lưu Trữ Riêng Cloudflare R2 (BYOS)',
    body: 'Mặc định bạn tự đăng ngay lên mạng xã hội hoặc bấm Tải MP4 trực tiếp trong cửa sổ 7 ngày. Muốn lưu trữ MP4 gốc vĩnh viễn? Gắn Cloudflare R2 miễn phí 10 GB/tháng (0$ egress), AWS S3 hoặc Backblaze B2.',
    cta: 'Mở Cài đặt Lưu trữ R2',
    href: '/dashboard/settings?tab=storage',
    icon: HardDrive,
  },
  {
    id: 'unlimited-distribution',
    badge: 'PHÂN PHỐI 5-GATE · 12 NGÔN NGỮ',
    title: 'Social Relay BYOK, 5-Gate Viral & YouTube OAuth 10.000 Quota',
    body: 'Gắn Social Relay BYOK (Upload-Post, Late, Postiz hoặc Custom Webhook n8n/Make) — Sophia chỉ gửi JSON 2 KB kèm cờ chuẩn 5-Gate (TikTok is_aigc: true, YouTube containsSyntheticMedia: true, IG share_to_feed: true, giãn cách Geo-Prime +32m/+64m) hoặc dùng Google YouTube OAuth App riêng để có 10.000 quota/ngày miễn phí trọn đời.',
    cta: 'Kết nối Social Relay',
    href: '/dashboard/settings?tab=connections',
    icon: Share2,
  },
] as const;

const STAGES_EN = [
  {
    id: 'day1-zero-setup',
    badge: 'DAY 1 · 1-KEY $10 FAL_KEY + FAILOVER',
    title: 'Cloud-to-Cloud Render & 60fps Flow ($0/mo · $0 Extra Storage)',
    body: 'Start with 1 FAL_KEY ($10 one-time credit, Auto-Topup OFF) covering LLM (fal-ai/any-llm + RTK compression), TTS (MiniMax Speech-02 Turbo & ElevenLabs-on-Fal), Chinese KOLs (Kling AI Avatar v2 $0.0562/s & OmniHuman v2 $0.105/s), Whisper STT (fal-ai/wizper), and cloud compose (fal-ai/ffmpeg-api) — with optional WaveSpeed / Replicate failover or OpenRouter/Anthropic, ElevenLabs v3, HeyGen Avatar IV overrides. Media streams Cloud-to-Cloud via v3.fal.media (7-day CDN) + 60fps Split-Screen 60/40 Flow (0% markup, 0 media bytes on Sophia servers).',
    cta: 'Paste 1 FAL_KEY',
    href: '/dashboard/settings?tab=apiKeys',
    icon: Cloud,
  },
  {
    id: 'permanent-vault',
    badge: 'PERMANENT MP4 VAULT · 10 GB FREE',
    title: 'BYOS Cloudflare R2 / S3 Archive',
    body: 'By default, auto-publish immediately after CEO Approval or use Direct Download MP4 within the 7-day CDN window. Need permanent raw MP4 backups? Connect your own free 10 GB/mo Cloudflare R2 ($0 egress), AWS S3, or Backblaze B2.',
    cta: 'Open Storage Settings',
    href: '/dashboard/settings?tab=storage',
    icon: HardDrive,
  },
  {
    id: 'unlimited-distribution',
    badge: '5-GATE DISTRIBUTION · 12 LANGUAGES',
    title: 'Social Relay BYOK, 5-Gate Viral & 10,000-Quota YouTube OAuth',
    body: 'Connect Social Relay BYOK (Upload-Post, Late, Postiz, or Custom Webhook n8n/Make) — Sophia sends only a 2 KB URL-reference JSON with 5-Gate viral flags (TikTok is_aigc: true, YouTube containsSyntheticMedia: true, IG share_to_feed: true, +32m/+64m Geo-Prime stagger). Or add your own free Google YouTube OAuth App for 10,000 dedicated daily quota units.',
    cta: 'Configure Social Relay',
    href: '/dashboard/settings?tab=connections',
    icon: Share2,
  },
] as const;

export function GuidePureDataByokStrip({ locale }: GuidePureDataByokStripProps) {
  const isVi = locale === 'vi';
  const stages = isVi ? STAGES_VI : STAGES_EN;

  return (
    <div
      data-testid="guide-pure-data-byok-strip"
      className="mt-6 rounded-xl border border-primary/20 bg-primary/5 p-4 sm:p-5"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
        <div>
          <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
            {isVi
              ? 'Kiến Trúc Pure-Data Control Plane · 0 Byte Media Trên Máy Chủ Sophia'
              : 'Pure-Data Control Plane · 0 Media Bytes Retained on Sophia Servers'}
          </p>
          <h3 className="mt-1 text-sm font-bold leading-snug text-foreground sm:text-base">
            {isVi
              ? 'Sở Hữu 100% Dữ Liệu & Quy Trình Lưu Trữ / Phân Phối 3 Bước (Zero-COGS BYOK)'
              : '100% Cloud Ownership & 3-Stage Self-Serve Media Lifecycle (Zero-COGS BYOK)'}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {isVi
              ? 'Sophia chỉ lưu dữ liệu văn bản thuần (~3 KB/chiến dịch trong D1: kịch bản, Miếu Toán V_BE, KOL Persona, persona_hook_vault, SHA-256 & sổ cái S2S 0% phí). Mọi file MP3/MP4 đi thẳng giữa các đám mây do chính bạn sở hữu.'
              : 'Sophia stores only pure relational text/JSON (~3 KB/run in D1: scripts, Sun Tzu V_BE math, KOL Personas, persona_hook_vault, SHA-256 approvals & 0%-fee S2S ledgers). All MP3/MP4 media flows directly across your own cloud accounts.'}
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center rounded-md border border-primary/20 bg-primary/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-primary">
          PURE-DATA · 0% MARKUP
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        {stages.map((stage) => {
          const Icon = stage.icon;
          return (
            <div
              key={stage.id}
              className="flex flex-col justify-between rounded-lg border border-border bg-card p-4"
            >
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">
                    {stage.badge}
                  </span>
                  <Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                </div>
                <h4 className="text-xs font-semibold leading-snug text-foreground sm:text-sm">
                  {stage.title}
                </h4>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  {stage.body}
                </p>
              </div>
              <Link
                href={stage.href}
                className="mt-3 inline-flex min-h-11 items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <span>{stage.cta}</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
