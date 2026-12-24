/**
 * Bilingual Pre-Render Backend Error Localizer
 *
 * Maps raw English backend pre-flight gate codes and error messages into
 * crystal-clear Vietnamese / English operator guidance with explicit `$0.00`
 * `fal.ai` credit spend reassurance.
 *
 * @module components/niche-studio/niche-prerender-error-localizer
 */

export interface LocalizeNichePrerenderErrorParams {
  code?: string;
  rawError?: string;
  locale: 'vi' | 'en';
}

type PrerenderErrorKey =
  | 'MISSING_CREATOR_AFFILIATE_CODE'
  | 'VIETNAM_PROMOTIONAL_BAN'
  | 'SINGAPORE_MAS_PSN08_RETAIL_BAN'
  | 'JURISDICTION_UNASSESSED_OR_BLOCKED'
  | 'MIEU_TOAN_RED_NO_GO'
  | 'BUDGET_CAP_EXCEEDED'
  | 'PERSONA_NICHE_MISMATCH'
  | 'BROLL_KEY_OUTSIDE_TENANT_SCOPE'
  | 'KILL_SWITCH_ACTIVE_OR_UNKNOWN'
  | 'WORKSPACE_ADMIN_REQUIRED'
  | 'UNAUTHORIZED'
  | 'WORKSPACE_RESOLUTION_FAILED'
  | 'VALIDATION_ERROR';

const LOCALIZED_MESSAGES: Record<PrerenderErrorKey, { vi: string; en: string }> = {
  MISSING_CREATOR_AFFILIATE_CODE: {
    vi: "Chưa nhập Mã Tiếp Thị cá nhân (Affiliate Code) — Hệ thống CHƯA gọi AI và CHƯA trừ $0.00 nào từ ví fal.ai của bạn. Vui lòng nhập mã ref đối tác của riêng bạn (ví dụ: ig8a7pwo482m, hoặc dán nguyên link affiliate để hệ thống tự bóc mã) vào ô 'Mã Tiếp Thị (Affiliate Code)' để 100% hoa hồng chảy thẳng về ví của bạn.",
    en: "Missing your creator Affiliate Code — $0.00 fal.ai credit was spent. Enter your personal partner code (e.g. ig8a7pwo482m, or paste your full referral link to auto-extract) into 'Affiliate Code' so 100% of commissions settle directly to you.",
  },
  VIETNAM_PROMOTIONAL_BAN: {
    vi: "Khu vực pháp lý VN bị chặn cho ngách Crypto Global (Nghị định 52/2024/NĐ-CP) — Hệ thống CHƯA trừ $0.00 nào từ ví fal.ai. Vui lòng đổi 'Khu Vực Pháp Lý' sang US, EU hoặc JP (hoặc chuyển sang ngách SaaS Global).",
    en: "Vietnam (VN) jurisdiction is blocked for Crypto Global under Decree 52/2024/NĐ-CP — $0.00 fal.ai credit was spent. Switch 'Jurisdiction' to US, EU, or JP, or switch to the SaaS Global niche.",
  },
  SINGAPORE_MAS_PSN08_RETAIL_BAN: {
    vi: "Khu vực Singapore (SG) bị chặn quảng bá Crypto bán lẻ theo quy định MAS PSN08 — Hệ thống CHƯA trừ $0.00 nào từ ví fal.ai. Vui lòng đổi 'Khu Vực Pháp Lý' sang US, EU hoặc JP.",
    en: "Singapore (SG) retail crypto promotion is blocked under MAS PSN08 — $0.00 fal.ai credit was spent. Select US, EU, or JP under 'Jurisdiction'.",
  },
  JURISDICTION_UNASSESSED_OR_BLOCKED: {
    vi: "Ngách Crypto Global khóa an toàn (fail-closed) với khu vực GLOBAL / SG / chưa được thẩm định — Hệ thống CHƯA trừ $0.00 nào từ ví fal.ai. Vui lòng chọn rõ 'Khu Vực Pháp Lý' là US, EU hoặc JP.",
    en: "Crypto Global fails closed on GLOBAL, SG, or unassessed jurisdictions — $0.00 fal.ai credit was spent. Explicitly select US, EU, or JP under 'Jurisdiction'.",
  },
  MIEU_TOAN_RED_NO_GO: {
    vi: "Cổng Miếu Toán (hoàn vốn 90 ngày) đã chặn kèo chưa đạt biên lợi nhuận (V_BE > 5.000 lượt xem hoặc điểm < 55/100) — Hệ thống CHƯA trừ $0.00 nào từ ví fal.ai. Hãy kiểm tra lại ô 'Hoa Hồng Ước Tính (USD / Đơn)' cho kèo tính theo % MRR hoặc giảm 'Trần Chi Phí Render'.",
    en: "Sun Tzu Miếu Toán 90-day payback gate blocked an unprofitable setup (V_BE > 5,000 views or score < 55/100) — $0.00 fal.ai credit was spent. Verify 'Estimated Commission (USD)' is accurately filled for % recurring deals or lower 'Max Render Cost'.",
  },
  BUDGET_CAP_EXCEEDED: {
    vi: "Trần chi phí render vượt giới hạn Gate 1 (tối đa 2.500 xu = $25.00 hoặc vượt trần tích lũy pilot) — Hệ thống CHƯA trừ $0.00 nào từ ví fal.ai. Hãy đặt 'Trần Chi Phí Render' về mức khuyến nghị 120–250 xu ($1.20–$2.50).",
    en: "Render budget exceeds Gate 1 ceiling (2,500 cents = $25.00 or cumulative pilot cap) — $0.00 fal.ai credit was spent. Set 'Max Render Cost' to the recommended 120–250 cents ($1.20–$2.50).",
  },
  PERSONA_NICHE_MISMATCH: {
    vi: "Nhân vật KOL Persona đang chọn bị khóa cho ngách khác — Hệ thống CHƯA trừ $0.00 nào từ ví fal.ai. Vui lòng chọn KOL khớp với ngách hiện tại hoặc chuyển về 'Chế Độ Chuẩn'.",
    en: "Selected KOL Persona is locked to a different niche — $0.00 fal.ai credit was spent. Pick a Persona matching the current niche or switch back to 'Standard Mode'.",
  },
  BROLL_KEY_OUTSIDE_TENANT_SCOPE: {
    vi: "Tệp B-Roll R2 nằm ngoài phạm vi workspace của bạn — Hệ thống CHƯA trừ $0.00 nào từ ví fal.ai. Vui lòng dùng đường dẫn HTTPS công khai hợp lệ hoặc tệp R2 thuộc chính workspace của bạn.",
    en: "B-Roll R2 asset key is outside your workspace tenant scope — $0.00 fal.ai credit was spent. Use a valid public HTTPS URL or an R2 key scoped to your workspace.",
  },
  KILL_SWITCH_ACTIVE_OR_UNKNOWN: {
    vi: "Công tắc an toàn (Kill Switch) đang BẬT hoặc chưa xác nhận — Hệ thống CHƯA trừ $0.00 nào từ ví fal.ai. Hãy tắt Kill Switch trong thẻ Gate 1 phía trên rồi bấm thử lại.",
    en: "Workspace Kill Switch is active or unverified — $0.00 fal.ai credit was spent. Disarm the Kill Switch in the Gate 1 readiness card above and retry.",
  },
  WORKSPACE_ADMIN_REQUIRED: {
    vi: "Tài khoản hiện tại chưa có quyền Quản Trị Workspace (Admin) để khởi chạy chiến dịch — Hệ thống CHƯA trừ $0.00 nào từ ví fal.ai. Vui lòng đăng nhập đúng tài khoản chủ workspace.",
    en: "Workspace Admin authorization is required to dispatch campaigns — $0.00 fal.ai credit was spent. Sign in with the workspace owner/admin account.",
  },
  UNAUTHORIZED: {
    vi: "Phiên đăng nhập đã hết hạn hoặc chưa đăng nhập — Hệ thống CHƯA trừ $0.00 nào từ ví fal.ai. Vui lòng đăng nhập lại rồi thử lại.",
    en: "Your session has expired or you are not signed in — $0.00 fal.ai credit was spent. Sign in again and retry.",
  },
  WORKSPACE_RESOLUTION_FAILED: {
    vi: "Không thể xác định thông tin workspace từ cơ sở dữ liệu tạm thời — Hệ thống CHƯA trừ $0.00 nào từ ví fal.ai. Vui lòng tải lại trang và thử lại sau vài giây.",
    en: "Workspace resolution failed temporarily — $0.00 fal.ai credit was spent. Reload the page and retry in a few seconds.",
  },
  VALIDATION_ERROR: {
    vi: "Dữ liệu biểu mẫu chưa hợp lệ (kiểm tra lại URL sản phẩm bắt đầu bằng https://, tên sản phẩm và các trường số) — Hệ thống CHƯA trừ $0.00 nào từ ví fal.ai.",
    en: "Form input validation failed (verify product URL starts with https://, product name, and numeric fields) — $0.00 fal.ai credit was spent.",
  },
};

function resolveExactCode(normalizedCode: string): PrerenderErrorKey | null {
  if (!normalizedCode) return null;
  if (normalizedCode === 'FORBIDDEN') return 'WORKSPACE_ADMIN_REQUIRED';
  if (Object.prototype.hasOwnProperty.call(LOCALIZED_MESSAGES, normalizedCode)) {
    return normalizedCode as PrerenderErrorKey;
  }
  return null;
}

function resolveErrorKey(code?: string, rawError?: string): PrerenderErrorKey | null {
  const normalizedCode = code?.trim().toUpperCase() ?? '';
  const exactKey = resolveExactCode(normalizedCode);
  if (exactKey) return exactKey;

  const lower = `${normalizedCode} ${rawError ?? ''}`.toLowerCase();

  if (
    lower.includes('kill_switch_active_or_unknown') ||
    lower.includes('kill switch')
  ) {
    return 'KILL_SWITCH_ACTIVE_OR_UNKNOWN';
  }
  if (
    lower.includes('missing_creator_affiliate_code') ||
    lower.includes('creator-owned byok affiliatecode')
  ) {
    return 'MISSING_CREATOR_AFFILIATE_CODE';
  }
  if (
    lower.includes('vietnam_promotional_ban') ||
    lower.includes('decree 52/2024') ||
    lower.includes('nghị định 52')
  ) {
    return 'VIETNAM_PROMOTIONAL_BAN';
  }
  if (
    lower.includes('singapore_mas_psn08_retail_ban') ||
    lower.includes('singapore_mas_psn08') ||
    lower.includes('mas psn08')
  ) {
    return 'SINGAPORE_MAS_PSN08_RETAIL_BAN';
  }
  if (
    lower.includes('jurisdiction_unassessed_or_blocked') ||
    lower.includes('fail-closed regulated crypto policy') ||
    lower.includes('unassessed jurisdiction')
  ) {
    return 'JURISDICTION_UNASSESSED_OR_BLOCKED';
  }
  if (
    lower.includes('mieu_toan_red_no_go') ||
    lower.includes('render blocked') ||
    lower.includes('chặn render') ||
    lower.includes('break even')
  ) {
    return 'MIEU_TOAN_RED_NO_GO';
  }
  if (
    lower.includes('budget_cap_exceeded') ||
    lower.includes('exceeds the proposed gate 1 vertical ceiling')
  ) {
    return 'BUDGET_CAP_EXCEEDED';
  }
  if (
    lower.includes('persona_niche_mismatch') ||
    lower.includes('conflicts with offer niche')
  ) {
    return 'PERSONA_NICHE_MISMATCH';
  }
  if (lower.includes('broll_key_outside_tenant_scope')) {
    return 'BROLL_KEY_OUTSIDE_TENANT_SCOPE';
  }
  if (lower.includes('workspace admin authorization required')) {
    return 'WORKSPACE_ADMIN_REQUIRED';
  }
  return null;
}

export function localizeNichePrerenderError({
  code,
  rawError,
  locale,
}: LocalizeNichePrerenderErrorParams): string {
  const key = resolveErrorKey(code, rawError);
  if (key) {
    return LOCALIZED_MESSAGES[key][locale];
  }
  const trimmed = rawError?.trim();
  if (trimmed) return trimmed;
  return locale === 'vi'
    ? 'Không thể khởi chạy chiến dịch ($0.00 từ ví fal.ai đã bị trừ).'
    : 'Failed to dispatch campaign ($0.00 fal.ai credit was spent).';
}
