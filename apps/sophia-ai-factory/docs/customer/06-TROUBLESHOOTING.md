# 06. Self-Serve Creator & Operator Troubleshooting Guide (Waves 9–11)
# 06. Cẩm Nang Xử Lý Sự Cố Tự Phục Vụ Cho Creator & CEO (Waves 9–11)

> **Target Audience / Đối Tượng:** Non-Technical CEOs & Studio Operators / Chủ Doanh Nghiệp & Người Vận Hành  
> **Health Center Route / Đường Dẫn:** `https://aff.mekongmind.com/en/settings/system-health` · `/vi/settings/system-health`  
> **Last Verified / Cập Nhật Chuẩn:** `2026-12-23` (Waves 9–11 Global Standard)

---

## 1. Zero-Spend Pre-Render Safety Guarantee / Cam Kết An Toàn `$0.00`
Whenever Sophia halts on a pre-render gate (`MISSING_CREATOR_AFFILIATE_CODE`, `MIEU_TOAN_RED_NO_GO`, `BUDGET_CAP_EXCEEDED`, `KILL_SWITCH_ACTIVE_OR_UNKNOWN`, `TIER_1_PROBE_72H_CAP_REACHED`, `PERSONA_NICHE_MISMATCH`, `VIETNAM_PROMOTIONAL_BAN`, `SINGAPORE_MAS_PSN08_RETAIL_BAN`), the stop happens **BEFORE** any paid `fal.ai`, `WaveSpeedAI`, or `Replicate` API call — **$0.00 is deducted from your BYOK wallet**.

---

## 2. Top Self-Serve Incidents & Exact Recovery Steps / Xử Lý Sự Cố Trọng Yếu

| Incident Code / Mã Sự Cố | Plain-Language Cause / Nguyên Nhân | Exact Self-Serve Fix / Cách Tự Khắc Phục |
|---|---|---|
| **`MISSING_CREATOR_AFFILIATE_CODE`** (`$0.00`) | **Affiliate Code** in `/video-studio` is blank or left as `sophia_partner` | Extract your own partner code from your affiliate URL (e.g., `ig8a7pwo482m` or `alex99` — see `08-DISASTER-RECOVERY.md`), paste it into **Affiliate Code**, and click Generate again |
| **`MIEU_TOAN_RED_NO_GO`** (`$0.00`) | Break-Even Views `V_BE > 5,000` or Ngũ Sự score `< 55` | Enter explicit `estimatedCommissionUsd` (or `productPriceUsd` for `%` terms), switch to **Tier 0 (`$0.00` Browser Flow Probe)** or **Tier 1 (`~$0.28`)**, or pick a `PRIORITY (85–100)` offer in ZAi Deal Radar v2 |
| **`TIKTOK_ZERO_200_VIEW_RESTRICTION`** | TikTok throttled reach due to missing AI flag, char-0 `#ad`, raw URL in caption, dead `["ad","affiliate"]` tags, or burst posting | Enable **`post_info.is_aigc: true`** (YouTube `containsSyntheticMedia: true` / IG `share_to_feed: true`), keep **Hook-First FTC `#ad`**, remove raw URLs (Save-Bait + Bio/Pinned Comment), pass **Viral Readiness `>= 80/100`** (`<= 0.3s` silent tail), and keep **`>= 4h` channel cooldown** (`+32m/+64m` stagger) |
| **`CLIPPER_STT_OR_SSRF_REJECTED`** | Tab 3 16:9→9:16 Auto-Clipper failed `fal-ai/wizper` / `fal-ai/any-llm` (low `FAL_KEY` balance) OR blocked a private/non-HTTPS MP4 URL | Top up `FAL_KEY` at `fal.ai/dashboard/billing`; confirm source MP4 is a **public HTTPS URL** (no `localhost`, RFC1918, or metadata IPs); re-run **3-Regime Hysteresis (`8%` deadzone / `35%` hard-cut)** |
| **`WEBVIEW_ATTRIBUTION_DROP`** | TikTok/IG/FB in-app WebView stripped cookies or user switched devices | Ensure every Bio & Pinned Comment link routes via **`/api/track/[id]`** (**`<4KB` CSP-clean Coupon-Lock Micro-Bridge**) AND pair with a **Vanity Coupon** code for double-tracking |
| **`DEAD_HOOK_AUTO_DEMOTED`** | `persona_hook_vault` auto-demoted a hook after **`>= 30 clicks, 0 conversions`** | Expected capital protection. Open Tab 3 **3-in-1 Multi-Hook Batch Matrix** to test **3 fresh `2.8s` hooks** on 1 shared B-Roll body (**`38%–55%` savings**) or pivot language via **Live Geo-Traffic Language Radar** |
| **`FAL_INSUFFICIENT_BALANCE` / `FAL_SUBMIT_HTTP_403`** | Pay-As-You-Go `fal.ai` wallet reached `$0` (Auto-Topup OFF) | Deposit `$10` at `https://fal.ai/dashboard/billing` and click **Resume / Approve** in `/video-studio` (on Kling queue congestion, Sophia auto-fails over to `OmniHuman v2`) |
| **`ALL_PROVIDERS_FAILED`** | Primary `fal-ai` and any configured backup clouds failed | Check `FAL_KEY` balance and add optional `WaveSpeedAI` / `Replicate` keys at `/dashboard/settings?tab=apiKeys` |
| **`VIETNAM_PROMOTIONAL_BAN` / `SINGAPORE_MAS_PSN08_RETAIL_BAN`** | `crypto_global` campaign targeted `VN` or `SG` (audience compliance rule, NOT a VN IP block) | Set `targetJurisdiction` to `US`, `EU`, or `JP`, or switch niche to `saas_global` |
| **`GEO_BLOCKED_VN`** | Dynamic Vietnam IP not yet allowlisted | Open your issued `/api/geo-bypass/redeem?token=...` link once on that browser to store `sophia_geo_pass` |
| **`PROVIDER_VIDEO_URL_EXPIRED`** | Default `v3.fal.media` CDN link expired after ~7 days | Auto-publish immediately, download within 7 days, or connect free 10 GB **Cloudflare R2 (BYOS)** at `/dashboard/settings?tab=storage` |
| **`publish_skipped_no_channel`** | No YouTube OAuth or Social Relay connected yet | Normal non-error state: download 30fps MP4 + 60fps WebCodecs Master and use **1-Click Copy Viral Pack** in `/dashboard/approvals` |

---

## 3. Tóm Tắt Cách Tự Xử Lý Nhanh Bằng Tiếng Việt
- **Lỗi tiền kiểm `$0.00` (`MISSING_CREATOR_AFFILIATE_CODE`, `MIEU_TOAN_RED_NO_GO`, `VIETNAM_PROMOTIONAL_BAN`):** Dừng trước khi gọi `fal.ai` nên tốn `$0.00`. Hãy dán đúng `affiliateCode` chính chủ, nhập rõ `estimatedCommissionUsd` (hoặc chuyển về **Tier 0 `$0.00`**), và chỉ dùng `US`/`EU`/`JP` cho ngách `crypto_global`.
- **TikTok bị bóp 0–200 view (`TIKTOK_ZERO_200_VIEW_RESTRICTION`):** Bật **`post_info.is_aigc: true`**, đặt **Hook-First FTC `#ad`** (không đặt ở ký tự 0), bỏ URL thô trong caption, đạt điểm Viral Readiness `>= 80/100` (đuôi im lặng `<= 0.3s`) và giữ giãn cách kênh `>= 4h`.
- **Lỗi Tab 3 Auto-Clipper (`CLIPPER_STT_OR_SSRF_REJECTED`):** Kiểm tra số dư `FAL_KEY` (`fal-ai/wizper` / `fal-ai/any-llm`) và đảm bảo link MP4 16:9 là **URL HTTPS công khai** (không dùng IP nội bộ/localhost).
- **Tụt đối soát trên WebView di động (`WEBVIEW_ATTRIBUTION_DROP`):** Luôn bọc link qua `/api/track/[id]` để bật **`<4KB` Coupon-Lock Micro-Bridge** và gắn thêm **Vanity Coupon** theo dõi kép.
- **Hook chết tự hạ bậc (`DEAD_HOOK_AUTO_DEMOTED`):** Khi hook chạm `>= 30 clicks, 0 conversions`, `persona_hook_vault` tự hạ bậc để bảo vệ vốn — hãy chuyển sang Tab 3 **Ma trận 3-in-1 Multi-Hook** thử 3 hook `2.8s` mới (tiết kiệm `38%–55%`).
