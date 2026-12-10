import React from 'react';
import { Sparkles, Send, Copy, Check } from 'lucide-react';

interface ReferralLinksTabProps {
  isVi: boolean;
  subId: string;
  setSubId: (val: string) => void;
  primaryShareLink: string;
  telegramBotLink: string;
  copiedKey: string | null;
  copyToClipboard: (text: string, key: string) => void;
}

const COPY = {
  vi: {
    shareTitle: 'Link Tiếp Thị Chính Thức',
    shareDesc:
      'Mỗi lượt nhấp sẽ lưu cookie 60 ngày. Mọi đơn đăng ký Starter ($199), Growth ($399), Premium ($799) sẽ tự động cộng 20%–30% MRR cho bạn.',
    subIdLabel: 'Thêm Chiến Dịch Sub-ID (Tùy chọn):',
    telegramTitle: 'Deep Link Bot Telegram Bán Hàng',
    telegramDesc:
      'Gửi khách hàng trực tiếp vào bot @Sophia_Bbot. Bot sẽ tự động chào, khảo sát nhu cầu, gửi video demo và chốt đơn với mã SOLO100 kèm ghi nhận hoa hồng cho bạn.',
    tipTitle: 'Mẹo Tăng Chuyển Đổi',
    tipBody:
      'Đặt link Telegram này vào bio TikTok hoặc YouTube Shorts của bạn để tăng tỷ lệ chốt đơn lên đến 35%.',
    copied: 'Đã chép',
    copy: 'Sao chép',
  },
  en: {
    shareTitle: 'Personalized Affiliate Share Link',
    shareDesc:
      'Each visitor click is tracked via a 60-day attribution cookie. Every recurring subscription ($199 Starter, $399 Growth, $799 Premium) credits you 20%–30% MRR.',
    subIdLabel: 'Custom Sub-ID Parameter (Optional):',
    telegramTitle: 'Telegram Sales Bot Deep Link',
    telegramDesc:
      'Send traffic directly to our automated @Sophia_Bbot. The bot qualifies leads, sends instant demo videos, and triggers checkout with promo code SOLO100 while attributing to your partner ID.',
    tipTitle: 'High Conversion Tip',
    tipBody:
      'Place this Telegram link in your TikTok/Shorts bio for up to 35% higher checkout completion.',
    copied: 'Copied',
    copy: 'Copy',
  },
} as const;

interface CopyLinkButtonProps {
  copied: boolean;
  copiedLabel: string;
  copyLabel: string;
  className: string;
  onClick: () => void;
}

function CopyLinkButton({
  copied,
  copiedLabel,
  copyLabel,
  className,
  onClick,
}: CopyLinkButtonProps) {
  return (
    <button type="button" onClick={onClick} className={className}>
      {copied ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
      {copied ? copiedLabel : copyLabel}
    </button>
  );
}

export function ReferralLinksTab({
  isVi,
  subId,
  setSubId,
  primaryShareLink,
  telegramBotLink,
  copiedKey,
  copyToClipboard,
}: ReferralLinksTabProps) {
  const t = isVi ? COPY.vi : COPY.en;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="bg-card border border-border p-6 rounded-2xl space-y-4">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-primary-400" />
          {t.shareTitle}
        </h2>
        <p className="text-xs text-muted-foreground">{t.shareDesc}</p>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-muted-foreground">
            {t.subIdLabel}
          </label>
          <input
            type="text"
            value={subId}
            onChange={(e) => setSubId(e.target.value)}
            placeholder="e.g. tiktok_short_01, youtube_bio, x_thread"
            className="w-full text-xs font-mono bg-muted/60 border border-border px-3 py-2 rounded-lg focus:outline-none focus:border-primary-500"
          />
        </div>

        <div className="flex items-center gap-2 bg-muted/40 border border-border p-3 rounded-xl">
          <code className="text-xs font-mono text-cyan-300 break-all flex-1">
            {primaryShareLink}
          </code>
          <CopyLinkButton
            copied={copiedKey === 'web-link'}
            copiedLabel={t.copied}
            copyLabel={t.copy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-500 text-white rounded-lg text-xs font-medium hover:bg-primary-600 transition"
            onClick={() => copyToClipboard(primaryShareLink, 'web-link')}
          />
        </div>
      </div>

      <div className="bg-card border border-border p-6 rounded-2xl space-y-4">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <Send className="w-5 h-5 text-cyan-400" />
          {t.telegramTitle}
        </h2>
        <p className="text-xs text-muted-foreground">{t.telegramDesc}</p>

        <div className="flex items-center gap-2 bg-muted/40 border border-border p-3 rounded-xl mt-4">
          <code className="text-xs font-mono text-cyan-300 break-all flex-1">
            {telegramBotLink}
          </code>
          <CopyLinkButton
            copied={copiedKey === 'tg-link'}
            copiedLabel={t.copied}
            copyLabel={t.copy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-cyan-600 text-white rounded-lg text-xs font-medium hover:bg-cyan-700 transition"
            onClick={() => copyToClipboard(telegramBotLink, 'tg-link')}
          />
        </div>

        <div className="text-xs text-muted-foreground bg-primary-500/10 border border-primary-500/20 p-3 rounded-xl">
          💡 <strong>{t.tipTitle}:</strong> {t.tipBody}
        </div>
      </div>
    </div>
  );
}
