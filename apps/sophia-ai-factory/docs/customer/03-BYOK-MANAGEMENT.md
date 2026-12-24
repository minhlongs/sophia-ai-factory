# 03. 1-Key $10 FAL_KEY BYOK Management & Unit Economics Guide
# 03. Cẩm Nang Quản Lý 1 Khóa $10 FAL_KEY BYOK & Toán Chi Phí Gốc

> **Target Audience / Đối Tượng:** Non-Technical Founders & Studio Operators / Chủ Doanh Nghiệp & Người Vận Hành Studio  
> **Settings Route / Đường Dẫn:** `https://aff.mekongmind.com/en/dashboard/settings?tab=apiKeys` · `/vi/dashboard/settings?tab=apiKeys`  
> **Last Verified / Cập Nhật Chuẩn:** `2026-12-23` (Waves 9–11 Global Standard)

---

## 1. Objective / Mục Tiêu

**English:** Run your entire AI Affiliate Video factory at **0% Sophia markup** using **1 single `$10` Pay-As-You-Go `FAL_KEY` (`Auto-Topup OFF`, `$0/mo` AI subscription)**, with optional **`TRIAD-1` multi-cloud failover** (`WaveSpeedAI` / `Replicate`), **Auto-Tier Capital Ladder Margin Guard**, and free 10 GB **Cloudflare R2 (BYOS)** storage.

**Tiếng Việt:** Vận hành trọn bộ nhà máy Video Affiliate AI với **0% phí đội giá từ Sophia** chỉ bằng **1 khóa `FAL_KEY` nạp `$10` Pay-As-You-Go (`tắt Auto-Topup`, `$0` phí tháng AI)**, kèm dự phòng đa đám mây **`TRIAD-1`** (`WaveSpeedAI` / `Replicate`), **Thang Vốn Tự Động** và kho **Cloudflare R2 (BYOS)** miễn phí 10 GB.

---

## 2. Anti-Waste Rule: Why 1 Single `$10` `FAL_KEY` Replaces 4 Monthly Subscriptions
Do **NOT** pay recurring monthly fees to `HeyGen` ($29–$49/mo), `TopView.ai` ($18–$50/mo), standalone `ElevenLabs` ($5–$22/mo), or park idle credits in `OpenRouter`. One single `FAL_KEY` encrypted with **AES-256-GCM** in D1 executes all AI workloads:

| Provider / Key | Status / Trạng Thái | Exact Capabilities / Vai Trò Trong Nhà Máy |
|---|---|---|
| **fal.ai (`FAL_KEY`)** | **Required (1-Key All-in-One)** | RTK LLM scripting & hook scoring (`fal-ai/any-llm`), 12-language TTS (`MiniMax Speech-02 Turbo` `$0.06/1k chars` `language_boost` & `ElevenLabs-on-Fal`), Auto-STT for Tab 3 Clipper (`fal-ai/wizper`), Chinese KOLs (`Kling AI Avatar v2` `$0.0562/s` → failover `OmniHuman v2` `$0.105/s`), Cinema B-Roll (`Flux Dev`, `Seedance Pro`, `Hailuo-02`, `4s` Veo 3.1 Fast I2V), serverless `fal-ai/ffmpeg-api/compose` & 7-day `v3.fal.media` CDN |
| **WaveSpeedAI (`wavespeed`)** | *Optional Failover (#2)* | Automatic `TRIAD-1` failover for talking-head & cinema B-Roll during HTTP 429/503 |
| **Replicate (`replicate`)** | *Optional Failover (#3)* | Tertiary `TRIAD-1` failover aggregator |
| **OpenRouter / ElevenLabs / HeyGen** | *Optional Overrides* | Strictly optional if your studio already holds existing balances or legacy Tab 4 HeyGen plans |

---

## 3. Auto-Tier Capital Ladder Margin Guard & Unit Economics
Sophia enforces the **Auto-Tier Capital Ladder** (`Tier 0 -> Tier 1 -> Tier 2`) plus **`V_BE` Break-Even Views** (`<= 5,000`) so you never burn capital on unproven offers:

| Tier / Mode | Architecture / Kiến Trúc | Direct BYOK Cost ($10 Yield) |
|---|---|---|
| **Tier 0: Browser Flow Probe** | Tab 2 Sophia Flow 9:16 60fps WebCodecs GPU NLE (100% browser) | **$0.00 / video (Unlimited)** |
| **Tier 1: Fast Probe / 4-Beat** | `$0.00` Miếu Toán + Spoken-UGC + Voice + 4-Beat Real SaaS UI | **~$0.12–$0.19** (Probe) / **~$0.28** (4-Beat) |
| **Tier 1.5: 1-Key Chinese KOL Hybrid** | 5s `Kling AI Avatar v2` (`$0.28`) + 18s Real SaaS UI + 60fps Split-Screen 60/40 | **~$0.32–$0.45 / video (~25–30 videos / $10)** |
| **Tier 2: Motion Pro De-AI I2V** | `4s` Veo 3.1 Fast I2V + Real SaaS UI + `$0` Pure-TS WAV + WebCodecs 60fps | **~$0.45–$0.68 / video (Target ~$0.65)** |
| **Tab 3: 3-in-1 Multi-Hook Matrix** | 1 shared B-Roll body + 3 distinct `2.8s` opening hooks | **38%–55% cheaper** than 3 separate renders |

---

## 4. Optional Free 10 GB Cloudflare R2 Vault (BYOS) & Personal YouTube OAuth
- **Pure-Data Zero-COGS:** Sophia stores **0 bytes of MP4** on Sophia servers. Default MP4s stay live on `v3.fal.media` for ~7 days. To archive permanently at **$0/mo (10 GB free + $0 egress)**, connect your own Cloudflare R2 bucket at `/dashboard/settings?tab=storage`.
- **Personal YouTube OAuth (`youtube_oauth` BYOK):** Connect your own Google Cloud YouTube Data API v3 app with Redirect URI `https://aff.mekongmind.com/api/oauth/youtube/callback` for **10,000 free daily quota units (= 6 Shorts/day forever)**, or use **Zero-Bandwidth Social Relay** (`Upload-Post`, `Late`, `Postiz`, `Custom Webhook` signed with `X-Sophia-Signature`).

---

## 5. Zero-Downtime Key Rotation & Verification Proof
1. Mint a new API key in `fal.ai/dashboard/keys` (or WaveSpeedAI/Replicate) **before** revoking the old key.
2. Open `/dashboard/settings?tab=apiKeys` (or `/dashboard/handover` → **Credential Rotation**), paste the new key, and click **Save & Verify**.
3. Wait for `VERIFIED` status (HTTP 200 probe). Any tripped Circuit Breaker (`OPEN`) resets immediately to `CLOSED`, and you can safely delete the old key upstream.

---

## 6. Hướng Dẫn Quản Lý & Xoay Vòng Khóa Bằng Tiếng Việt
1. **Nguyên Tắc Chống Lãng Phí (1 Khóa `$10` `FAL_KEY`):** Không cần mua gói tháng HeyGen, TopView.ai, ElevenLabs hay nạp riêng OpenRouter. Một khóa `FAL_KEY` duy nhất (nạp `$10` một lần, tắt Auto-Topup) chạy trọn `fal-ai/any-llm`, `MiniMax Speech-02 Turbo` 12 ngôn ngữ, `fal-ai/wizper` STT, `Kling AI Avatar v2` (`$0.0562/giây`) → tự failover `OmniHuman v2` (`$0.105/giây`), `Veo 3.1 Fast` và `fal-ai/ffmpeg-api/compose`.
2. **Dự Phòng Đa Đám Mây `TRIAD-1` & Thang Vốn Tự Động:** Có thể thêm khóa dự phòng `WaveSpeedAI` và `Replicate` tại `/dashboard/settings?tab=apiKeys`. Hệ thống áp dụng **Auto-Tier Capital Ladder** (`Tier 0: $0.00` → `Tier 1: ~$0.28` → `Tier 2: ~$0.65`) và **Ma trận 3-in-1 Multi-Hook** tiết kiệm `38%–55%`.
3. **Kho BYOS R2 Miễn Phí 10 GB & Xoay Vòng Không Gián Đoạn:** Sophia giữ **0 byte MP4**. Gắn Cloudflare R2 miễn phí 10 GB tại `/dashboard/settings?tab=storage` để lưu vĩnh viễn. Khi xoay vòng khóa, luôn tạo khóa mới trước khi xóa khóa cũ, dán vào `/dashboard/settings?tab=apiKeys` và bấm **Lưu & Kiểm Tra** để đạt trạng thái `ĐÃ XÁC THỰC` và tự hồi Circuit Breaker về `CLOSED`.
