# 09. Team RBAC, VIP MASTER Handover Parity & VN Geo-Pass Guide
# 09. Hướng Dẫn Phân Quyền Nhóm, Bàn Giao VIP MASTER & VN Geo-Pass

> **Target Audience / Đối Tượng:** Founders, CEOs & Operations Managers / Nhà Sáng Lập, CEO & Quản Lý Vận Hành  
> **Team Settings Route / Đường Dẫn:** `https://aff.mekongmind.com/en/dashboard/settings` · `/vi/dashboard/settings`  
> **Last Verified / Cập Nhật Chuẩn:** `2026-12-23` (Waves 9–11 Global Standard)

---

## 1. 5-Tier RBAC Matrix / Ma Trận Phân Quyền 5 Cấp

| Role / Vai Trò | Scope / Phạm Vi Quyền |
|---|---|
| **`owner`** | Full custody: billing (NOWPayments USDT), BYOK keys, team RBAC, domain branding, and workspace export/exit |
| **`admin`** | Team management, BYOK key verification, Social Relay / YouTube OAuth, and VN Geo-Bypass pass issuance |
| **`creator`** | Full access to 4-Tab `/[locale]/video-studio`, ZAi Deal Radar v2, KOL Personas, and `/dashboard/approvals` |
| **`billing_manager`** | NOWPayments USDT invoices, MCU balance monitoring, and accounting receipts |
| **`viewer`** | Read-only access to dashboards, attribution analytics, and runbooks |

---

## 2. Isolated VIP MASTER Handover Standard
- **Standard VIP Profile:** `tier='MASTER'`, `role='user'` (zero platform admin exposure), `org_role='owner'` in an isolated workspace — provisioned idempotently via `scripts/provision-cofounder-seat.mjs --email <operator@domain.com> --mode isolated --tier MASTER --role user --mcu 500 --remote`.
- **Day-1 Turnkey Readiness:** Every VIP MASTER workspace requires only **1 single `$10` Pay-As-You-Go `FAL_KEY`** (Auto-Topup OFF, `$0/mo` AI subscription) to unlock all 4 Video Studio tabs, 12 Global Native Buyer Languages, 5-Gate Viral Distribution, and the **Local-First ZAi Workstation CLI (`127.0.0.1:4310`)**.

---

## 3. Dynamic Vietnam IP Access (`sophia_geo_pass`)
When Vietnam Edge Geo-Block is active, never chase rotating residential/4G IPs:
1. Open `/admin/geo-block` → **Issue Geo-Bypass Pass** (revocable 365-day HMAC-signed pass).
2. Open the issued `https://aff.mekongmind.com/api/geo-bypass/redeem?token=...` link once on your browser to store the `sophia_geo_pass` cookie automatically.

---

## 4. Hướng Dẫn Phân Quyền & Cấp Vé IP Việt Nam Bằng Tiếng Việt
1. **Phân Quyền 5 Cấp RBAC:** `owner` (toàn quyền & thanh toán NOWPayments USDT), `admin` (nhóm, khóa BYOK, cấp geo-pass), `creator` (vận hành 4-Tab `/video-studio` & ZAi Radar v2), `billing_manager` (hóa đơn USDT/MCU), `viewer` (chỉ xem).
2. **Chuẩn Bàn Giao VIP MASTER Độc Lập:** Mọi tài khoản VIP MASTER sử dụng cấu hình `tier='MASTER'`, `role='user'` (0 lộ trang admin), `org_role='owner'` trong workspace cô lập, đi kèm Local-First ZAi Workstation CLI (`127.0.0.1:4310`) và chỉ cần 1 khóa `$10` `FAL_KEY` (tắt Auto-Topup) để chạy ngay Ngày 1.
3. **Cấp Vé Truy Cập IP Động Việt Nam (`sophia_geo_pass`):** Vào `/admin/geo-block` → bấm **Cấp Geo-Bypass Pass** (365 ngày, có thể thu hồi) và mở đường dẫn `/api/geo-bypass/redeem?token=...` 1 lần trên trình duyệt để tự lưu cookie `sophia_geo_pass`.
