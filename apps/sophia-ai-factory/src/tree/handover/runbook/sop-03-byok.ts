/**
 * SOP 03: 1-Key $10 FAL_KEY Mastery, Multi-Cloud Failover, Auto-Tier Capital Ladder & Unit Economics.
 * Layer: tree (Domain operations; imports only from @/seed)
 *
 * @module tree/handover/runbook/sop-03-byok
 */

import type { RunbookContent } from '@/seed/handover/handover-types';

export const SOP_03_BYOK: RunbookContent = {
  id: 'sop-03',
  slug: 'byok',
  number: '03',
  titleEn: '03. 1-Key $10 FAL_KEY Mastery, Multi-Cloud Failover & Unit Economics',
  titleVi: '03. Làm Chủ 1 Khóa $10 FAL_KEY, Failover Đa Đám Mây & Toán Chi Phí Gốc',
  summaryEn:
    'Self-serve 1-Key $10 FAL_KEY buying guide (Auto-Topup OFF, $0/mo) unlocking fal-ai/any-llm, Kling AI Avatar v2 ($0.0562/s), OmniHuman v2 ($0.105/s), 12-language MiniMax Speech-02 Turbo ($0.06/1k chars), fal-ai/wizper STT, fal-ai/ffmpeg-api, optional WaveSpeedAI/Replicate failover, Auto-Tier Capital Ladder ($0.00 -> $0.28 -> $0.65), 3-in-1 Multi-Hook -38%..-55% savings, BYOS R2, and Social Relay.',
  summaryVi:
    'Cẩm nang mua 1 khóa $10 FAL_KEY (tắt Auto-Topup, $0 phí tháng) mở trọn fal-ai/any-llm, Kling AI Avatar v2 ($0.0562/s), OmniHuman v2 ($0.105/s), MiniMax Speech-02 Turbo 12 ngôn ngữ ($0.06/1k ký tự), fal-ai/wizper STT, fal-ai/ffmpeg-api, dự phòng WaveSpeedAI/Replicate, Thang Vốn Tự Động ($0.00 -> $0.28 -> $0.65), Ma trận 3-in-1 tiết kiệm 38%–55%, BYOS R2 và Social Relay.',
  category: 'Security & AI Providers',
  readTimeMinutes: 16,
  tags: [
    'byok',
    'fal-ai',
    'wavespeed',
    'replicate',
    'openrouter',
    'anthropic',
    'elevenlabs',
    'heygen',
    'veo-3.1',
    'capital-ladder',
    'encryption',
  ],
  author: 'Sophia Security Team',
  lastVerified: '2026-12-23',
  contentEn: `# 03. 1-Key $10 FAL_KEY Mastery, Multi-Cloud Failover & Unit Economics

## 1. Objective
Configure a zero-markup, AES-256-GCM encrypted BYOK stack starting from **1 single \`$10\` \`FAL_KEY\`** (\`$0/mo\` AI subscription, **Auto-Topup OFF**), with optional **\`TRIAD-1\` multi-cloud failover** (\`WaveSpeedAI\` / \`Replicate\`), **BYOS R2** permanent archiving, and **Auto-Tier Capital Ladder** margin protection.

## 2. Pre-Flight Checklist
- Active \`fal.ai\` account funded with **\`$10\` one-time Pay-As-You-Go credit** (\`fal.ai/dashboard/billing\`) and **Auto-Topup OFF**.
- API key (\`key_id:key_secret\`) created at \`fal.ai/dashboard/keys\` with \`API\` scope.
- Under the **Pure-Data Zero-COGS Doctrine**, Sophia stores only relational text/JSON (~3 KB/run in D1) and retains **0 bytes of MP4** on Sophia servers — **0% markup** on all AI & cloud spend.

## 3. Tier 1: 1-Key \`$10 FAL_KEY\` Unified Stack + Optional Overrides
Do **NOT** buy monthly subscriptions to \`HeyGen\` ($29–$49/mo), \`TopView.ai\` ($18–$50/mo — physical product focus & locked API credits), standalone \`ElevenLabs\` ($5–$22/mo), or park a separate \`$10\` deposit in \`OpenRouter\`. One single \`FAL_KEY\` unlocks every AI stage:

| Provider / Key | Status | Exact Role Across Waves 9–11 | Required Config |
|---|---|---|---|
| **fal.ai (\`FAL_KEY\`)** | **Required (1-Key All-in-One)** | RTK LLM scripting & hook scoring (\`fal-ai/any-llm\` / \`openrouter/router\`), 12-language TTS (\`MiniMax Speech-02 Turbo\` \`$0.06/1k chars\` \`language_boost\` & \`ElevenLabs-on-Fal\` 0ms Karaoke), Auto-STT for Tab 3 Clipper (\`fal-ai/wizper\`), Gender-Locked Chinese KOLs (\`Kuaishou Kling AI Avatar v2\` **\`$0.0562/s\`** → auto-failover \`ByteDance OmniHuman v2\` **\`$0.105/s\`**), Cinema B-Roll (\`5400K\` \`Flux Dev\`, \`Seedance Pro\`, \`Hailuo-02\`, \`4s\` Google Veo 3.1 Fast 1080p I2V), \`$0.00\` Pure-TS \`-20 dB\` WAV, serverless \`30fps\` \`fal-ai/ffmpeg-api/compose\` & 7-day \`v3.fal.media\` CDN | \`$10\` one-time credit (Auto-Topup OFF) + \`key_id:key_secret\` |
| **WaveSpeedAI (\`wavespeed\`)** | *Optional Failover (#2)* | \`TRIAD-1\` SSRF-hardened failover for \`talking_head\` & \`cinema_broll\` on HTTP 429/503 | API Key at \`/dashboard/settings?tab=apiKeys\` |
| **Replicate (\`replicate\`)** | *Optional Failover (#3)* | \`TRIAD-1\` tertiary ranked aggregator failover | API Token at \`/dashboard/settings?tab=apiKeys\` |
| **OpenRouter** / **Anthropic** | *Optional Override* | Direct Spoken-UGC LLM scripting if studio already holds balance | \`sk-or-v1-...\` or \`sk-ant-...\` |
| **ElevenLabs** | *Optional Override* | Direct custom voice clone + millisecond \`wordTimings\` | API Key + \`voice_id\` |
| **HeyGen** | *Optional Override (Tab 4)* | Legacy Avatar IV / Hyperframes (\`POST /v3/video-agents\`) for studios with existing plans | API Key + \`avatar_id\` |

- **\`TRIAD-1\` Failover Chain (\`unified-video-router.ts\`):** **1) \`fal-ai\`** → **2) \`WaveSpeedAI\`** → **3) \`Replicate\`**. If every configured cloud fails, the router returns \`ALL_PROVIDERS_FAILED\` (or \`BYOK_KEY_MISSING\` if zero keys are saved).

## 4. \`FAL-RTK\` Outbound Cost Compiler (\`fal-rtk-duration-guard.ts\`)
Before dispatching any paid video job, Sophia runs the deterministic **\`FAL-RTK\` Cost Compiler** to eliminate fractional-second billing cliffs and accidental native-audio surcharges:

| Model / Engine | Input Condition | Deterministic \`FAL-RTK\` Action | Verified Cost Impact |
|---|---|---|---|
| **Google Veo 3.1 Fast** | Fractional \`4.01..4.8s\` | Clamps duration to **\`4s\`** | **\`-33%\` cost** (avoids \`6s\` tier cliff) |
| **Google Veo 3.1 Fast** | Fractional \`6.01..6.5s\` | Clamps duration to **\`6s\`** | **\`-25%\` cost** (avoids \`8s\` tier cliff) |
| **Google Veo 3.1 Fast** | External voiceover (no inline dialogue) | Forces **\`generate_audio: false\`** | Blocks **\`+50%\` Veo native audio tax** |
| **Kling v2.\*** | \`<= 7s\` (or \`<= 7.5s\` retention cut) | Clamps duration to **\`5s\`** | **\`-50%\` cost** (avoids \`10s\` tier cliff) |
| **Seedance Pro** | Fractional \`5.01..5.8s\` | Clamps duration to **\`5s\`** | Eliminates 6s over-billing cliff |
| **Vidu** | External voiceover active | Forces **\`bgm: false\`** | Blocks duplicate AI background music tax |
| **SHA-256 Dedup Cache** | Identical prompt + image + model hash | Reuses cached render output | **\`$0.00\`** on duplicate retries |

## 5. Auto-Tier Capital Ladder Margin Guard & Unit-Cost Comparison
Sophia protects your \`$10\` wallet with the **Auto-Tier Capital Ladder Margin Guard** (\`Tier 0 -> Tier 1 -> Tier 2\`) plus **Tab 3 3-in-1 Multi-Hook Batch Matrix** (1 shared B-Roll body + 3 distinct \`2.8s\` hooks saving **\`38%–55%\`** BYOK cost):

| Capital Ladder Tier / Mode | Architecture | Direct BYOK Cost ($10 Wallet Yield) | Best Use Case |
|---|---|---|---|
| **ZAi Deal Radar v2 Probe** | 6 Direct-Brand SaaS infrastructures, 4-state \`FirstPromoter\`, Bear/Base/Bull EV, 7-day D1 cache | **$0.00 – $0.002 / probe** | Zero-waste deal qualification before rendering |
| **Tier 0: Browser Flow Probe** | Tab 2 Sophia Flow 9:16 60fps WebCodecs GPU NLE (100% browser-rendered) | **$0.00 / video (Unlimited)** | Zero-COGS screen demo & hook angle validation |
| **Tier 1: Fast Probe / 4-Beat** | \`$0.00\` Miếu Toán pre-gate + 68–82 word Spoken-UGC + Voice + 4-Beat Real SaaS UI | **~$0.12–$0.19** (Probe) / **~$0.28** (4-Beat) (~35–75 videos / $10) | Rapid Day-2 \`60/40\` Hook Bandit testing |
| **Tier 1.5: 1-Key Chinese KOL Hybrid** | 5s \`Kling AI Avatar v2\` ($0.28; failover \`OmniHuman v2\`) + 18s Real SaaS UI + 60fps Split-Screen 60/40 | **~$0.32–$0.45 / video (~25–30 videos / $10)** | High-converting commercial KOL Shorts with 1 \`FAL_KEY\` |
| **Tier 2: Motion Pro De-AI I2V (Default in /video-studio)** | \`4s\` Veo 3.1 Fast 1080p I2V + Real SaaS UI Pan-Zoom + \`$0\` Pure-TS WAV + WebCodecs 60fps | **~$0.45–$0.68 / video (Target ~$0.65)** (-60% vs legacy studio) | Scaling proven winning hooks (\`V_BE <= 1,500\`) |
| **Tab 3: 3-in-1 Multi-Hook Matrix** | 1 shared B-Roll body + 3 distinct \`2.8s\` opening hooks (Hysteresis 9:16 Clipper) | **38%–55% cheaper** than 3 separate renders | Rapid A/B/C hook testing on winning SaaS offers |
| **Tab 4: Legacy HeyGen Override** | Full 60s HeyGen Talking Avatar + ElevenLabs + fal compose | **~$2.00 / video** | Optional legacy channel trailers only |

## 6. Tier 2 Storage: Free 10 GB Cloudflare R2 Vault (BYOS — \`/dashboard/settings?tab=storage\`)
By default, MP4s stream from \`v3.fal.media\` for ~7 days. For permanent archiving at **$0/month (10 GB free forever + $0 egress)**:
1. Cloudflare Dashboard -> **R2 Object Storage** -> Create bucket (e.g., \`my-kol-videos\`).
2. Bucket **Settings** -> Enable **Public Development URL** (\`https://pub-xxx.r2.dev\`) or bind a custom domain as \`Public Base URL\`.
3. **Manage R2 API Tokens** -> Create token with **Object Read & Write** scoped to that bucket -> Copy \`Access Key ID\`, \`Secret Access Key\`, and S3 Endpoint (\`https://<ACCOUNT_ID>.r2.cloudflarestorage.com\`).
4. Paste into \`/dashboard/settings/storage\`, enable **BYOS Object Storage**, and click **Save**.

## 7. Tier 3 Distribution: Zero-Bandwidth Social Relay & Personal YouTube OAuth
- **Option A — Zero-Bandwidth Social Relay BYOK** (\`Upload-Post\`, \`Late\`, \`Postiz\`, or \`Custom Webhook\` for n8n/Make/Google Drive): Sophia sends a **2 KB JSON payload** signed with \`X-Sophia-Signature\` (HMAC-SHA256); your relay fetches the MP4 directly from \`v3.fal.media\` or R2:
\`\`\`json
{
  "event": "video.publish.requested",
  "videoUrl": "https://v3.fal.media/files/.../final.mp4",
  "platform": "youtube",
  "title": "SaaS Workflow Breakdown",
  "caption": "Full toolkit -> https://aff.mekongmind.com/api/track/Ab12Cd34?cid=cmp_01"
}
\`\`\`
- **Option B — Personal Google Cloud YouTube OAuth (\`youtube_oauth\` BYOK, 10,000 Free Quota/Day):**
  1. Google Cloud Console -> Enable **YouTube Data API v3** -> Create **OAuth 2.0 Client ID (Web application)**.
  2. Add Authorized Redirect URI: \`https://aff.mekongmind.com/api/oauth/youtube/callback\`.
  3. Paste \`Client ID\` & \`Client Secret\` into Sophia Settings for **10,000 free daily quota units (= 6 Shorts/day free forever)**.

## 8. Zero-Downtime Key Rotation & Verification Proof
1. Open \`/dashboard/settings?tab=apiKeys\`, paste the new key, and click **Save & Verify**.
2. Sophia probes the upstream endpoint; on HTTP 200, old ciphertext is atomically overwritten and any \`OPEN\` Circuit Breaker resets to \`CLOSED\`.
`,
  contentVi: `# 03. Làm Chủ 1 Khóa $10 FAL_KEY, Failover Đa Đám Mây & Toán Chi Phí Gốc

## 1. Mục Tiêu
Thiết lập hạ tầng BYOK giá gốc 0% phí trung gian, mã hóa AES-256-GCM bắt đầu từ **1 khóa \`$10\` \`FAL_KEY\` duy nhất** (\`$0\` phí thuê bao AI/tháng, **tắt Auto-Topup**), kết hợp **dự phòng đa đám mây \`TRIAD-1\`** (\`WaveSpeedAI\` / \`Replicate\`), kho **BYOS R2** miễn phí và **Thang Vốn Tự Động (Auto-Tier Capital Ladder)**.

## 2. Checklist Tiền Kiểm (Pre-Flight)
- Tài khoản \`fal.ai\` đã nạp **đúng \`$10\` một lần Pay-As-You-Go** (\`fal.ai/dashboard/billing\`) và **tắt Auto-Topup**.
- Khóa API (\`key_id:key_secret\`) tạo tại \`fal.ai/dashboard/keys\` với quyền \`API\`.
- Theo **Nguyên Tắc Pure-Data Zero-COGS**, Sophia chỉ lưu văn bản/JSON (~3 KB/chiến dịch trong D1) và giữ **0 byte MP4** trên máy chủ Sophia — **0% phí đội giá**.

## 3. Tầng 1: 1 Khóa \`$10 FAL_KEY\` Toàn Diện + Các Khóa Dự Phòng / Override Tùy Chọn
Người mới **TUYỆT ĐỐI KHÔNG CẦN** mua gói tháng đắt đỏ của \`HeyGen\` ($29–$49/tháng), \`TopView.ai\` ($18–$50/tháng — thiên về hàng vật lý & khóa credit API), \`ElevenLabs\` riêng ($5–$22/tháng), hay chôn $10 lẻ ở \`OpenRouter\`. Một khóa \`FAL_KEY\` mở trọn mọi công đoạn AI:

| Nhà Cung Cấp / Khóa | Trạng Thái | Vai Trò Thực Tế (Waves 9–11) | Cấu Hình |
|---|---|---|---|
| **fal.ai (\`FAL_KEY\`)** | **Bắt buộc (1-Key All-in-One)** | Viết kịch bản & chấm điểm hook RTK LLM (\`fal-ai/any-llm\` / \`openrouter/router\`), Giọng đọc 12 ngôn ngữ (\`MiniMax Speech-02 Turbo\` \`$0.06/1k ký tự\` \`language_boost\` & \`ElevenLabs-trên-Fal\` Karaoke 0ms), Auto-STT cho Tab 3 Clipper (\`fal-ai/wizper\`), KOL Trung Quốc khóa giới tính (\`Kuaishou Kling AI Avatar v2\` **\`$0.0562/giây\`** → tự failover \`ByteDance OmniHuman v2\` **\`$0.105/giây\`**), B-Roll (\`Flux Dev 5400K\`, \`Seedance Pro\`, \`Hailuo-02\`, \`4s\` Google Veo 3.1 Fast 1080p I2V), WAV Pure-TS \`-20 dB\` (\`$0.00\`), ghép \`30fps\` \`fal-ai/ffmpeg-api/compose\` & staging \`v3.fal.media\` 7 ngày | Nạp \`$10\` một lần (tắt Auto-Topup) + \`key_id:key_secret\` |
| **WaveSpeedAI (\`wavespeed\`)** | *Dự phòng tùy chọn (#2)* | Failover \`TRIAD-1\` khóa SSRF cho \`talking_head\` & \`cinema_broll\` khi gặp HTTP 429/503 | API Key tại \`/dashboard/settings?tab=apiKeys\` |
| **Replicate (\`replicate\`)** | *Dự phòng tùy chọn (#3)* | Tầng dự phòng thứ 3 trong chuỗi \`TRIAD-1\` | API Token tại \`/dashboard/settings?tab=apiKeys\` |
| **OpenRouter** / **Anthropic** | *Tùy chọn Override* | Dùng trực tiếp nếu studio đã có sẵn số dư LLM | \`sk-or-v1-...\` hoặc \`sk-ant-...\` |
| **ElevenLabs** | *Tùy chọn Override* | Dùng trực tiếp cho voice clone riêng + \`wordTimings\` | API Key + \`voice_id\` |
| **HeyGen** | *Tùy chọn Override (Tab 4)* | Avatar IV / Hyperframes (\`POST /v3/video-agents\`) cho studio đã có gói cũ | API Key + \`avatar_id\` |

- **Chuỗi Tự Động Failover \`TRIAD-1\` (\`unified-video-router.ts\`):** **1) \`fal-ai\`** → **2) \`WaveSpeedAI\`** → **3) \`Replicate\`**. Khi mọi đám mây đã cấu hình đều lỗi, bộ định tuyến trả mã \`ALL_PROVIDERS_FAILED\` (hoặc \`BYOK_KEY_MISSING\` nếu chưa lưu khóa nào).

## 4. Trình Biên Dịch Chi Phí \`FAL-RTK\` (\`fal-rtk-duration-guard.ts\`)
Trước khi gửi lệnh dựng video trả phí, Sophia chạy **\`FAL-RTK\` Cost Compiler** xác định để chặn bậc thang tính tiền lẻ giây và thuế âm thanh gốc:

| Mô Hình / Engine | Điều Kiện Đầu Vào | Hành Động Xác Định Của \`FAL-RTK\` | Hiệu Quả Tiết Kiệm |
|---|---|---|---|
| **Google Veo 3.1 Fast** | Số lẻ \`4.01..4.8s\` | Ép về bậc **\`4s\`** | **Giảm \`33%\`** (tránh nhảy bậc \`6s\`) |
| **Google Veo 3.1 Fast** | Số lẻ \`6.01..6.5s\` | Ép về bậc **\`6s\`** | **Giảm \`25%\`** (tránh nhảy bậc \`8s\`) |
| **Google Veo 3.1 Fast** | Đã có giọng đọc ngoài | Khóa **\`generate_audio: false\`** | Chặn **thuế âm thanh \`+50%\`** của Veo |
| **Kling v2.\*** | \`<= 7s\` (hoặc \`<= 7.5s\` retention cut) | Ép về bậc **\`5s\`** | **Giảm \`50%\`** (tránh nhảy bậc \`10s\`) |
| **Seedance Pro** | Số lẻ \`5.01..5.8s\` | Ép về bậc **\`5s\`** | Tránh tính tiền nhảy bậc 6s |
| **Vidu** | Đã có giọng đọc ngoài | Khóa **\`bgm: false\`** | Chặn phí nhạc nền trùng lặp |
| **SHA-256 Dedup Cache** | Trùng mã băm prompt + ảnh + model | Tái sử dụng kết quả đã render | **\`$0.00\`** khi thử lại trùng lặp |

## 5. Thang Vốn Tự Động (Auto-Tier Capital Ladder) & Bảng Chi Phí Gốc
Sophia bảo vệ ví \`$10\` bằng **Auto-Tier Capital Ladder Margin Guard** (\`Tier 0 -> Tier 1 -> Tier 2\`) kết hợp **Ma Trận 3-in-1 Multi-Hook (Tab 3)** (1 thân B-Roll dùng chung + 3 hook \`2.8s\` tiết kiệm **\`38%–55%\`** chi phí BYOK):

| Bậc Thang Vốn / Chế Độ | Kiến Trúc Kết Xuất | Chi Phí BYOK Gốc (Hiệu Suất Ví $10) | Khi Nào Dùng |
|---|---|---|---|
| **Săn Kèo ZAi Deal Radar v2** | 6 hạ tầng Direct-Brand SaaS, \`FirstPromoter\` 4 trạng thái, Bear/Base/Bull EV, cache D1 7 ngày | **$0.00 – $0.002 / lần** | Sàng lọc kèo sạch trước khi tiêu 1 xu |
| **Tier 0: Browser Flow Probe** | Tab 2 Sophia Flow 9:16 60fps WebCodecs GPU NLE (dựng 100% trên trình duyệt) | **$0.00 / video (Không giới hạn)** | Test góc hook & demo màn hình không tốn xu |
| **Tier 1: Fast Probe / 4-Beat** | Miếu Toán \`$0.00\` + Spoken-UGC 68–82 từ + Giọng đọc + 4-Beat UI SaaS thật | **~$0.12–$0.19** (Probe) / **~$0.28** (4-Beat) (~35–75 video / $10) | Chạy test nhanh cho Hook Bandit \`60/40\` |
| **Tier 1.5: 1-Key KOL Trung Quốc Hybrid** | 5s \`Kling AI Avatar v2\` ($0.28; failover \`OmniHuman v2\`) + 18s UI SaaS thật + Split-Screen 60/40 60fps | **~$0.32–$0.45 / video (~25–30 video / $10)** | Video KOL thương mại chuyển đổi cao với 1 \`FAL_KEY\` |
| **Tier 2: Motion Pro De-AI I2V (Mặc định tại /video-studio)** | Veo 3.1 Fast 1080p I2V \`4s\` + Real SaaS UI Pan-Zoom + WAV Pure-TS \`$0\` + WebCodecs 60fps | **~$0.45–$0.68 / video (Mục tiêu ~$0.65)** (giảm 60% vs studio cũ) | Mở rộng các góc hook đã chứng minh (\`V_BE <= 1,500\`) |
| **Tab 3: Ma Trận 3-in-1 Multi-Hook** | 1 thân B-Roll dùng chung + 3 hook mở đầu \`2.8s\` (Clipper Hysteresis 9:16) | **Rẻ hơn 38%–55%** so với dựng 3 video riêng | Chạy A/B/C hook tốc độ cao trên kèo thắng |
| **Tab 4: Legacy Override HeyGen** | 60s Full HeyGen Avatar + ElevenLabs + fal compose | **~$2.00 / video** | Tùy chọn trailer kênh cho studio cũ |

## 6. Tầng 2 Lưu Trữ: Kho MP4 Vĩnh Viễn Miễn Phí 10 GB Cloudflare R2 (BYOS — \`/dashboard/settings?tab=storage\`)
Mặc định MP4 lưu trên \`v3.fal.media\` ~7 ngày. Để lưu vĩnh viễn **miễn phí 10 GB/tháng + $0 egress**:
1. Cloudflare Dashboard -> **R2 Object Storage** -> Tạo bucket (ví dụ \`my-kol-videos\`).
2. **Settings** của bucket -> Bật **Public Development URL** (\`https://pub-xxx.r2.dev\`) hoặc gắn tên miền riêng làm \`Public Base URL\`.
3. **Manage R2 API Tokens** -> Tạo token quyền **Object Read & Write** -> Sao chép \`Access Key ID\`, \`Secret Access Key\`, và S3 Endpoint (\`https://<ACCOUNT_ID>.r2.cloudflarestorage.com\`).
4. Dán vào \`/dashboard/settings/storage\`, bật **BYOS Object Storage** và bấm **Lưu**.

## 7. Tầng 3 Phân Phối: Social Relay Không Nghẽn Băng Thông & YouTube OAuth Riêng
- **Cách A — Social Relay BYOK** (\`Upload-Post\`, \`Late\`, \`Postiz\`, hoặc \`Custom Webhook\` cho n8n/Make/Google Drive): Sophia gửi **JSON 2 KB** ký bằng \`X-Sophia-Signature\` (HMAC-SHA256); relay tự kéo MP4 từ \`v3.fal.media\` hoặc R2:
\`\`\`json
{
  "event": "video.publish.requested",
  "videoUrl": "https://v3.fal.media/files/.../final.mp4",
  "platform": "youtube",
  "title": "Review Công Cụ SaaS Tự Động",
  "caption": "Bộ công cụ -> https://aff.mekongmind.com/api/track/Ab12Cd34?cid=cmp_01"
}
\`\`\`
- **Cách B — Google Cloud YouTube OAuth Riêng (\`youtube_oauth\` BYOK — 10.000 Quota Miễn Phí/Ngày):**
  1. Google Cloud Console -> Bật **YouTube Data API v3** -> Tạo **OAuth 2.0 Client ID (Web application)**.
  2. Thêm Authorized Redirect URI: \`https://aff.mekongmind.com/api/oauth/youtube/callback\`.
  3. Dán \`Client ID\` & \`Client Secret\` vào Cài đặt Sophia để nhận **10.000 đơn vị quota miễn phí/ngày (= 6 Shorts/ngày trọn đời)**.

## 8. Quy Trình Xoay Vòng Khóa & Bằng Chứng Xác Minh
1. Mở \`/dashboard/settings?tab=apiKeys\`, dán khóa mới và bấm **Lưu & Kiểm tra**.
2. Sophia gọi kiểm chứng trực tiếp; khi đạt HTTP 200, bản mã cũ bị ghi đè nguyên tử và Circuit Breaker \`OPEN\` tự khôi phục về \`CLOSED\`.
`,
};
