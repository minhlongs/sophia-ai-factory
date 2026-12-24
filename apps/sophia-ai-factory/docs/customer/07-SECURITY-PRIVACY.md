# 07. Security, Privacy, Synthetic Media & Multi-Jurisdiction Compliance Guide
# 07. Hướng Dẫn Bảo Mật, Quyền Riêng Tư, Nhãn AI & Tuân Thủ Pháp Lý Toàn Cầu

> **Target Audience / Đối Tượng:** CEOs, Legal Officers & Studio Administrators / CEO, Cố Vấn Pháp Lý & Quản Trị Studio  
> **Security Settings Route / Đường Dẫn:** `https://aff.mekongmind.com/en/dashboard/settings` · `/vi/dashboard/settings`  
> **Last Verified / Cập Nhật Chuẩn:** `2026-12-23` (Waves 9–11 Global Standard)

---

## 1. Zero-Trust Sovereign Security Foundations / Nền Tảng Bảo Mật Zero-Trust
- **AES-256-GCM Envelope Encryption:** Your `FAL_KEY`, optional `WaveSpeedAI` / `Replicate` failover keys, optional overrides (`OpenRouter`, `ElevenLabs`, `HeyGen`), and S2S HMAC secrets are encrypted before storage in Cloudflare D1 (`user_api_keys`) and scrubbed from all logs and Sentry events.
- **Strict Tenant Isolation:** Every D1 query enforces `org_id` / `user_id` scoping — including ZAi Deal Radar v2 D1 Dismiss/Undo rows and `persona_hook_vault` analytics.
- **5-Tier RBAC:** `owner` (billing & custody), `admin` (team, keys, geo-passes), `creator` (4-Tab `/video-studio` & personas), `billing_manager` (NOWPayments USDT/invoices), `viewer` (read-only).
- **SSRF & CSP Hardening:** Tab 3 16:9→9:16 Auto-Clipper enforces strict public-HTTPS-only MP4 validation (rejecting loopback, RFC1918, `::ffff:` IPv6-mapped IPv4, and metadata IPs). ZAi Deal Radar v2 Brand Logos and the `<4KB` Edge Coupon-Lock Micro-Bridge (`/api/track/[id]`) are 100% CSP-clean.

---

## 2. Multi-Jurisdiction Ad & Synthetic Media Compliance Matrix (Fail-Closed)

| Niche / Platform | Jurisdiction / Scope | Status | Mandatory Enforcement / Quy Tắc Bắt Buộc |
|---|---|---|---|
| **`saas_global`** | `US`, `EU`, `JP`, `VN`, `GLOBAL` | **ALLOWED** | **Hook-First FTC `#ad`** disclosure (zero char-0 `#ad` CTR killer) |
| **`crypto_global`** | `US` | **ALLOWED** | FTC Endorsement + CFTC Rule 4.41 risk disclaimer |
| **`crypto_global`** | `EU` | **ALLOWED** | MiCA Art. 7 & Art. 53 crypto-asset marketing notice |
| **`crypto_global`** | `JP` | **ALLOWED** | Japan FSA virtual asset risk disclosure |
| **`crypto_global`** | `VN`, `SG`, `GLOBAL` | **HARD BLOCK** | `VIETNAM_PROMOTIONAL_BAN` (Decree 52/2024/ND-CP) · `SINGAPORE_MAS_PSN08_RETAIL_BAN` (MAS PSN08) · `JURISDICTION_UNASSESSED_OR_BLOCKED` |
| **AI Video Platforms** | TikTok · YouTube · IG Reels | **ENFORCED** | **TikTok:** `post_info.is_aigc: true` · **YouTube:** `containsSyntheticMedia: true` · **IG Reels:** `share_to_feed: true` + Zero-Raw-URL Save-Bait |

---

## 3. Zero Model Training & Pure-Data Privacy Pledge
Sophia never trains public AI models on your scripts, KOL Personas, or campaign telemetry, and stores **0 bytes of your raw MP4 videos** on Sophia servers (Pure-Data Control Plane).

---

## 4. Tóm Tắt Bảo Mật & Tuân Thủ Pháp Lý Bằng Tiếng Việt
- **Mã Hóa AES-256-GCM & Cách Ly Tenant:** Toàn bộ `FAL_KEY`, khóa dự phòng `WaveSpeedAI`/`Replicate` và khóa S2S HMAC được mã hóa AES-256-GCM trong D1, cách ly tuyệt đối theo `org_id`/`user_id` và lọc khỏi mọi log/Sentry.
- **Khiên SSRF & Chuẩn CSP:** Tab 3 Auto-Clipper chỉ chấp nhận MP4 HTTPS công khai (chặn loopback, RFC1918, `::ffff:`, metadata IP). Brand Logos ZAi Radar v2 và `<4KB` Coupon-Lock Micro-Bridge tuân thủ tuyệt đối CSP.
- **Tuân Thủ Pháp Lý & Nhãn AI:** `saas_global` dùng **Hook-First FTC `#ad`**; `crypto_global` chỉ mở `US`/`EU`/`JP` (chặn cứng `VN`, `SG`, `GLOBAL`); phân phối video AI bắt buộc gắn **TikTok `post_info.is_aigc: true`**, **YouTube `containsSyntheticMedia: true`**, **IG Reels `share_to_feed: true`**. Sophia giữ **0 byte MP4** và không bao giờ dùng dữ liệu của bạn để huấn luyện AI công cộng.
