# Customer Exit & Data Portability Policy (Global Standard)
# Chính Sách Xuất Dữ Liệu & Chấm Dứt Dịch Vụ Dành Cho Khách Hàng

> **Document Type / Loại Tài Liệu:** Formal Customer Portability Charter / Điều Lệ Xuất Dữ Liệu & Cam Kết Pháp Lý  
> **Platform Domain / Nền Tảng Áp Dụng:** `https://aff.mekongmind.com`  
> **Effective Date / Ngày Cập Nhật:** `2026-12-23` (Waves 9–11 Global Standard)  
> **Language / Ngôn Ngữ:** Bilingual Vietnamese + English

---

## 1. Sovereign Data Ownership / Quyền Sở Hữu Dữ Liệu Tối Thượng
**English:** You are the sole owner of your scripts, KOL Personas, `persona_hook_vault` hook telemetry, ZAi Deal Radar v2 workspace CRM, S2S attribution ledgers, BYOK provider accounts (`FAL_KEY`, `WaveSpeedAI`, `Replicate`), and BYOS Cloudflare R2 media archives. Sophia stores **0 bytes of customer MP4 videos** on Sophia servers.

**Tiếng Việt:** Bạn là chủ sở hữu duy nhất của toàn bộ kịch bản, KOL Persona, dữ liệu `persona_hook_vault`, CRM ZAi Deal Radar v2, sổ cái S2S, tài khoản BYOK (`FAL_KEY`, `WaveSpeedAI`, `Replicate`) và kho MP4 Cloudflare R2 (BYOS). Sophia lưu **0 byte file MP4 của khách hàng** trên máy chủ Sophia.

---

## 2. Self-Serve Export & Cryptographic Key Purge / Xuất Dữ Liệu & Tiêu Hủy Khóa
1. Export 100% of your D1 operational data (JSON/CSV) via `/dashboard/settings?tab=openCore`.
2. Retain 100% of your raw MP4 archives in your own BYOS Cloudflare R2 / S3 bucket (`/dashboard/settings?tab=storage`).
3. Delete all AES-256-GCM encrypted BYOK keys in `/dashboard/settings?tab=apiKeys` and revoke them upstream.
4. For step-by-step commands and S3 sync templates, refer to [`10-CUSTOMER-EXIT.md`](./10-CUSTOMER-EXIT.md).
