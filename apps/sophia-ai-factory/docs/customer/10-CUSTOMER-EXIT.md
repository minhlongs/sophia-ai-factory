# 10. Zero-Lockin Pure-Data Portability & Self-Serve Customer Exit
# 10. Cẩm Nang Chủ Quyền Dữ Liệu Pure-Data & Tự Phục Vụ Rời Nền Tảng

> **Target Audience / Đối Tượng:** CEOs, Workspace Owners & Legal Counsel / CEO, Chủ Sở Hữu Workspace & Pháp Lý  
> **Settings Route / Đường Dẫn:** `https://aff.mekongmind.com/en/dashboard/settings?tab=openCore` · `/vi/dashboard/settings?tab=openCore`  
> **Last Verified / Cập Nhật Chuẩn:** `2026-12-23` (Waves 9–11 Global Standard)

---

## 1. Pure-Data Sovereignty Guarantee / Cam Kết Chủ Quyền Pure-Data
- **0 Bytes of Customer MP4 Held by Sophia:** Sophia stores only relational text/JSON (~3 KB/run in D1: scripts, KOL Personas, `persona_hook_vault` hook telemetry, ZAi Deal Radar v2 CRM/dismissed offers, SHA-256 approvals, and S2S affiliate ledgers).
- **100% Own Media & AI Funds:** Your raw MP4s live directly in your own **10 GB Free Cloudflare R2 (BYOS)** bucket (`/dashboard/settings?tab=storage`), Custom Webhook archive, and published social channels; your `$10` `FAL_KEY` wallet stays 100% in your own `fal.ai` account.

---

## 2. 4-Step Self-Serve Exit Procedure / Quy Trình Rời Nền Tảng 4 Bước
1. **1-Click Pure-Data Export:** Open `/dashboard/settings?tab=openCore` (**Open-Core & Data Portability**) and click **Export JSON / CSV Bundle** to download 100% of your campaigns, hooks, Sub-ID clicks, and S2S conversions.
2. **Sync Your BYOS R2 Bucket:** Pull a local copy anytime via S3 CLI (`aws s3 sync s3://<YOUR_BYOS_R2_BUCKET> ./media-archive --endpoint-url=https://<YOUR_CF_ACCOUNT_ID>.r2.cloudflarestorage.com`).
3. **Cryptographic BYOK Key Purge:** Delete your stored keys (`FAL_KEY`, `WaveSpeedAI`, `Replicate`, optional overrides) in `/dashboard/settings?tab=apiKeys` and revoke them in your upstream provider dashboards.
4. **Native Cloudflare Email Receipts:** Final confirmation and billing records are delivered natively via Cloudflare Email Service (`EMAIL` binding) with zero third-party email vendor lock-in.

---

## 3. Quy Trình Xuất Dữ Liệu & Rời Nền Tảng 4 Bước Bằng Tiếng Việt
1. **Xuất Toàn Bộ Dữ Liệu Pure-Data 1 Chạm:** Vào `/dashboard/settings?tab=openCore` (**Open-Core & Data Portability**) bấm **Xuất Gói Dữ Liệu (JSON/CSV)** để tải trọn bộ chiến dịch, dữ liệu hook `persona_hook_vault`, CRM ZAi Deal Radar v2, click Sub-ID và chuyển đổi S2S từ D1.
2. **Đồng Bộ Kho BYOS R2 Riêng:** Vì Sophia giữ **0 byte MP4 của bạn**, bạn có thể đồng bộ kho R2/S3 riêng bất cứ lúc nào bằng lệnh `aws s3 sync`.
3. **Tiêu Hủy Khóa BYOK:** Xóa toàn bộ khóa (`FAL_KEY`, `WaveSpeedAI`, `Replicate`, khóa override) tại `/dashboard/settings?tab=apiKeys` và thu hồi trên trang quản trị nhà cung cấp.
4. **Biên Lai Qua Cloudflare Email Native:** Xác nhận hoàn tất được gửi trực tiếp qua binding `EMAIL` gốc của Cloudflare, không phụ thuộc nhà cung cấp email bên thứ ba.
