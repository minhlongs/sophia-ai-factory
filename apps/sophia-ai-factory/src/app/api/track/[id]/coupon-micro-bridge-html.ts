/**
 * CSP-Clean Edge Coupon-Lock Micro-Bridge HTML Renderer (<4KB, zero R2).
 *
 * Emits zero `<script>` tags unless a valid hex CSP nonce is provided.
 * Strictly escapes `destinationUrl` and `coupon` to prevent XSS/attribute breakout.
 */

const VALID_NONCE_RE = /^[a-f0-9]{16,64}$/i;

export interface CouponMicroBridgeHtmlParams {
  readonly destinationUrl: string;
  readonly coupon: string;
  readonly locale: 'vi' | 'en';
  readonly nonce?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function assertHttpOrHttpsUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // Fall through to throw below.
  }
  throw new Error('Invalid destination URL');
}

export function renderCouponMicroBridgeHtml(params: CouponMicroBridgeHtmlParams): string {
  const safeUrl = assertHttpOrHttpsUrl(params.destinationUrl);
  const escapedUrl = escapeHtml(safeUrl);
  const escapedCoupon = escapeHtml(params.coupon);
  const isVi = params.locale === 'vi';

  const title = isVi ? 'Mã ưu đãi đối tác' : 'Partner Promo Code';
  const badge = isVi ? 'MÃ ƯU ĐÃI ĐỐI TÁC' : 'PARTNER PROMO CODE';
  const hint = isVi
    ? 'Mã ưu đãi đối tác (nhập khi thanh toán trên web/máy tính để giữ giảm giá)'
    : 'Partner promo code (enter at checkout on mobile or desktop)';
  const cta = isVi
    ? 'Tiếp tục tới trang ưu đãi chính thức →'
    : 'Continue to official offer →';
  const redirectNote = isVi
    ? 'Tự động chuyển hướng sau 2 giây...'
    : 'Redirecting automatically in 2 seconds...';
  const copiedText = isVi ? 'Đã sao chép mã!' : 'Code copied!';

  const validNonce =
    typeof params.nonce === 'string' && VALID_NONCE_RE.test(params.nonce)
      ? params.nonce
      : null;

  const scriptBlock = validNonce
    ? `<script nonce="${validNonce}">(function(){var b=document.getElementById("cp");var s=document.getElementById("st");if(!b)return;b.addEventListener("click",function(){var c=b.getAttribute("data-c");if(c&&navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(c).then(function(){if(s)s.textContent=b.getAttribute("data-ok")||"";}).catch(function(){});}});})();</script>`
    : '';

  return `<!doctype html><html lang="${isVi ? 'vi' : 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta http-equiv="refresh" content="2;url=${escapedUrl}"><title>${title}</title><style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px;background:#090A10;color:#F8F9FC;font-family:system-ui,-apple-system,sans-serif}.c{width:100%;max-width:420px;background:#121420;border:1px solid #262A3E;border-radius:16px;padding:24px;text-align:center}.b{display:inline-block;font-size:11px;letter-spacing:.08em;color:#F59E0B;margin-bottom:12px;font-weight:700}.p{display:inline-block;padding:12px 22px;margin:6px 0 12px;border-radius:10px;border:1px dashed #6366F1;background:#181B2C;color:#FFFFFF;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:24px;font-weight:700;letter-spacing:.12em;cursor:pointer}.h{margin:0 0 18px;font-size:14px;line-height:1.45;color:#B8BED4}.a{display:inline-flex;align-items:center;justify-content:center;width:100%;min-height:48px;padding:12px 18px;border-radius:10px;background:#6366F1;color:#FFFFFF;text-decoration:none;font-size:15px;font-weight:600}.n{margin:12px 0 0;font-size:12px;color:#8A92AE}</style></head><body><main class="c"><div class="b">${badge}</div><div><button id="cp" type="button" class="p" data-c="${escapedCoupon}" data-ok="${escapeHtml(copiedText)}">${escapedCoupon}</button></div><p class="h">${hint}</p><a class="a" href="${escapedUrl}" rel="noopener noreferrer">${cta}</a><p id="st" class="n">${redirectNote}</p></main>${scriptBlock}</body></html>`;
}
