/**
 * SOP 04 to 06: Subscription Tiers & Billing, 8-Node Sun Tzu Operations, Troubleshooting.
 * Layer: tree (Domain operations; imports only from @/seed)
 *
 * @module tree/handover/runbook/sop-04-to-06
 */

import type { RunbookContent } from '@/seed/handover/handover-types';
import { SOP_06_TROUBLESHOOTING } from './sop-06-troubleshooting';

export { SOP_06_TROUBLESHOOTING };

export const SOPS_04_TO_06: RunbookContent[] = [
  {
    id: 'sop-04',
    slug: 'billing',
    number: '04',
    titleEn: '04. Subscription Tiers, MCU Credits & USDT Billing',
    titleVi: '04. Gói Cước, Tín Dụng MCU & Thanh Toán USDT',
    summaryEn: 'Tier matrix (BASIC_PILOT_14D, BASIC $199, PREMIUM $399, ENTERPRISE $799, MASTER $4,999), MCU allocations, NOWPayments USDT primary checkout, and PayOS VietQR legacy backup.',
    summaryVi: 'Bảng gói cước (BASIC_PILOT_14D, BASIC $199, PREMIUM $399, ENTERPRISE $799, MASTER $4,999), hạn mức MCU, thanh toán chính NOWPayments USDT và đối soát PayOS VietQR.',
    category: 'Billing & Finance',
    readTimeMinutes: 10,
    tags: ['billing', 'tiers', 'nowpayments', 'payos', 'usdt', 'mcu'],
    author: 'Sophia Financial Ops',
    lastVerified: '2026-12-18',
    contentEn: `# 04. Subscription Tiers, MCU Credits & USDT Billing

## Payment Rails Policy
- **Primary & Sole Active Checkout**: **NOWPayments USDT** (TRC-20 / ERC-20) with HMAC-SHA512 IPN verification and D1 Atomic Lock anti-replay protection.
- **Vietnam Legacy IPN Reconciliation**: **PayOS (VietQR)** retained solely for existing invoice/IPN reconciliation.
- **Strictly Banned Gateways**: Polar.sh and PayPal are permanently prohibited.

## Subscription Tier & MCU Matrix
| Tier | Price | Monthly MCU | Key Capabilities |
|---|---|---|---|
| **BASIC_PILOT_14D** | 1,990,000 VND / $79 (14d) | 500 MCU | AI scripts, campaign planning & affiliate assets (0 cloud video renders) |
| **BASIC** | $199 / mo | Standard MCU | Core affiliate scripts, shortlinks & tracking |
| **PREMIUM (Growth)** | $399 / mo | Growth MCU | Full 8-Node Cloud Video Rendering (Hybrid & Standard) + Auto-Publish |
| **ENTERPRISE** | $799 / mo | Fleet MCU | Multi-channel KOL fleet, priority Inngest workers & team RBAC |
| **MASTER** | $4,999 / mo | Unlimited / VIP | Sovereign white-label factory, custom domains & Co-Founder parity |

## Resolving Pending NOWPayments IPN Activations
1. Locate the \`payment_id\` in NOWPayments Dashboard -> Payments.
2. Inspect D1 webhook logs:
\`\`\`sql
SELECT * FROM nowpayments_webhook_logs WHERE payment_id = '<PAYMENT_ID>';
\`\`\`
3. Confirm \`subscriptions.status = 'active'\` and \`tier\` matches uppercase enum (\`BASIC | PREMIUM | ENTERPRISE | MASTER\`).
`,
    contentVi: `# 04. Gói Cước, Tín Dụng MCU & Thanh Toán USDT

## Chính Sách Cổng Thanh Toán
- **Cổng Chính Duy Nhất**: **NOWPayments USDT** (TRC-20 / ERC-20) xác thực IPN HMAC-SHA512 kết hợp khóa nguyên tử D1 Atomic Lock chống ghi trùng.
- **Dự Phòng Đối Soát VN (Legacy)**: **PayOS (VietQR)** chỉ giữ lại để đối soát webhook IPN lịch sử.
- **Cổng Nghiêm Cấm**: Tuyệt đối không sử dụng Polar.sh và PayPal.

## Bảng Gói Cước & Hạn Mức MCU
| Gói Dịch Vụ | Giá Niêm Yết | Hạn Mức MCU | Tính Năng Cốt Lõi |
|---|---|---|---|
| **BASIC_PILOT_14D** | 1.990.000 VND / $79 (14 ngày) | 500 MCU | Kịch bản AI, kế hoạch chiến dịch & tài sản affiliate (chưa gồm render cloud) |
| **BASIC** | $199 / tháng | MCU tiêu chuẩn | Kịch bản affiliate, shortlink & đo lường cơ bản |
| **PREMIUM (Growth)** | $399 / tháng | MCU tăng trưởng | Đầy đủ dựng video Cloud 8-Node (Hybrid & Standard) + Auto-Publish |
| **ENTERPRISE** | $799 / tháng | MCU đội nhóm | Quản lý đội kênh KOL đa nền tảng & phân quyền RBAC |
| **MASTER** | $4,999 / tháng | Toàn quyền / VIP | Nhà máy White-Label độc lập, tên miền riêng & đặc quyền Co-Founder |

## Xử Lý Khi Thanh Toán USDT Chậm Kích Hoạt
1. Lấy mã \`payment_id\` trên trang quản trị NOWPayments.
2. Kiểm tra nhật ký IPN trên D1:
\`\`\`sql
SELECT * FROM nowpayments_webhook_logs WHERE payment_id = '<PAYMENT_ID>';
\`\`\`
3. Xác nhận bảng \`subscriptions\` có \`status = 'active'\` và \`tier\` viết hoa đúng chuẩn (\`BASIC | PREMIUM | ENTERPRISE | MASTER\`).
`,
  },
  {
    id: 'sop-05',
    slug: 'operations',
    number: '05',
    titleEn: '05. 8-Node Sun Tzu KOL Video Factory Operations',
    titleVi: '05. Vận Hành Nhà Máy 8-Node Sun Tzu KOL Video Factory',
    summaryEn: 'End-to-end 8-Node Sun Tzu doctrine: Miếu Toán 90-day SaaS payback, Tác Chiến Hybrid routing, Mưu Công Proof Cards, Quân Hình render, Thế SHA-256 Gate, Hư Thực 80/20 Hook Vault, Quân Tranh publish, and Cửu Biến 21-day trial baking.',
    summaryVi: 'Quy trình 8-Node Binh Pháp Tôn Tử: Miếu Toán hoàn vốn 90 ngày, Tác Chiến Hybrid, Mưu Công Proof Cards, Quân Hình render, Thế Duyệt SHA-256, Hư Thực Hook Vault 80/20, Quân Tranh đăng kênh và Cửu Biến 21 ngày trial baking.',
    category: 'Operations',
    readTimeMinutes: 16,
    tags: ['sun-tzu', '8-node', 'niche-studio', 'hook-vault', 'trial-baking', 'telegram'],
    author: 'Sophia Operations',
    lastVerified: '2026-12-18',
    contentEn: `# 05. 8-Node Sun Tzu KOL Video Factory Operations

## The 8-Node Production Pipeline (\`/dashboard/niche-studio\`)
1. **Node 1 — Miếu Toán (Unit Economics & 90-Day Payback Gate):** Rejects unprofitable offers before spending a cent on rendering. Recurring SaaS offers are evaluated on a **90-day payback window** against Hybrid (~$0.45) or Standard (~$2.00) render cost.
2. **Node 2 — Tác Chiến (Hybrid vs Standard Routing):** Routes campaigns to **Hybrid 12s/48s (~$0.45)** for rapid testing or **Standard 60s (~$2.00)** for flagship authority clips.
3. **Node 3 — Mưu Công (Deterministic Proof Cards):** Injects verified pricing, commission, and feature tables as deterministic overlays with **0% hallucinated pricing**.
4. **Node 4 — Quân Hình (Keyframe Multi-Track Render):** Inngest orchestrates split ElevenLabs lip-sync audio, HeyGen avatar clip, fal.ai Flux Schnell B-Roll, and single-track millisecond-aligned \`fal-ai/ffmpeg-api/compose\`.
5. **Node 5 — Thế (Jurisdiction Compliance & CEO SHA-256 Gate):** Runs lexical guard (\`PROHIBITED_FINANCIAL_CLAIM\`), jurisdiction guard, locks \`payload_sha256\`, and awaits 1-tap CEO approval on \`/dashboard/approvals\` or Telegram \`@Sophia_Bbot\`.
6. **Node 6 — Hư Thực (80/20 Chính/Kỳ Hook Vault):** Allocates **80% Chính (proven winning hooks)** and **20% Kỳ (experimental angles)** to compound CTR without creative fatigue.
7. **Node 7 — Quân Tranh (Frictionless YouTube Shorts Auto-Publish):** Publishes approved MP4s with pinned \`/api/track/[id]?cid=...\` Sub-ID attribution links and staggered timing.
8. **Node 8 — Cửu Biến (21-Day SaaS Trial Baking & Stop-Loss / Scale-Winner):** Holds SaaS recurring campaigns for a **21-day trial-baking window** before triggering automated **Stop-Loss** (pause losers) or **Scale-Winner** (clone winning hooks into the 80% Chính pool).

## Pure-Data Cloud-to-Cloud Execution, Push Webhooks & Zero-Bandwidth Publishing
- **Cloud-to-Cloud URL Pass-Through (0 Bytes on Sophia R2):** Node 4 stages audio via your \`FAL_KEY\` (\`v3.fal.media\`) or your BYOS R2 bucket (\`/dashboard/settings/storage\`) and passes signed HTTPS URLs directly between ElevenLabs, HeyGen, and \`fal-ai/ffmpeg-api/compose\`. Zero MP4 bytes are written to Sophia's cloud.
- **HMAC Push Render Webhooks:** Long renders notify Sophia via signed push callbacks (\`/api/webhooks/heygen\` and provider render callbacks \`/api/webhooks/render/fal\`, \`/api/webhooks/render/heygen\`) instead of burning Worker CPU on polling loops.
- **Zero-Bandwidth 2 KB Social Relay Publishing:** Node 7 dispatches a ~2 KB JSON URL-reference instruction to your BYOK Social Relay (\`Upload-Post\`, \`Late\`, \`Postiz\`, or \`Custom Webhook\` signed with \`X-Sophia-Signature\`) or your personal \`youtube_oauth\` app (10,000 free daily quota units).

## Stuck Render Watchdog
Any render job stalled in \`rendering\` for >15 minutes is automatically marked \`failed\` by the watchdog cron with a clear error code and full MCU refund.
`,
    contentVi: `# 05. Vận Hành Nhà Máy 8-Node Sun Tzu KOL Video Factory

## Dây Chuyền 8-Node Chuẩn Binh Pháp (\`/dashboard/niche-studio\`)
1. **Node 1 — Miếu Toán (Cổng Hoàn Vốn 90 Ngày):** Chặn kèo lỗ trước khi tốn phí dựng. Offer SaaS định kỳ được chấm theo **cửa sổ hoàn vốn 90 ngày** so với chi phí Hybrid (~$0.45) hoặc Standard (~$2.00).
2. **Node 2 — Tác Chiến (Điều Phối Hybrid / Standard):** Chia luồng **Hybrid 12s/48s (~$0.45)** để test diện rộng hoặc **Standard 60s (~$2.00)** cho video chủ lực.
3. **Node 3 — Mưu Công (Proof Cards 0% Ảo Giác):** Kết xuất bảng giá và thông số đối chiếu xác định (deterministic), triệt tiêu 100% lỗi AI bịa giá sản phẩm.
4. **Node 4 — Quân Hình (Kết Xuất Keyframe):** Inngest điều phối tách giọng ElevenLabs lip-sync, HeyGen Avatar, B-Roll Flux Schnell và ghép \`fal-ai/ffmpeg-api/compose\` chuẩn mili-giây.
5. **Node 5 — Thế (Tuân Thủ Pháp Lý & Cổng Duyệt SHA-256):** Quét từ cấm tài chính (\`PROHIBITED_FINANCIAL_CLAIM\`), kiểm tra thị trường mục tiêu, khóa mã băm \`payload_sha256\` và chờ CEO duyệt 1 chạm trên Web hoặc \`@Sophia_Bbot\`.
6. **Node 6 — Hư Thực (Hook Vault 80/20 Chính/Kỳ):** Phân bổ **80% Chính (nhân bản hook đã thắng)** và **20% Kỳ (thử nghiệm góc nhìn mới)** để tăng CTR bền vững.
7. **Node 7 — Quân Tranh (Tự Động Đăng YouTube Shorts):** Xuất bản video đã duyệt kèm link Sub-ID \`/api/track/[id]?cid=...\` và giãn cách khung giờ chống spam.
8. **Node 8 — Cửu Biến (21 Ngày Trial Baking & Stop-Loss / Scale-Winner):** Bảo toàn chiến dịch SaaS đủ **21 ngày chuyển đổi dùng thử** trước khi tự động **Cắt lỗ (Stop-Loss)** hoặc **Nhân bản kèo thắng (Scale-Winner)** vào kho 80% Chính.

## Thực Thi Pure-Data Cloud-to-Cloud, Push Webhook & Phân Phối Không Tốn Băng Thông
- **Truyền URL Cloud-to-Cloud (0 Byte Trên R2 Của Sophia):** Node 4 đưa âm thanh qua \`FAL_KEY\` (\`v3.fal.media\`) hoặc kho BYOS R2 riêng (\`/dashboard/settings/storage\`) và truyền trực tiếp URL HTTPS giữa ElevenLabs, HeyGen và \`fal-ai/ffmpeg-api/compose\`. Không ghi bất kỳ byte MP4 nào lên máy chủ Sophia.
- **Push Render Webhook Ký HMAC:** Tác vụ dựng video báo kết quả về qua \`/api/webhooks/heygen\` và push callback theo nhà cung cấp (\`/api/webhooks/render/fal\`, \`/api/webhooks/render/heygen\`) thay vì polling tốn tài nguyên.
- **Phân Phối Social Relay Chỉ 2 KB JSON:** Node 7 gửi lệnh JSON ~2 KB chứa link MP4 CDN tới Social Relay BYOK của bạn (\`Upload-Post\`, \`Late\`, \`Postiz\`, hoặc \`Custom Webhook\` ký \`X-Sophia-Signature\`) hoặc Google YouTube OAuth App riêng (10.000 quota miễn phí/ngày).

## Cơ Chế Tự Hồi Phục Tác Vụ Treo
Mọi tác vụ dựng video treo quá 15 phút được cron watchdog tự động chuyển sang \`failed\`, báo rõ mã lỗi và hoàn lại toàn bộ MCU.
`,
  },
  SOP_06_TROUBLESHOOTING,
];
