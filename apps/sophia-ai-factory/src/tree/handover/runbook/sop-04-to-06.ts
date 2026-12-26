/**
 * SOP 04 to 06: Subscription Tiers & Billing, 4-Tab 8-Node Sun Tzu Operations, 34-Code Troubleshooting.
 * Layer: tree (Domain operations; imports only from @/seed)
 *
 * @module tree/handover/runbook/sop-04-to-06
 */

import type { RunbookContent } from '@/seed/handover/handover-types';
import { SOP_05_OPERATIONS } from './sop-05-operations';
import { SOP_06_TROUBLESHOOTING } from './sop-06-troubleshooting';

export { SOP_05_OPERATIONS, SOP_06_TROUBLESHOOTING };

export const SOPS_04_TO_06: RunbookContent[] = [
  {
    id: 'sop-04',
    slug: 'billing',
    number: '04',
    titleEn: '04. Subscription Tiers, MCU Credits & NOWPayments USDT Billing',
    titleVi: '04. Gói Cước, Hạn Mức MCU & Thanh Toán NOWPayments USDT',
    summaryEn:
      'Tier matrix (BASIC $199, PREMIUM $399, ENTERPRISE $799, MASTER $4,999), MCU allocations, NOWPayments USDT sole active checkout (all VN QR/bank rails hidden on standby FEATURE_PAYOS="false", Polar/PayPal banned), and D1 IPN verification.',
    summaryVi:
      'Bảng gói cước (BASIC $199, PREMIUM $399, ENTERPRISE $799, MASTER $4,999), hạn mức MCU, thanh toán duy nhất NOWPayments USDT (cổng QR/ngân hàng VN ẩn dự phòng FEATURE_PAYOS="false", cấm Polar/PayPal) và kiểm tra IPN D1.',
    category: 'Billing & Finance',
    readTimeMinutes: 10,
    tags: ['billing', 'tiers', 'nowpayments', 'usdt', 'mcu'],
    author: 'Sophia Financial Ops',
    lastVerified: '2026-12-23',
    contentEn: `# 04. Subscription Tiers, MCU Credits & NOWPayments USDT Billing

## 1. Objective
Manage Sophia platform subscriptions, MCU compute balances, and USDT invoice activations with zero hidden AI markups and strict payment-rail compliance.

## 2. Pre-Flight Checklist & Payment Rails Policy
- **Primary & Sole Active Checkout:** **NOWPayments (USDT) ONLY** (TRC-20 / ERC-20 / Polygon / Arbitrum) with HMAC-SHA512 IPN verification and D1 Atomic Lock (\`INSERT ... ON CONFLICT DO NOTHING\`) anti-replay protection.
- **Regional Standby Rails:** All Vietnam domestic QR/bank rails remain **hidden on dormant standby** (\`FEATURE_PAYOS="false"\`, dormant backend routes fail-closed \`503\`) until explicit Founder unlock.
- **Strictly Banned Gateways:** Polar.sh and PayPal are permanently prohibited.
- **0% AI Markup:** Your \`$10\` Pay-As-You-Go \`FAL_KEY\` balance is billed directly by \`fal.ai\` — Sophia never touches or marks up your BYOK wallet.

## 3. Subscription Tier & MCU Decision Matrix
| Tier | Price | Monthly MCU | Key Capabilities (Waves 9–11) |
|---|---|---|---|
| **BASIC** | $199 / mo | Standard MCU | ZAi Deal Radar v2 (6 Direct-Brand SaaS infrastructures, Brand Logos, D1 Dismiss/Undo), core affiliate scripts, \`<4KB\` Coupon-Lock Micro-Bridge & Zero-Payout Direct \`$\` S2S reconciliation |
| **PREMIUM (Growth)** | $399 / mo | Growth MCU | Full **4-Tab \`/video-studio\`** (1-Key \`$10 FAL_KEY\` 8-Node Factory, Tab 2 60fps Split-Screen 60/40 WebCodecs NLE, Tab 3 16:9→9:16 Hysteresis Clipper & 3-in-1 Multi-Hook Matrix, 12 Global Languages & 5-Gate Viral Distribution) |
| **ENTERPRISE** | $799 / mo | Fleet MCU | Multi-channel KOL fleet, isolated ZAi Deal Radar v2 workspace CRM, 12-Locale Geo-Prime \`+32m/+64m\` stagger scheduling & 5-tier team RBAC |
| **MASTER** | $4,999 one-time | Unlimited / VIP | Sovereign white-label factory, **347-Deal MASTER Intelligence Vault (\`100 FirstPromoter + 100 Rewardful + 147 In-House Direct\` + Continuous Policy History) + Self-Service \`~/.zai/bin/zai cockpit\` Single-Screen War-Room** (\`56%/44%\` \`Terminal.app\` \`tmux\` + \`10Hz\` Radar + \`Option+A\` Exit-7), isolated VIP handover profile (\`tier='MASTER'\`, \`role='user'\`, \`org_role='owner'\`), custom domains & Co-Founder parity |

## 4. Verification Proof & Resolving Pending NOWPayments IPN Activations
1. Locate the \`payment_id\` in NOWPayments Dashboard -> Payments and confirm network confirmation (\`finished\` / \`confirmed\`).
2. Inspect D1 webhook logs:
\`\`\`sql
SELECT * FROM nowpayments_webhook_logs WHERE payment_id = '<PAYMENT_ID>';
\`\`\`
3. Confirm \`subscriptions.status = 'active'\` and \`tier\` matches the uppercase enum (\`BASIC | PREMIUM | ENTERPRISE | MASTER\`).
4. If an IPN was delayed past the 5-minute stale-lock window, trigger NOWPayments IPN resend from the NOWPayments dashboard — the idempotent event ID (\`nowpayments_{id}_{status}\`) activates cleanly without double-crediting.
`,
    contentVi: `# 04. Gói Cước, Hạn Mức MCU & Thanh Toán NOWPayments USDT

## 1. Mục Tiêu
Quản lý gói thuê bao nền tảng Sophia, hạn mức MCU và đối soát kích hoạt hóa đơn USDT minh bạch, 0% phí đội giá AI và tuân thủ tuyệt đối chính sách cổng thanh toán.

## 2. Checklist Tiền Kiểm & Chính Sách Cổng Thanh Toán
- **Cổng Thanh Toán Duy Nhất Đang Hoạt Động:** **NOWPayments (USDT) DUY NHẤT** (TRC-20 / ERC-20 / Polygon / Arbitrum) với xác thực IPN HMAC-SHA512 và khóa nguyên tử D1 Atomic Lock (\`INSERT ... ON CONFLICT DO NOTHING\`) chống ghi trùng.
- **Cổng Dự Phòng Nội Địa:** Toàn bộ cổng QR/ngân hàng nội địa VN ở trạng thái **ẩn dự phòng** (\`FEATURE_PAYOS="false"\`, route backend ngủ đông fail-closed \`503\`) cho đến khi có lệnh mở khóa từ Founder.
- **Cổng Nghiêm Cấm:** Polar.sh và PayPal bị cấm vĩnh viễn.
- **0% Phụ Thu AI:** Số dư ví \`$10\` Pay-As-You-Go của \`FAL_KEY\` thanh toán trực tiếp với \`fal.ai\` — Sophia không bao giờ giữ hộ hay đội giá.

## 3. Ma Trận Gói Cước & Hạn Mức MCU
| Gói Dịch Vụ | Giá Niêm Yết | Hạn Mức MCU | Tính Năng Cốt Lõi (Waves 9–11) |
|---|---|---|---|
| **BASIC** | $199 / tháng | MCU tiêu chuẩn | ZAi Deal Radar v2 (6 hạ tầng Direct-Brand SaaS, Brand Logos, D1 Dismiss/Undo), kịch bản affiliate, \`<4KB\` Coupon-Lock Micro-Bridge & Zero-Payout đối soát \`$\` trực tiếp S2S |
| **PREMIUM (Growth)** | $399 / tháng | MCU tăng trưởng | Trọn bộ **4-Tab \`/video-studio\`** (Nhà máy 8-Node 1-Key \`$10 FAL_KEY\`, Tab 2 WebCodecs NLE 60fps Split-Screen 60/40, Tab 3 Clipper 16:9→9:16 Hysteresis & Ma trận 3-in-1 Multi-Hook, 12 ngôn ngữ & Phân phối Viral 5 Cổng) |
| **ENTERPRISE** | $799 / tháng | MCU đội nhóm | Quản lý đội kênh KOL đa nền tảng, CRM ZAi Deal Radar v2 cô lập theo workspace, lịch giờ vàng 12 thị trường \`+32m/+64m\` & phân quyền RBAC 5 cấp |
| **MASTER** | $4,999 trọn đời | Toàn quyền / VIP | Nhà máy White-Label độc lập, **Kho Tình Báo 347 Kèo MASTER (\`100 FirstPromoter + 100 Rewardful + 147 In-House Direct\` + Lịch Sử Chính Sách Liên Tục) + Trạm Tự Cài \`~/.zai/bin/zai cockpit\` Màn Hình Đơn War-Room** (\`56%/44%\` \`Terminal.app\` \`tmux\` + Radar \`10Hz\` + \`Option+A\` Exit-7), hồ sơ bàn giao VIP độc lập (\`tier='MASTER'\`, \`role='user'\`, \`org_role='owner'\`), tên miền riêng & đặc quyền Co-Founder |

## 4. Bằng Chứng Xác Minh & Xử Lý Khi USDT IPN Chậm Kích Hoạt
1. Lấy \`payment_id\` trên trang quản trị NOWPayments và xác nhận trạng thái trên chuỗi (\`finished\` / \`confirmed\`).
2. Kiểm tra nhật ký IPN trên D1:
\`\`\`sql
SELECT * FROM nowpayments_webhook_logs WHERE payment_id = '<PAYMENT_ID>';
\`\`\`
3. Xác nhận bảng \`subscriptions\` có \`status = 'active'\` và \`tier\` viết hoa đúng chuẩn (\`BASIC | PREMIUM | ENTERPRISE | MASTER\`).
4. Nếu IPN bị trễ quá cửa sổ khóa 5 phút, bấm gửi lại IPN từ trang NOWPayments — mã sự kiện idempotent (\`nowpayments_{id}_{status}\`) tự kích hoạt an toàn mà không ghi trùng.
`,
  },
  SOP_05_OPERATIONS,
  SOP_06_TROUBLESHOOTING,
];
