/**
 * MASTER ZAi Workstation CLI & Skills Update Notification Email
 *
 * Bilingual Vietnamese + English template tailored to the Automatic-Car
 * operator mental model (zero internal paths, zero developer jargon).
 *
 * @module tree/email/templates/zai-cli-update
 */

import { htmlWrapper, ctaButton, htmlToText, BASE_URL } from './shared-layout';

export interface ZaiCliUpdateEmailData {
  ownerFullName: string;
  cliVersion: string;
  bundleShortHash: string;
  highlightsVi: readonly string[];
  highlightsEn: readonly string[];
  unsubscribeUrl?: string;
  locale?: string;
}

export interface RenderedZaiCliUpdateEmail {
  html: string;
  text: string;
  subject: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSafeHttpUrl(raw?: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  if (/[\r\n]/.test(raw)) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function renderHighlightsList(items: readonly string[]): string {
  return items
    .slice(0, 5)
    .map(
      (item) =>
        `<li style="margin:0 0 8px;line-height:1.55;color:#e4e4e7">${escapeHtml(item)}</li>`,
    )
    .join('');
}

export function renderZaiCliUpdate(data: ZaiCliUpdateEmailData): RenderedZaiCliUpdateEmail {
  const safeName = escapeHtml(data.ownerFullName?.trim() || 'MASTER Operator');
  const safeVersion = escapeHtml(data.cliVersion?.trim() || 'latest');
  const safeHash = escapeHtml(data.bundleShortHash?.trim() || 'release');
  const safeUnsubUrl = isSafeHttpUrl(data.unsubscribeUrl);
  const dashboardUrl = `${BASE_URL}/vi/dashboard`;

  const subject = `[ZAi MASTER] Bản nâng cấp mới (${data.bundleShortHash}) — Gõ zai update (3 giây) | New ZAi Update`;

  const viList = renderHighlightsList(
    data.highlightsVi.length > 0
      ? data.highlightsVi
      : ['Cập nhật công cụ dựng video 4K và kỹ năng mới nhất cho máy trạm ZAi.'],
  );
  const enList = renderHighlightsList(
    data.highlightsEn.length > 0
      ? data.highlightsEn
      : ['Latest 4K video production upgrades and sovereign skills for your ZAi Workstation.'],
  );

  const codePillStyle =
    'display:inline-block;background:#18181b;border:1px solid rgba(167,139,250,0.35);border-radius:6px;padding:3px 8px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px;color:#c4b5fd';

  const unsubBlock = safeUnsubUrl
    ? `<p style="color:#71717a;font-size:12px;margin:16px 0 0;line-height:1.5">
        Không muốn nhận email thông báo bản nâng cấp ZAi?
        <a href="${escapeHtml(safeUnsubUrl)}" style="color:#a78bfa;text-decoration:underline">Hủy đăng ký 1 chạm / 1-Click Unsubscribe</a>
      </p>`
    : '';

  const content = `
    <p style="margin:0 0 12px;font-size:15px">Xin chào <strong>${safeName}</strong> / Hello <strong>${safeName}</strong>,</p>
    <p style="margin:0 0 18px;line-height:1.6;color:#d4d4d8">
      Bản nâng cấp <strong>ZAi Workstation</strong> mới (<code>${safeVersion}</code> · <code>#${safeHash}</code>) đã sẵn sàng trên hệ thống Sophia AI Factory.
      Quá trình cập nhật mất <strong>3 giây</strong> và bảo toàn <strong>100% kho BYOK keys, hồ sơ KOL và các chiến dịch đang chạy</strong>.
    </p>

    <div style="background:rgba(24,24,27,0.75);border:1px solid rgba(255,255,255,0.1);border-radius:12px;padding:18px;margin:0 0 20px">
      <p style="margin:0 0 10px;font-weight:700;color:#fbbf24;font-size:14px">🇻🇳 HƯỚNG DẪN CẬP NHẬT NHANH (CHẾ ĐỘ XE SỐ TỰ ĐỘNG)</p>
      <p style="margin:0 0 10px;line-height:1.6;color:#d4d4d8;font-size:14px">
        <strong>1. Nếu War-Room (tmux) đang MỞ:</strong> gõ lệnh
        <span style="${codePillStyle}">~/.zai/bin/zai update</span>
        (sau khi phiên render rảnh, chạy <span style="${codePillStyle}">zai cockpit --restart</span>).
      </p>
      <p style="margin:0 0 10px;line-height:1.6;color:#d4d4d8;font-size:14px">
        <strong>2. Nếu War-Room đang ĐÓNG:</strong> không cần thao tác thêm — lần tới bạn mở
        <span style="${codePillStyle}">zai cockpit</span> hệ thống sẽ tự động nâng cấp ngầm.
      </p>
      <p style="margin:0;line-height:1.6;color:#d4d4d8;font-size:14px">
        <strong>3. Kiểm tra nhanh sau khi cập nhật:</strong>
        <span style="${codePillStyle}">~/.zai/bin/zai doctor</span>
      </p>
    </div>

    <p style="margin:0 0 8px;font-weight:600;color:#f4f4f5;font-size:14px">Điểm nổi bật của bản phát hành này:</p>
    <ul style="margin:0 0 20px;padding-left:20px;font-size:14px">${viList}</ul>

    <hr style="border:none;border-top:1px solid rgba(255,255,255,0.1);margin:20px 0">

    <div style="background:rgba(24,24,27,0.55);border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:16px;margin:0 0 18px">
      <p style="margin:0 0 8px;font-weight:700;color:#93c5fd;font-size:14px">🇬🇧 QUICK UPDATE GUIDE (AUTOMATIC-CAR MODE)</p>
      <p style="margin:0 0 8px;line-height:1.55;color:#d4d4d8;font-size:13px">
        <strong>• War-Room OPEN:</strong> run <span style="${codePillStyle}">~/.zai/bin/zai update</span> (3 seconds; preserves 100% of BYOK keys, KOL profiles, and runs), then <span style="${codePillStyle}">zai cockpit --restart</span> when idle.
      </p>
      <p style="margin:0 0 8px;line-height:1.55;color:#d4d4d8;font-size:13px">
        <strong>• War-Room CLOSED:</strong> your next <span style="${codePillStyle}">zai cockpit</span> launch auto-updates silently in the background.
      </p>
      <p style="margin:0;line-height:1.55;color:#d4d4d8;font-size:13px">
        <strong>• Health check:</strong> <span style="${codePillStyle}">~/.zai/bin/zai doctor</span>
      </p>
    </div>

    <p style="margin:0 0 8px;font-weight:600;color:#f4f4f5;font-size:14px">What's new in this release:</p>
    <ul style="margin:0 0 22px;padding-left:20px;font-size:13px">${enList}</ul>

    ${ctaButton('Mở Sophia MASTER Dashboard / Open Dashboard', dashboardUrl, 'linear-gradient(135deg,#7c3aed,#2563eb)')}
    ${unsubBlock}
  `;

  const html = htmlWrapper(
    content,
    'rgba(124,58,237,0.14)',
    'rgba(37,99,235,0.14)',
    'rgba(139,92,246,0.32)',
  );

  return {
    html,
    text: htmlToText(html),
    subject,
  };
}
