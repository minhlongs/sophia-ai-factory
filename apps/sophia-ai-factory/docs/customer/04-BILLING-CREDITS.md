# 04. Subscription Tiers, MCU Credits & NOWPayments USDT Billing
# 04. Hướng Dẫn Gói Cước, Hạn Mức MCU & Thanh Toán NOWPayments USDT

> **Target Audience / Đối Tượng:** Non-Technical Founders & Billing Managers / Chủ Doanh Nghiệp & Quản Lý Thanh Toán  
> **Settings Route / Đường Dẫn:** `https://aff.mekongmind.com/en/settings/usage` · `/vi/settings/usage`  
> **Last Verified / Cập Nhật Chuẩn:** `2026-12-23` (Waves 9–11 Global Standard)

---

## 1. Objective / Mục Tiêu

**English:** Understand Sophia's transparent 2-layer pricing model (Platform Subscription + 0%-markup BYOK AI spend), select the right tier, and complete instant automated USDT checkout via **NOWPayments (USDT) ONLY**.

**Tiếng Việt:** Nắm rõ mô hình chi phí 2 tầng minh bạch của Sophia (Gói nền tảng + Chi phí AI BYOK 0% phụ thu), chọn gói phù hợp và hoàn tất thanh toán tự động qua **NOWPayments (USDT) DUY NHẤT**.

---

## 2. Official Payment Rails Policy / Chính Sách Cổng Thanh Toán Chính Thức
- **Sole Active Checkout & Payouts:** **NOWPayments (USDT) ONLY** (`TRC-20`, `ERC-20`, `Polygon`, `Arbitrum`) protected by HMAC-SHA512 IPN verification and Cloudflare D1 Atomic Lock anti-replay protection.
- **Regional Standby Rails:** All Vietnam domestic bank/QR rails are **hidden on dormant standby** (`FEATURE_PAYOS="false"`, backend routes fail-closed `503`) until explicit Founder unlock.
- **Permanently Banned Gateways:** Polar.sh and PayPal are strictly prohibited.
- **0% AI Markup:** Your `$10` Pay-As-You-Go `FAL_KEY` wallet stays 100% inside your own `fal.ai` account.

---

## 3. Subscription Tier & MCU Matrix / Ma Trận Gói Cước & Hạn Mức MCU

| Tier / Gói | Price / Giá | MCU Allocation | Included Capabilities (Waves 9–11) / Tính Năng Bao Gồm |
|---|---|---|---|
| **BASIC** | **$199 / mo** | Standard MCU | ZAi Global SaaS Deal Radar v2 (17 networks, Brand Logos, D1 Dismiss/Undo), core scripts, `<4KB` Coupon-Lock Micro-Bridge & S2S tracking |
| **PREMIUM (Growth)** | **$399 / mo** | Growth MCU | Full **4-Tab `/video-studio`** (1-Key `$10` `FAL_KEY` 8-Node Factory, Tab 2 60fps Split-Screen 60/40 WebCodecs NLE, Tab 3 16:9→9:16 Hysteresis Auto-Clipper & 3-in-1 Multi-Hook Matrix, 12 Global Languages & 5-Gate Viral Distribution) |
| **ENTERPRISE** | **$799 / mo** | Fleet MCU | Multi-channel KOL fleet, isolated ZAi Deal Radar v2 CRM, 12-Locale Geo-Prime `+32m/+64m` Stagger Scheduler & 5-tier RBAC |
| **MASTER** | **$4,999 one-time** | Unlimited / VIP | Sovereign white-label factory, **Local-First ZAi Workstation CLI (`127.0.0.1:4310`)**, isolated VIP handover profile (`tier='MASTER'`, `role='user'`, `org_role='owner'`), custom domains & Co-Founder parity |

---

## 4. Step-by-Step NOWPayments USDT Checkout / Quy Trình Thanh Toán USDT
1. Open `/settings/usage` (or `/pricing`) and select your desired tier (`BASIC`, `PREMIUM`, `ENTERPRISE`, or `MASTER`).
2. Click **Pay with USDT (NOWPayments)** and choose your preferred network (e.g., `USDT-TRC20` for lowest gas fees).
3. Send the exact USDT amount displayed on the NOWPayments invoice from your wallet (Binance, OKX, Trust Wallet, Ledger, etc.).
4. Once confirmed on-chain (typically 1–5 minutes), the HMAC-SHA512 IPN webhook activates your workspace tier and credits your MCU balance automatically.

---

## 5. Verification Proof & Self-Serve Recovery / Xác Minh & Xử Lý Trễ IPN
- **Verification:** `/settings/usage` displays your active uppercase tier badge (`BASIC | PREMIUM | ENTERPRISE | MASTER`), remaining MCU bar, and downloadable invoice receipts.
- **Delayed Activation Recovery:** Locate your `payment_id` in NOWPayments, confirm blockchain status is `finished`, and trigger **Resend IPN** from NOWPayments (idempotent `nowpayments_{id}_{status}` lock prevents double-crediting).

---

## 6. Hướng Dẫn Thanh Toán NOWPayments USDT Bằng Tiếng Việt
1. **Chính Sách Cổng Thanh Toán:** Sophia chỉ kích hoạt duy nhất **NOWPayments (USDT)** (`TRC-20`, `ERC-20`, `Polygon`, `Arbitrum`). Mọi cổng QR/ngân hàng nội địa VN ở trạng thái ẩn dự phòng (`FEATURE_PAYOS="false"`); Polar.sh và PayPal bị cấm vĩnh viễn.
2. **4 Bước Thanh Toán USDT:** Vào `/settings/usage` (hoặc `/pricing`) → chọn gói (`BASIC $199`, `PREMIUM $399`, `ENTERPRISE $799`, hoặc `MASTER $4,999`) → bấm **Thanh Toán USDT (NOWPayments)** và chọn mạng `USDT-TRC20` → chuyển đúng số USDT từ ví của bạn. Sau 1–5 phút xác nhận trên chuỗi, webhook HMAC-SHA512 tự động kích hoạt gói và cộng MCU.
3. **Xử Lý Khi Chậm Kích Hoạt:** Kiểm tra `payment_id` trên trang quản trị NOWPayments đạt trạng thái `finished`, sau đó bấm **Resend IPN** — khóa nguyên tử `nowpayments_{id}_{status}` đảm bảo không bao giờ cộng trùng.
