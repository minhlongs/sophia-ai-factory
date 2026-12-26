/**
 * SOP 01 to 03: 15-Minute First-Dollar Quickstart, KOL Persona & GEO Hub, BYOK Mastery.
 * Layer: tree (Domain operations; imports only from @/seed)
 *
 * @module tree/handover/runbook/sop-01-to-03
 */

import type { RunbookContent } from '@/seed/handover/handover-types';
import { SOP_03_BYOK } from './sop-03-byok';
import { getDefaultPublicOrigin, PRODUCTION_TECHNICAL_HOSTNAME } from '@/seed/domain';

export const SOP_01_QUICKSTART: RunbookContent = {
  id: 'sop-01',
  slug: 'quickstart',
  number: '01',
  titleEn: '01. 15-Minute First-Dollar Quickstart (Global Standard)',
  titleVi: '01. Khởi Động 15 Phút Ra Video & Hoa Hồng Đầu Tiên (Chuẩn Toàn Cầu)',
  summaryEn:
    'Zero-question Day-1 launch (Zero Shopify Required): 4-click $10 FAL_KEY buying guide (Auto-Topup OFF, $0/mo sub) unlocking fal-ai/any-llm, Kling AI Avatar v2 ($0.0562/s), OmniHuman v2 ($0.105/s), 12-language MiniMax Speech-02 Turbo, fal-ai/wizper STT, ZAi Deal Radar v2 (6 Direct-Brand SaaS infrastructures, Brand Logos, D1 Dismiss/Undo, Auto-Tier Capital Ladder $0.00 -> $0.28 -> $0.65), 4-Tab /video-studio, <4KB Coupon-Lock Micro-Bridge, 5-Gate Viral Distribution, Zero-Payout Direct $ Reconciliation (0% platform fee), and NOWPayments USDT SaaS licensing.',
  summaryVi:
    'Tự vận hành ngày đầu không cần hỏi (Không Cần Shopify): cẩm nang 4 cú click mua 1 khóa FAL_KEY $10 (tắt Auto-Topup, $0 phí tháng) mở trọn fal-ai/any-llm, Kling AI Avatar v2 ($0.0562/s), OmniHuman v2 ($0.105/s), MiniMax Speech-02 Turbo 12 ngôn ngữ, fal-ai/wizper STT, ZAi Deal Radar v2 (6 hạ tầng Direct-Brand SaaS, Brand Logos, D1 Dismiss/Undo, Thang Vốn $0.00 -> $0.28 -> $0.65), 4-Tab /video-studio, Micro-Bridge <4KB, Phân phối Viral 5 Cổng, Zero-Payout Đối Soát $ Trực Tiếp (0% phí sàn) và bản quyền SaaS NOWPayments USDT.',
  category: 'Deployment & Setup',
  readTimeMinutes: 12,
  tags: [
    'quickstart',
    'day1',
    'zai-radar-v2',
    'byok',
    'video-studio-4-tab',
    'de-ai',
    'webcodecs',
    'viral-5-gate',
  ],
  author: 'Sophia Platform Engineering',
  lastVerified: '2026-12-23',
  contentEn: `# 01. 15-Minute First-Dollar Quickstart (Global Standard)

## 1. Objective
Take any self-serve or VIP MASTER workspace from first login to a live, compliance-verified De-AI Commercial KOL affiliate Short across **4-Tab \`/[locale]/video-studio\`** with **<4KB Edge Coupon-Lock Micro-Bridge** S2S attribution and **5-Gate Multi-Platform Viral Distribution** in 15 minutes — with **Zero Shopify Required**.

> **3 Autonomous Affiliate Laws (Zero Shopify Required):**
> 1. **Traffic belongs to Sophia:** ZAi Deal Radar v2 + 4-Tab \`/video-studio\` + Auto GEO Pages (\`/review\`, \`/compare\`, \`/best\`, \`/deals\`).
> 2. **Checkout belongs to the SaaS Brand:** Buyers check out directly on the SaaS vendor's own site — no Shopify store, no inventory, no custodial marketplace.
> 3. **Commissions belong 100% to the Creator:** Zero-Payout Direct \`$\` Reconciliation (\`0%\` platform fee; withdraw directly from the SaaS brand's own partner portal; \`NOWPayments USDT\` is strictly for Sophia SaaS license billing).

## Step 1: Sign In & Verify Edge Access (Pre-Flight Checklist)
- Browser access to \`${getDefaultPublicOrigin()}/en/login\` (or \`/vi/login\`) — if on a Vietnam IP, redeem your \`/api/geo-bypass/redeem?token=...\` pass once to store \`sophia_geo_pass\`.
- **1 single \`FAL_KEY\`** (\`$10\` one-time Pay-As-You-Go credit at \`fal.ai/dashboard/billing\`, **Auto-Topup OFF**, \`$0/mo\` AI subscription).
- Your own creator-owned **\`affiliateCode\`** from a verified SaaS vendor partner portal (never blank or \`sophia_partner\`).
- Active workspace subscription via **NOWPayments (USDT) ONLY** (TRC-20 / ERC-20 / Polygon / Arbitrum). All Vietnam bank/QR rails remain hidden on standby (\`FEATURE_PAYOS="false"\`); Polar.sh and PayPal are permanently banned.

## 3. Scenario Decision Matrix (Before Clicking Generate in \`/video-studio\`)
Match your workspace setup to one of these 5 scenarios so all \`$0.00\` pre-dispatch backend gates pass on the first click:

| Scenario | Required Keys & Storage | Required \`/video-studio\` Form & Tab Settings | Expected Result & Unit Cost |
|---|---|---|---|
| **A. Day-1 1-Key \`$10 FAL_KEY\` (Zero YouTube / Zero R2)** | Only \`FAL_KEY\` at \`/dashboard/settings?tab=apiKeys\` | Tab 1: \`niche = saas_global\`, \`jurisdiction = US\`, real \`affiliateCode\`, **Tier 0 (\`$0.00\` Browser Flow Probe)** or **Tier 1 (\`~$0.28\` 4-Beat / Chinese KOL)** | Renders to \`v3.fal.media\` (7-day CDN) with \`publish_skipped_no_channel\` + instant 60fps WebCodecs Split-Screen 60/40 download (**\`$0.00\`–\`$0.45\`**) |
| **B. ZAi Deal Radar v2 + Auto-Tier Margin Guard** | \`FAL_KEY\` (+ optional \`OpenRouter\`) | Pick a \`PRIORITY (85–100)\` offer (6 Direct-Brand SaaS infrastructures, CSP-safe Brand Logos, D1 Dismiss/Undo); provide explicit \`estimatedCommissionUsd\` (or \`productPriceUsd\`) so \`V_BE <= 5,000\` | Passes \`$0.00\` Miếu Toán & Auto-Tier Capital Ladder (\`Tier 0: $0.00 -> Tier 1: ~$0.28 -> Tier 2: ~$0.65 Motion Pro\`); zero \`MIEU_TOAN_RED_NO_GO\` |
| **C. \`crypto_global\` Strict Jurisdiction** | \`FAL_KEY\` + Creator \`affiliateCode\` | \`niche = crypto_global\`, \`targetJurisdiction\` MUST be \`US\`, \`EU\`, or \`JP\` (never \`VN\`, \`SG\`, or \`GLOBAL\`) | Auto-injects FTC/CFTC 4.41, MiCA Art. 7/53, or JP FSA disclosure; avoids \`VIETNAM_PROMOTIONAL_BAN\` & \`SINGAPORE_MAS_PSN08_RETAIL_BAN\` |
| **D. 12-Language Global Pivot & Tab 3 Auto-Clipper** | \`FAL_KEY\` (\`fal-ai/wizper\` + \`fal-ai/any-llm\` + \`MiniMax Speech-02 Turbo\`) | Tab 1: 1-click native language pivot (\`vi, en, es, pt, ja, ko, de, fr, id, th, zh, ar\`) via Geo-Traffic Radar · Tab 3: public HTTPS 16:9 MP4 + 3-in-1 Multi-Hook Matrix | Reframed 9:16 via 3-Regime Hysteresis (\`8%\` deadzone / \`35%\` hard-cut) + 3 hooks on 1 shared B-Roll saving **\`38%–55%\`** BYOK cost |
| **E. 3-Cloud \`TRIAD-1\` + BYOS R2 + 5-Gate Viral Publish** | \`FAL_KEY\` + \`WaveSpeedAI\` + \`Replicate\` + BYOS R2 (\`/dashboard/settings?tab=storage\`) + YouTube/Relay (\`/dashboard/settings?tab=connections\`) | Enable BYOS R2 + channel connection, Viral Readiness score \`>= 80\`, \`is_aigc: true\` / \`containsSyntheticMedia: true\` / \`share_to_feed: true\` | Automatic 3-cloud failover, permanent R2 archive, \`+32m/+64m\` geo-prime stagger publish & closed-loop S2S reconciliation |

> **Critical Pre-Render Rule — Extract Your Own \`affiliateCode\`:** After clicking **1-Click Load** on a ZAi Deal Radar v2 offer, Sophia pre-fills product details and commission terms, but you **MUST** paste your own partner code into **Affiliate Code** (e.g., from \`https://try.elevenlabs.io/ig8a7pwo482m\` extract \`ig8a7pwo482m\`, or from \`https://app.saas.com?fpr=alex99\` extract \`alex99\` — full 9-network map in SOP 08). Leaving it blank or \`sophia_partner\` halts at \`$0.00\` with \`MISSING_CREATOR_AFFILIATE_CODE\`.

## 4. Exact Step-by-Step UI & Backend Execution

### Step 0: Qualify a Verified Direct-Brand SaaS Offer in ZAi Global SaaS Deal Radar v2 (2 min)
1. Inside \`/[locale]/video-studio\` (**Tab 1**), open **ZAi Global SaaS Deal Radar v2** featuring **6 Direct-Brand SaaS Infrastructures** (\`FirstPromoter\`, \`Rewardful\`, \`Tolt\`, \`PromoteKit\`, \`Direct SaaS Partner Portal\`, \`Custom Direct SaaS Attribution\` — custodial intermediary marketplaces like PartnerStack, Impact, ClickBank, CJ, ShareASale, and Awin are hard-rejected under \`ZAI-POL-001\`), **CSP-safe Brand Logos**, and Bear/Base/Bull EV math (churn, refund, cookie-vs-trial penalty, and \`termsEstimated\` cap).
2. Paste **ANY SaaS URL** for a **Live BYOK Domain Probe** (\`cdn.firstpromoter.com/fpr.js\` 4-state fingerprinting, 6 Hard-Reject filters, SHA-256 evidence packet, 7-day shared D1 \`tenant_settings\` cache at \`$0.00\` Sophia platform COGS).
3. Use per-workspace **D1 Dismiss + Undo/Restore** to hide unsuitable deals cleanly, then click **1-Click Load into \`/video-studio\`** on a \`PRIORITY (85–100)\` offer.

### Step 1: Buy & Paste 1 Single \`FAL_KEY\` ($10 Pay-As-You-Go — 4 Clicks, $0/mo Sub) (2 min)
Do **NOT** buy monthly subscriptions to \`HeyGen\` ($29–$49/mo), \`TopView.ai\` ($18–$50/mo — physical-product focus & locked API credits), standalone \`ElevenLabs\` ($5–$22/mo), or a separate $10 \`OpenRouter\` deposit:
1. **Click 1:** Open \`https://fal.ai\` → sign in with Google or GitHub.
2. **Click 2:** Open \`https://fal.ai/dashboard/billing\` → deposit **exactly \`$10\` once** → **turn OFF Auto-Topup** to hard-cap spend.
3. **Click 3:** Open \`https://fal.ai/dashboard/keys\` → click **Add Key** (scope \`API\`) → copy \`key_id:key_secret\`.
4. **Click 4:** Paste \`FAL_KEY\` into \`/setup\` or \`/dashboard/settings?tab=apiKeys\` (AES-256-GCM encrypted, 0% markup). This single key unlocks:
   - **RTK LLM Scripting & Hook Scoring:** \`fal-ai/any-llm\`
   - **Gender-Locked Chinese KOL Talking-Head:** \`Kuaishou Kling AI Avatar v2\` (**\`$0.0562/s\`**) → auto-failover \`ByteDance OmniHuman v2\` (**\`$0.105/s\`**)
   - **12-Language Native TTS:** \`MiniMax Speech-02 Turbo\` (\`$0.06/1k chars\` with \`language_boost\`) & \`ElevenLabs-on-Fal\` (0ms Karaoke)
   - **Auto-STT for Tab 3 Clipper:** \`fal-ai/wizper\`
   - **Cinema B-Roll & Serverless Compose:** \`5400K\` \`Flux Dev\`, \`Seedance Pro\`, \`Hailuo-02\`, \`4s\` Veo 3.1 Fast 1080p I2V, \`fal-ai/ffmpeg-api/compose\` & **7-day \`v3.fal.media\` CDN staging**.

> **Pure-Data Zero-COGS Rule:** On Day 1 you need **only 1 \`FAL_KEY\`**. Sophia stores only pure text/JSON (~3 KB/run in D1) and retains **0 bytes of MP4** on Sophia servers. Download MP4s within 7 days from \`v3.fal.media\`, auto-publish immediately, or connect your own **Free 10 GB Cloudflare R2 (BYOS)** at \`/dashboard/settings?tab=storage\`.

### Step 2: Configure Partner Link, S2S Postback & Publish \`/c/[slug]\` (3 min)
1. Register in the selected SaaS vendor's direct partner portal, copy your real \`affiliateCode\`, and install the matching S2S Postback URL (e.g., \`/api/postback/firstpromoter\` or \`/api/postback/rewardful\`, full table in SOP 08).
2. Lock your KOL Persona niche (\`saas_global\` or \`crypto_global\`), pin up to 3 Anchor Stack SaaS tools, and publish \`/c/[slug]\` (+ \`/c/[slug]/md\` for AI Search). Every link routes through \`/api/track/[id]?cid=...\` serving the **\`<4KB\` CSP-clean Coupon-Lock Micro-Bridge** for TikTok/IG/FB in-app WebViews.

### Step 3: Operate the 4-Tab \`/[locale]/video-studio\` (5 min)
1. **Tab 1 (8-Node Sun Tzu KOL Factory + 12 Global Languages):** Select Persona + ZAi offer + target language (\`vi, en, es, pt, ja, ko, de, fr, id, th, zh, ar\`) or click **1-Click Native Pivot** from **Live Geo-Traffic Language Radar** (\`tracking_clicks.country\`). Choose your Auto-Tier Capital Ladder tier (**Tier 0: \`$0.00\` Browser Flow Probe** → **Tier 1: \`~$0.28\` 4-Beat / \`~$0.12–$0.19\` Probe / \`~$0.32–$0.45\` Chinese KOL Hybrid** → **Tier 2: \`~$0.65\` Motion Pro** \`~$0.45–$0.68\`).
2. **Tab 2 (Sophia Flow 9:16 60fps WebCodecs GPU NLE — \`$0.00\` Render COGS):** Polish your master locally in the default **\`Split-Screen 60/40\`** layout (**Top 60% \`1080×1152\` Live Demo at \`1.65x\` + \`1.85x\` spring click zoom** / **Bottom 40% \`1080×768\` Locked KOL**), seam-safe 4-word captions at **\`y = 1152px\`**, and **5 Top-10 Global Conversion Archetype Presets**.
3. **Tab 3 (16:9 → 9:16 Viral Shorts Auto-Clipper & 3-in-1 Multi-Hook Matrix):** Paste any public HTTPS 16:9 demo MP4 to auto-transcribe (\`fal-ai/wizper\`), detect viral moments, reframe with **3-Regime Hysteresis (\`8%\` deadzone + \`35%\` hard-cut anti-jitter)** or **Dual-Zone 60/40 Split**, and generate **3 distinct \`2.8s\` opening hooks** sharing 1 B-Roll body (**\`38%–55%\` BYOK cost savings**).
4. **Tab 4 (Legacy Optional HeyGen Quick Studio):** Optional override strictly for studios holding pre-existing HeyGen subscriptions.

### Step 4: 1-Click CEO SHA-256 Approve & 5-Gate Viral Distribution (3 min)
1. Click **1-Click Inline CEO SHA-256 Approve** in \`/video-studio\` (or \`/dashboard/approvals\` / Telegram \`@Sophia_Bbot\`).
2. Verify **Pre-Publish Viral Readiness Gate \`>= 80/100\`** (\`<= 0.3s\` silent tail), **Hook-First FTC \`#ad\`** (zero char-0 \`#ad\`), **Tri-Modal Niche SEO Hashtags**, and platform flags (**TikTok \`post_info.is_aigc: true\`**, **YouTube \`containsSyntheticMedia: true\`**, **IG Reels \`share_to_feed: true\`** + Zero-Raw-URL Save-Bait).
3. Use **1-Click Copy Viral Pack** in \`/dashboard/approvals\` or **\`PinnedCommentCopyCard\`** (or schedule via **12-Locale Geo-Prime \`+32m/+64m\` Stagger Scheduler** with \`>= 4h\` cooldown). S2S commissions reconcile automatically in \`$\` (Zero-Payout Direct \`$\` Reconciliation, \`0%\` platform fee) and you withdraw \`100%\` directly from the SaaS brand's partner portal.

## 5. ZAi MASTER 5-Minute Self-Install & Single-Screen War-Room (\`/zai-atoz\`)
For **MASTER** subscribers running the sovereign local workstation alongside \`${getDefaultPublicOrigin()}\`, complete these 4 steps once to launch the Single-Screen \`Terminal.app\` War-Room:

### Step 0 — Prerequisites Check (One-Time Machine Check)
- **Track A (Cloud MCP 30 Seconds — Mac / Windows / Linux):** Requires only Claude Code (\`claude login\`) or Cursor — zero local media dependencies.
- **Track B (Full macOS Single-Screen War-Room):** macOS with Node.js \`>= 22\`, \`ffmpeg\`, \`tmux\` (\`brew install node ffmpeg tmux\`), Google Chrome (for 4K Live DOM capture), and Claude Code (\`claude login\`).

### Step 1 — BYOK Keys & MCP Bearer Key on Web UI (\`https://aff.mekongmind.com\`)
1. Open **BYOK Settings** (\`/dashboard/settings?tab=apiKeys\` or \`/settings\`) and enter your \`fal.ai\` key (required for 4K Muse 2 + TTS video rendering) and \`openrouter\` key (for custom SaaS domain probing).
2. Open **Video Studio & ZAi Deals** (\`/video-studio\`) and click **\`🔑 Tạo Khóa MCP API Key\`** (Generate MCP API Key) to copy your \`YOUR_SOPHIA_API_KEY\` bearer token.

### Step 2 — 1-Command MASTER Self-Install (\`~/.zai/bin/zai\` + \`~/.zai/.env\` \`0600\`)
\`\`\`bash
curl -fsSL 'https://aff.mekongmind.com/api/zai/install' \\
  -H 'Authorization: Bearer YOUR_SOPHIA_API_KEY' | bash
\`\`\`
- The installer provisions \`~/.zai/bin/zai\` and writes \`~/.zai/.env\` with strict owner-only permissions (\`chmod 600\`) storing \`ZAI_SOPHIA_API_KEY\`, \`FAL_KEY\`, \`OPENROUTER_API_KEY\`, and \`ZAI_OPERATOR_HANDLE\`.
- Verify installation health immediately with \`~/.zai/bin/zai doctor\`.

### Steps 3 & 4 — Launch Single-Screen \`Terminal.app\` War-Room, Run \`/zai-atoz\`, Approve Exit-7 (\`Option+A\`), & Verify 4K Web UI Sync
\`\`\`bash
~/.zai/bin/zai cockpit --profile '<your_email_handle>'
\`\`\`
- **Left Pane (\`56%\`):** Claude Code Brain — type \`/zai-atoz\` to lock a target deal from the **347 MASTER Vault**, prepare preflight, and generate the 4-slot (\`1 Long 16:9 + 3 Short 9:16\`) storyboard.
- **Right Pane (\`44%\`):** \`10Hz\` Realtime Battle Radar (\`SANDBOX:HERMETIC\`, BYOK spend cap, 8-Gate status).
- **War-Room Shortcuts:** Mouse click either pane · \`Option + ←/→\` switch panes · **\`Option + A\`** approve Exit-7 human gate · \`Option + Q\` exit War-Room cleanly.
- **Native macOS Copy (\`Terminal.app\`):**
  - **Drag-to-Copy (\`Cmd+V\`):** Drag mouse inside either pane and release to auto-copy straight to macOS Clipboard without crossing the split border.
  - **\`Option+C\`:** Copy entire active pane (line-wrap joined) to Clipboard in 1 tap.
  - **\`Option+M\` / \`Fn+Option\`:** Toggle mouse reporting or hold \`Fn+Option\` while dragging for native \`Terminal.app\` rectangular block selection.
- **Automatic 4K Web UI Sync:** All 4 \`4K UHD\` MP4s (\`3840x2160\` Long + \`3 x 2160x3840\` Shorts) automatically sync back to Sophia Web UI (\`https://aff.mekongmind.com\`).

## 6. Verification Proof
\`\`\`bash
curl -s ${getDefaultPublicOrigin()}/api/version | jq '.shortSha'
curl -s ${getDefaultPublicOrigin()}/api/health | jq '.status'
\`\`\`
- \`/video-studio\` renders all 4 tabs cleanly and Gate 1 Readiness shows green.
- Campaign transitions \`draft -> approved -> rendered\` with valid \`payload_sha256\`, downloadable 30fps Cloud MP4 + 60fps WebCodecs Master, and active \`/api/track/[id]\` Coupon-Lock Micro-Bridge.

## 7. Failure Codes & Self-Serve Recovery
- \`MISSING_CREATOR_AFFILIATE_CODE\` (\`$0.00\`): Paste your own partner code into **Affiliate Code** (SOP 08) and retry.
- \`MIEU_TOAN_RED_NO_GO\` (\`$0.00\`): Add explicit \`estimatedCommissionUsd\` or drop to **Tier 0 \`$0.00\` Browser Flow Probe** / **Tier 1**.
- \`GEO_BLOCKED_VN\`: Open your \`/api/geo-bypass/redeem?token=...\` URL once to store \`sophia_geo_pass\`.
- \`publish_skipped_no_channel\`: Normal state when no channel is linked; download MP4/WebCodecs Master or use **1-Click Copy Viral Pack** in \`/dashboard/approvals\`.
`,
  contentVi: `# 01. Khởi Động 15 Phút Ra Video & Hoa Hồng Đầu Tiên (Chuẩn Toàn Cầu)

## 1. Mục Tiêu
Đưa bất kỳ workspace tự vận hành hoặc VIP MASTER nào từ lần đăng nhập đầu tiên đến video KOL Affiliate De-AI chuẩn pháp lý trên **\`/[locale]/video-studio\` 4 Tab**, gắn **\`<4KB\` Edge Coupon-Lock Micro-Bridge** đối soát S2S và **Động Cơ Phân Phối Viral Đa Nền Tảng 5 Cổng** chỉ trong 15 phút.

## Bước 1: Đăng Nhập & Kiểm Tra Kết Nối Edge (Checklist Tiền Kiểm)
- Trình duyệt mở \`${getDefaultPublicOrigin()}/vi/login\` — nếu dùng IP Việt Nam, mở liên kết \`/api/geo-bypass/redeem?token=...\` 1 lần để tự lưu cookie \`sophia_geo_pass\`.
- **1 khóa \`FAL_KEY\` duy nhất** (nạp đúng \`$10\` một lần Pay-As-You-Go tại \`fal.ai/dashboard/billing\`, **tắt Auto-Topup**, \`$0\` phí thuê bao AI hàng tháng).
- **\`affiliateCode\` chính chủ** từ cổng đối tác của hãng SaaS (tuyệt đối không để trống hoặc \`sophia_partner\`).
- Gói workspace kích hoạt qua **NOWPayments (USDT) DUY NHẤT** (TRC-20 / ERC-20 / Polygon / Arbitrum). Mọi cổng ngân hàng/QR nội địa VN ở trạng thái ẩn dự phòng (\`FEATURE_PAYOS="false"\`); Polar.sh và PayPal bị cấm vĩnh viễn.

## 3. Ma Trận Quyết Định Kịch Bản (Trước Khi Bấm Render Tại \`/video-studio\`)
Đối chiếu cấu hình workspace theo đúng 1 trong 5 kịch bản dưới đây để vượt qua toàn bộ cổng tiền kiểm \`$0.00\` của BE ngay lần bấm đầu tiên:

| Kịch Bản | Khóa API & Lưu Trữ Cần Có | Cấu Hình Form & Tab Bắt Buộc Tại \`/video-studio\` | Kết Quả & Chi Phí Thực Tế |
|---|---|---|---|
| **A. Ngày Đầu 1-Key \`$10 FAL_KEY\` (Chưa Gắn YouTube / R2)** | Chỉ cần \`FAL_KEY\` tại \`/dashboard/settings?tab=apiKeys\` | Tab 1: \`niche = saas_global\`, \`jurisdiction = US\`, \`affiliateCode\` thật, **Tier 0 (\`$0.00\` Browser Flow Probe)** hoặc **Tier 1 (\`~$0.28\` 4-Beat / KOL Trung Quốc)** | Dựng ra MP4 trên \`v3.fal.media\` (7 ngày) với \`publish_skipped_no_channel\` + tải ngay WebCodecs 60fps Split-Screen 60/40 (**\`$0.00\`–\`$0.45\`**) |
| **B. ZAi Deal Radar v2 + Thang Vốn Tự Động** | \`FAL_KEY\` (+ tùy chọn \`OpenRouter\`) | Chọn kèo \`PRIORITY (85–100)\` (6 hạ tầng Direct-Brand SaaS, Brand Logos chuẩn CSP, D1 Dismiss/Undo); nhập rõ \`estimatedCommissionUsd\` (hoặc \`productPriceUsd\`) để \`V_BE <= 5,000\` | Đạt cổng \`$0.00\` Miếu Toán & Thang Vốn (\`Tier 0: $0.00 -> Tier 1: ~$0.28 -> Tier 2: ~$0.65 Motion Pro\`); không lỗi \`MIEU_TOAN_RED_NO_GO\` |
| **C. Ngách \`crypto_global\` Khóa Thị Trường Nghiêm Ngặt** | \`FAL_KEY\` + \`affiliateCode\` chính chủ | \`niche = crypto_global\`, \`targetJurisdiction\` BẮT BUỘC là \`US\`, \`EU\` hoặc \`JP\` (cấm \`VN\`, \`SG\`, \`GLOBAL\`) | Tự chèn cảnh báo FTC/CFTC 4.41, MiCA Art. 7/53 hoặc FSA Nhật; tránh \`VIETNAM_PROMOTIONAL_BAN\` & \`SINGAPORE_MAS_PSN08_RETAIL_BAN\` |
| **D. Xoay Trục 12 Ngôn Ngữ & Tab 3 Auto-Clipper** | \`FAL_KEY\` (\`fal-ai/wizper\` + \`fal-ai/any-llm\` + \`MiniMax Speech-02 Turbo\`) | Tab 1: Xoay 1 chạm sang 12 ngôn ngữ (\`vi, en, es, pt, ja, ko, de, fr, id, th, zh, ar\`) từ Geo-Traffic Radar · Tab 3: MP4 16:9 HTTPS công khai + Ma trận 3-in-1 Multi-Hook | Khung 9:16 chống rung 3-Regime Hysteresis (\`8%\` deadzone / \`35%\` hard-cut) + 3 hook dùng chung 1 B-Roll tiết kiệm **\`38%–55%\`** chi phí BYOK |
| **E. 3-Cloud \`TRIAD-1\` + BYOS R2 + Đăng Viral 5 Cổng** | \`FAL_KEY\` + \`WaveSpeedAI\` + \`Replicate\` + BYOS R2 (\`/dashboard/settings?tab=storage\`) + YouTube/Relay (\`/dashboard/settings?tab=connections\`) | Bật BYOS R2 + kết nối kênh, điểm Viral Readiness \`>= 80\`, bật \`is_aigc: true\` / \`containsSyntheticMedia: true\` / \`share_to_feed: true\` | Failover 3 đám mây, lưu R2 vĩnh viễn, lịch đăng lệch pha \`+32m/+64m\` & đối soát S2S khép kín |

> **Quy Tắc Bắt Buộc Trước Khi Bấm Render — Tách Đúng \`affiliateCode\` Của Chính Bạn:** Sau khi bấm **1-Click Nạp Kèo** từ ZAi Deal Radar v2, hệ thống tự điền sản phẩm nhưng bạn **BẮT BUỘC** phải dán mã đối tác của mình vào ô **Mã Tiếp Thị (Affiliate Code)** (ví dụ: từ \`https://try.elevenlabs.io/ig8a7pwo482m\` lấy \`ig8a7pwo482m\`, hoặc từ \`https://app.saas.com?fpr=alex99\` lấy \`alex99\` — xem đủ 9 mạng tại SOP 08). Để trống hoặc để \`sophia_partner\` sẽ dừng ở \`$0.00\` với mã \`MISSING_CREATOR_AFFILIATE_CODE\`.

## 4. Quy Trình Thực Thi Từng Bước (UI & Backend)

> **3 Quy Luật Affiliate Tự Động (Không Cần Shopify):**
> 1. **Traffic thuộc về Sophia:** ZAi Deal Radar v2 + 4-Tab \`/video-studio\` + Auto GEO Pages (\`/review\`, \`/compare\`, \`/best\`, \`/deals\`).
> 2. **Checkout thuộc về Hãng SaaS:** Khách mua trực tiếp trên website của hãng SaaS — không cần mở shop Shopify, không ôm hàng, không qua sàn trung gian giữ tiền.
> 3. **Hoa hồng 100% thuộc về Creator:** Zero-Payout Đối Soát \`$\` Trực Tiếp (\`0%\` phí sàn; tự rút trực tiếp từ portal đối tác của hãng SaaS; \`NOWPayments USDT\` chỉ dùng thanh toán gói bản quyền SaaS Sophia).

### Bước 0: Chọn Kèo Direct-Brand SaaS Xác Thực Qua ZAi Global SaaS Deal Radar v2 (2 phút)
1. Trong \`/[locale]/video-studio\` (**Tab 1**), mở **ZAi Global SaaS Deal Radar v2** với **6 hạ tầng Direct-Brand SaaS** (\`FirstPromoter\`, \`Rewardful\`, \`Tolt\`, \`PromoteKit\`, \`Direct SaaS Partner Portal\`, \`Custom Direct SaaS Attribution\` — các sàn trung gian giữ tiền như PartnerStack, Impact, ClickBank, CJ, ShareASale, Awin bị từ chối cứng theo \`ZAI-POL-001\`), **Brand Logos chuẩn CSP** và công thức Bear/Base/Bull EV (tính đủ tỷ lệ churn, hoàn tiền, phạt cookie ngắn hơn trial và trần \`termsEstimated\`).
2. Dán **bất kỳ URL SaaS nào** để chạy **Live BYOK Domain Probe** (nhận diện 4 trạng thái \`cdn.firstpromoter.com/fpr.js\`, 6 bộ lọc Hard-Reject, bằng chứng SHA-256, cache D1 \`tenant_settings\` 7 ngày với \`$0.00\` chi phí nền tảng Sophia).
3. Dùng nút **D1 Dismiss + Undo/Restore** theo từng workspace để ẩn kèo không hợp gu, sau đó bấm **1-Click Nạp Kèo Vào \`/video-studio\`** cho kèo \`PRIORITY (85–100)\`.

### Bước 1: Mua & Dán 1 Khóa \`FAL_KEY\` Duy Nhất ($10 Pay-As-You-Go — 4 Cú Click, $0 Phí Tháng) (2 phút)
Người mới **TUYỆT ĐỐI KHÔNG CẦN** mua gói tháng đắt đỏ của \`HeyGen\` ($29–$49/tháng), \`TopView.ai\` ($18–$50/tháng — thiên về hàng vật lý & khóa credit API), \`ElevenLabs\` riêng ($5–$22/tháng), hay chôn $10 lẻ ở \`OpenRouter\`:
1. **Click 1:** Mở \`https://fal.ai\` → đăng nhập 1 chạm Google/GitHub.
2. **Click 2:** Vào \`https://fal.ai/dashboard/billing\` → nạp **đúng \`$10\` một lần** → **tắt Auto-Topup** để khóa cứng trần chi tiêu.
3. **Click 3:** Vào \`https://fal.ai/dashboard/keys\` → bấm **Add Key** (quyền \`API\`) → sao chép \`key_id:key_secret\`.
4. **Click 4:** Dán \`FAL_KEY\` vào \`/setup\` hoặc \`/dashboard/settings?tab=apiKeys\` (mã hóa AES-256-GCM, 0% phí trung gian). Một khóa này mở trọn:
   - **Viết Kịch Bản & Chấm Điểm Hook RTK LLM:** \`fal-ai/any-llm\`
   - **KOL Trung Quốc Khóa Giới Tính:** \`Kuaishou Kling AI Avatar v2\` (**\`$0.0562/giây\`**) → tự failover \`ByteDance OmniHuman v2\` (**\`$0.105/giây\`**)
   - **Giọng Đọc Bản Địa 12 Ngôn Ngữ:** \`MiniMax Speech-02 Turbo\` (\`$0.06/1k ký tự\` kèm \`language_boost\`) & \`ElevenLabs-trên-Fal\` (Karaoke 0ms)
   - **Tự Động Chép Lời Cho Tab 3 Clipper:** \`fal-ai/wizper\`
   - **B-Roll Điện Ảnh & Ghép Video Serverless:** \`Flux Dev 5400K\`, \`Seedance Pro\`, \`Hailuo-02\`, \`4s\` Veo 3.1 Fast 1080p I2V, \`fal-ai/ffmpeg-api/compose\` & **staging CDN \`v3.fal.media\` 7 ngày**.

> **Nguyên Tắc Pure-Data Zero-COGS:** Ngày đầu chỉ cần **1 khóa \`FAL_KEY\`**. Sophia chỉ lưu dữ liệu văn bản/JSON (~3 KB/chiến dịch trên D1) và giữ **0 byte MP4** trên máy chủ Sophia. Tải MP4 trong 7 ngày từ \`v3.fal.media\`, tự đăng ngay, hoặc gắn **Cloudflare R2 miễn phí 10 GB (BYOS)** tại \`/dashboard/settings/storage\` (\`/dashboard/settings?tab=storage\`).

### Bước 2: Lấy Link Affiliate Thật, Cài S2S Postback & Xuất Bản \`/c/[slug]\` (3 phút)
1. Đăng ký cổng đối tác trực tiếp của hãng SaaS, lấy \`affiliateCode\` thật và gắn URL S2S Postback tương ứng (ví dụ \`/api/postback/firstpromoter\` hoặc \`/api/postback/rewardful\`, bảng đầy đủ tại SOP 08).
2. Khóa ngách KOL Persona (\`saas_global\` hoặc \`crypto_global\`), ghim tối đa 3 công cụ Anchor Stack và xuất bản \`/c/[slug]\` (+ \`/c/[slug]/md\` cho AI Search). Mọi link đi qua \`/api/track/[id]?cid=...\` trả về **\`<4KB\` Edge Coupon-Lock Micro-Bridge** chuẩn CSP cho trình duyệt trong ứng dụng TikTok/IG/FB.

### Bước 3: Vận Hành \`/[locale]/video-studio\` 4 Tab (5 phút)
1. **Tab 1 (Nhà Máy KOL 8-Node Sun Tzu + 12 Ngôn Ngữ Toàn Cầu):** Chọn Persona + kèo ZAi + ngôn ngữ bản địa (\`vi, en, es, pt, ja, ko, de, fr, id, th, zh, ar\`) hoặc bấm **Xoay Ngôn Ngữ 1 Chạm** từ **Live Geo-Traffic Language Radar** (\`tracking_clicks.country\`). Chọn bậc Thang Vốn Tự Động (**Tier 0: \`$0.00\` Browser Flow Probe** → **Tier 1: \`~$0.28\` 4-Beat / \`~$0.12–$0.19\` Probe / \`~$0.32–$0.45\` KOL Trung Quốc Hybrid** → **Tier 2: \`~$0.65\` Motion Pro** \`~$0.45–$0.68\`).
2. **Tab 2 (Sophia Flow 9:16 60fps WebCodecs GPU NLE — \`$0.00\` Render COGS):** Hoàn thiện video cục bộ trên bố cục mặc định **\`Split-Screen 60/40\`** (**Trên 60% \`1080×1152\` Demo Trực Tiếp tốc độ \`1.65x\` + zoom click đàn hồi \`1.85x\`** / **Dưới 40% \`1080×768\` KOL Khóa Mặt**), phụ đề 4 từ an toàn đường ghép tại **\`y = 1152px\`**, cùng **5 Mẫu Kiến Trúc Chuyển Đổi Top-10 Toàn Cầu**.
3. **Tab 3 (Auto-Clipper 16:9 → 9:16 & Ma Trận 3-in-1 Multi-Hook):** Dán link MP4 16:9 HTTPS công khai để tự chép lời (\`fal-ai/wizper\`), bắt điểm bùng nổ, đóng khung 9:16 bằng **3-Regime Hysteresis (\`8%\` vùng chết + \`35%\` cắt cảnh cứng chống rung)** hoặc **Dual-Zone 60/40 Split**, và sinh **3 hook mở đầu \`2.8s\` khác nhau** dùng chung 1 thân B-Roll (**tiết kiệm \`38%–55%\` chi phí BYOK**).
4. **Tab 4 (Legacy HeyGen Quick Studio Tùy Chọn):** Chỉ dành cho studio đã có sẵn gói thuê bao HeyGen cũ.

### Bước 4: Duyệt CEO SHA-256 1 Chạm & Phân Phối Viral 5 Cổng (3 phút)
1. Bấm **Duyệt CEO SHA-256 1 Chạm** trong \`/video-studio\` (hoặc \`/dashboard/approvals\` / Telegram \`@Sophia_Bbot\`).
2. Kiểm tra **Cổng Sẵn Sàng Viral \`>= 80/100\`** (đuôi im lặng \`<= 0.3s\`), **Hook-First FTC \`#ad\`** (cấm đặt \`#ad\` ở ký tự đầu tiên), **Hashtag SEO Ngách 3 Lớp**, và cờ chuẩn nền tảng (**TikTok \`post_info.is_aigc: true\`**, **YouTube \`containsSyntheticMedia: true\`**, **IG Reels \`share_to_feed: true\`** + chú thích Save-Bait không dán URL thô).
3. Dùng **Sao Chép Gói Viral 1 Chạm** tại \`/dashboard/approvals\` hoặc **\`PinnedCommentCopyCard\`** (hoặc lên lịch qua **Lịch Giờ Vàng 12 Thị Trường lệch pha \`+32m/+64m\`** với giãn cách kênh \`>= 4h\`). Hoa hồng S2S tự đối soát theo \`$\` (Zero-Payout Đối Soát \`$\` Trực Tiếp, \`0%\` phí sàn) và bạn tự rút \`100%\` trực tiếp tại portal đối tác của hãng SaaS.

## 5. Tự Cài & Tự Chạy ZAi MASTER Trong 5 Phút (Màn Hình Đơn War-Room \`/zai-atoz\`)
Dành cho khách hàng gói **MASTER** tự vận hành trạm cục bộ kết nối đồng bộ với \`${getDefaultPublicOrigin()}\` — chỉ cần làm đúng 4 bước một lần duy nhất:

### Bước 0 — Kiểm Tra Máy 1 Lần (Prerequisites Check)
- **Lộ trình A (Cloud MCP 30 giây — Mac / Windows / Linux):** Chỉ cần Claude Code (\`claude login\`) hoặc Cursor — không cần cài bất kỳ công cụ media cục bộ nào.
- **Lộ trình B (Đầy đủ macOS Single-Screen War-Room):** macOS có Node.js \`>= 22\`, \`ffmpeg\`, \`tmux\` (\`brew install node ffmpeg tmux\`), Google Chrome (để quay Live DOM 4K), và Claude Code (\`claude login\`).

### Bước 1 — Nhập Khóa BYOK & Tạo Khóa MCP Bearer Trên Web UI (\`https://aff.mekongmind.com\`)
1. Mở **Cài đặt BYOK** (\`/dashboard/settings?tab=apiKeys\` hoặc \`/settings\`) rồi nhập khóa \`fal.ai\` (bắt buộc để dựng video 4K Muse 2 + TTS) và khóa \`openrouter\` (để quét trực tiếp tên miền SaaS tùy chọn).
2. Mở **Xưởng Video & Kèo ZAi** (\`/video-studio\`) và bấm **\`🔑 Tạo Khóa MCP API Key\`** để sao chép mã bearer \`YOUR_SOPHIA_API_KEY\`.

### Bước 2 — Tự Cài MASTER 1 Lệnh Duy Nhất (\`~/.zai/bin/zai\` + \`~/.zai/.env\` \`0600\`)
\`\`\`bash
curl -fsSL 'https://aff.mekongmind.com/api/zai/install' \\
  -H 'Authorization: Bearer YOUR_SOPHIA_API_KEY' | bash
\`\`\`
- Trình cài đặt tự tải \`~/.zai/bin/zai\` và tạo tệp \`~/.zai/.env\` khóa quyền chỉ chủ máy đọc được (\`chmod 600\`), lưu \`ZAI_SOPHIA_API_KEY\`, \`FAL_KEY\`, \`OPENROUTER_API_KEY\` và \`ZAI_OPERATOR_HANDLE\`.
- Kiểm tra sức khỏe trạm ngay lập tức bằng lệnh \`~/.zai/bin/zai doctor\`.

### Bước 3 & 4 — Mở Màn Hình Đơn War-Room \`Terminal.app\`, Gõ \`/zai-atoz\`, Bấm \`Option+A\` Duyệt Exit-7 & Nhận Video 4K Trên Web UI
\`\`\`bash
~/.zai/bin/zai cockpit --profile '<your_email_handle>'
\`\`\`
- **Khung Trái (\`56%\`):** Não Claude Code — gõ \`/zai-atoz\` để chốt kèo mục tiêu từ **Kho 347 Kèo MASTER Vault**, chạy tiền kiểm và tạo kịch bản 4 slot (\`1 Dài 16:9 + 3 Ngắn 9:16\`).
- **Khung Phải (\`44%\`):** Radar Chiến Đấu Thời Gian Thực \`10Hz\` (\`SANDBOX:HERMETIC\`, trần chi tiêu BYOK, trạng thái 8 Cổng).
- **Phím Tắt War-Room:** Click chuột chọn khung · \`Option + ←/→\` chuyển khung · **\`Option + A\`** duyệt cổng người thật Exit-7 · \`Option + Q\` thoát War-Room gọn gàng.
- **Sao Chép Tự Nhiên Trên macOS (\`Terminal.app\`):**
  - **Drag-to-Copy (\`Cmd+V\`):** Kéo chuột trong từng khung rồi thả tay để tự động copy thẳng vào Clipboard macOS mà không vượt đường chia khung.
  - **\`Option+C\`:** Sao chép toàn bộ nội dung khung đang chọn (tự nối dòng ngắt) vào Clipboard chỉ với 1 chạm.
  - **\`Option+M\` / \`Fn+Option\`:** Bật/tắt chế độ chuột hoặc giữ \`Fn+Option\` khi kéo để chọn khối hình chữ nhật chuẩn \`Terminal.app\` gốc.
- **Tự Động Đồng Bộ 4K Về Web UI:** Trọn bộ 4 tệp MP4 \`4K UHD\` (\`3840x2160\` Video Dài + \`3 x 2160x3840\` Video Ngắn) tự động đồng bộ ngược về Sophia Web UI (\`https://aff.mekongmind.com\`).

## 6. Bằng Chứng Xác Minh (Verification Proof)
\`\`\`bash
curl -s ${getDefaultPublicOrigin()}/api/version | jq '.shortSha'
curl -s ${getDefaultPublicOrigin()}/api/health | jq '.status'
\`\`\`
- \`/video-studio\` hiển thị đủ 4 Tab không lỗi và thẻ Gate 1 Readiness báo xanh.
- Chiến dịch chuyển \`draft -> approved -> rendered\` có \`payload_sha256\` hợp lệ, tải được MP4 30fps + WebCodecs 60fps và link \`/api/track/[id]\` mở được Coupon-Lock Micro-Bridge \`<4KB\`.

## 7. Mã Lỗi & Tự Phục Vụ
- \`MISSING_CREATOR_AFFILIATE_CODE\` (\`$0.00\`): Dán mã đối tác chính chủ vào ô **Mã Tiếp Thị** (SOP 08) rồi chạy lại.
- \`MIEU_TOAN_RED_NO_GO\` (\`$0.00\`): Nhập rõ \`estimatedCommissionUsd\` hoặc chuyển về **Tier 0 \`$0.00\` Browser Flow Probe** / **Tier 1**.
- \`GEO_BLOCKED_VN\`: Mở liên kết \`/api/geo-bypass/redeem?token=...\` 1 lần để lưu \`sophia_geo_pass\`.
- \`publish_skipped_no_channel\`: Trạng thái bình thường khi chưa gắn kênh; tải MP4/WebCodecs hoặc dùng **Sao Chép Gói Viral 1 Chạm** tại \`/dashboard/approvals\`.
`,
};

export const SOP_02_ONBOARDING: RunbookContent = {
  id: 'sop-02',
  slug: 'onboarding',
  number: '02',
  titleEn: '02. KOL Persona, 12-Language Geo-Radar & /c/[slug] GEO Hub',
  titleVi: '02. KOL Persona, Radar 12 Ngôn Ngữ & GEO Hub /c/[slug]',
  summaryEn:
    'Configure niche-locked KOL Personas, 12 Global Native Buyer Languages (MiniMax Speech-02 Turbo language_boost + Geo-Traffic Language Radar), ZAi Deal Radar v2 3-tool Anchor Stack (6 Direct-Brand SaaS infrastructures, Brand Logos, D1 Dismiss/Undo), <4KB Coupon-Lock Micro-Bridge, /c/[slug] GEO Hub, and custom CNAME.',
  summaryVi:
    'Cấu hình KOL Persona khóa ngách, 12 Ngôn Ngữ Bản Địa Toàn Cầu (MiniMax Speech-02 Turbo language_boost + Geo-Traffic Language Radar), bộ 3 Anchor Stack từ ZAi Deal Radar v2 (6 hạ tầng Direct-Brand SaaS, Brand Logos, D1 Dismiss/Undo), Micro-Bridge <4KB, GEO Hub /c/[slug] và tên miền CNAME.',
  category: 'Studio Configuration',
  readTimeMinutes: 12,
  tags: [
    'personas',
    'geo-hub',
    'anchor-stack',
    '12-languages',
    'geo-traffic-radar',
    'voice-matching',
    'micro-bridge',
  ],
  author: 'Sophia Brand Operations',
  lastVerified: '2026-12-23',
  contentEn: `# 02. KOL Persona, 12-Language Geo-Radar & /c/[slug] GEO Hub

## 1. Objective
Configure a niche-locked, multi-lingual KOL Persona backed by **12 Global Native Buyer Languages**, a **ZAi Deal Radar v2** 3-tool Anchor Stack, and a high-converting **\`/c/[slug]\` GEO Hub** with **\`<4KB\` Coupon-Lock Micro-Bridge** attribution.

## 2. Pre-Flight Checklist
- Active workspace with \`FAL_KEY\` verified in \`/dashboard/settings?tab=apiKeys\`.
- Selected primary niche (\`saas_global\` or \`crypto_global\`) and 1–3 verified \`PRIORITY (85–100)\` SaaS offers from **ZAi Deal Radar v2**.

## 3. 12 Global Native Buyer Languages & Voice Matrix
Sophia supports **12 Global Native Buyer Languages** via \`MiniMax Speech-02 Turbo\` (\`language_boost\`) and optional ElevenLabs overrides:

| Language Group | Supported Locales | Voice & Casting Engine | Best Target Markets |
|---|---|---|---|
| **Tier-1 High-LTV Western** | \`en\`, \`de\`, \`fr\`, \`es\`, \`pt\` | \`MiniMax Speech-02 Turbo\` (\`language_boost\`) or gender-locked \`ElevenLabs-on-Fal\` | US, UK, CA, AU, DACH, FR, LATAM, BR |
| **High-Growth APAC** | \`vi\`, \`ja\`, \`ko\`, \`id\`, \`th\`, \`zh\` | \`MiniMax Speech-02 Turbo\` + gender-locked \`Kling AI Avatar v2\` / \`OmniHuman v2\` | JP, KR, SEA, TW/HK/SG diaspora |
| **MENA High-AOV** | \`ar\` | \`MiniMax Speech-02 Turbo\` (\`language_boost: ar\`) + RTL-safe caption layout | UAE, KSA, MENA B2B SaaS |

## 4. Exact Step-by-Step UI & Backend Execution
1. **Create & Niche-Lock Your KOL Persona:**
   - Open \`/[locale]/video-studio\` (Tab 1) and create a persona with a clean slug (e.g., \`alex-saas-ops\`).
   - Bind one primary niche (\`saas_global\` or \`crypto_global\`). Cross-niche mixing is blocked fail-closed by \`PERSONA_NICHE_MISMATCH\`.
   - **Gender-Locked Voice Matching (\`resolveMatchedConversationalVoiceId\`):** Explicit \`voice_id\` is honored 100%; otherwise Sophia auto-selects a natural gender-matched conversational voice while de-prioritizing overused stock voices (\`Sarah\` / \`George\`).
   - **Optional HeyGen Front-Facing UGC Casting:** When Tab 4 / HeyGen override is enabled, Sophia scans up to \`limit=50\` avatars favoring modern front-facing UGC creators.
2. **Use Live Geo-Traffic Language Radar:**
   - Monitor real buyer countries flowing from \`tracking_clicks.country\` inside Tab 1.
   - Click **1-Click Native Language Pivot** when non-English buyer traffic surges (e.g., \`BR -> pt\`, \`JP -> ja\`, \`DE -> de\`) to regenerate the script, TTS \`language_boost\`, and localized \`+32m/+64m\` publish window automatically.
3. **Pin Your 3-Tool SaaS Anchor Stack (ZAi Deal Radar v2):**
   - Pick up to **3 flagship \`PRIORITY (85–100)\` recurring SaaS offers** across **6 Direct-Brand SaaS infrastructures** with CSP-safe Brand Logos, Bear/Base/Bull EV math, and D1 Dismiss/Undo hygiene.
   - Each card routes through \`/api/track/[id]?cid=...\` (**\`<4KB\` CSP-clean Coupon-Lock Micro-Bridge**) and populates **\`PinnedCommentCopyCard\`** & **1-Click Copy Viral Pack**.
4. **Publish Public GEO Toolkit Hub (\`/c/[slug]\` & \`/c/[slug]/md\`):**
   - **Human Hub:** \`${getDefaultPublicOrigin()}/c/[slug]\` — mobile-first bio hub for Shorts/TikTok/Reels.
   - **AI Search Feed:** \`${getDefaultPublicOrigin()}/c/[slug]/md\` — clean Markdown feed for ChatGPT, Perplexity, and Google AI Overviews.
5. **Optional Custom Domain CNAME & White-Label Branding:**
   - Add DNS CNAME: \`studio\` -> \`${PRODUCTION_TECHNICAL_HOSTNAME}\`, register under \`/dashboard/admin/domains\`, and configure brand colors/logo/watermark at \`/settings/white-label\`.

## 5. Verification Proof
- \`GET ${getDefaultPublicOrigin()}/c/<your-slug>\` returns HTTP 200 with all 3 Anchor Stack cards and CSP-safe Brand Logos.
- \`GET ${getDefaultPublicOrigin()}/c/<your-slug>/md\` returns valid Markdown with \`/api/track/[id]\` links.

## 6. Failure Codes & Self-Serve Recovery
- \`PERSONA_NICHE_MISMATCH\`: Match Persona niche to campaign niche (\`saas_global\` or \`crypto_global\`).
- \`ELEVENLABS_VOICE_NOT_FOUND\`: Clear custom \`voice_id\` to fall back to \`MiniMax Speech-02 Turbo\` on \`FAL_KEY\`, or paste an active ElevenLabs Voice ID.
`,
  contentVi: `# 02. KOL Persona, Radar 12 Ngôn Ngữ & GEO Hub /c/[slug]

## 1. Mục Tiêu
Thiết lập KOL Persona khóa ngách chuẩn toàn cầu hỗ trợ **12 Ngôn Ngữ Bản Địa**, gắn bộ 3 Anchor Stack từ **ZAi Deal Radar v2** và xuất bản **GEO Hub \`/c/[slug]\`** tích hợp **\`<4KB\` Coupon-Lock Micro-Bridge**.

## 2. Checklist Tiền Kiểm (Pre-Flight)
- Workspace đã xác thực \`FAL_KEY\` tại \`/dashboard/settings?tab=apiKeys\`.
- Đã chốt 1 ngách chủ lực (\`saas_global\` hoặc \`crypto_global\`) và 1–3 kèo \`PRIORITY (85–100)\` trên **ZAi Deal Radar v2**.

## 3. Ma Trận 12 Ngôn Ngữ Bản Địa Toàn Cầu
Sophia hỗ trợ **12 Ngôn Ngữ Người Mua Bản Địa** qua \`MiniMax Speech-02 Turbo\` (\`language_boost\`) và tùy chọn ElevenLabs override:

| Nhóm Thị Trường | Mã Ngôn Ngữ Hỗ Trợ | Động Cơ Giọng Đọc & KOL | Thị Trường Mục Tiêu |
|---|---|---|---|
| **Phương Tây LTV Cao** | \`en\`, \`de\`, \`fr\`, \`es\`, \`pt\` | \`MiniMax Speech-02 Turbo\` (\`language_boost\`) hoặc \`ElevenLabs-trên-Fal\` khóa giới tính | Mỹ, Anh, Canada, Úc, Đức, Pháp, Mỹ Latin, Brazil |
| **Châu Á – Thái Bình Dương** | \`vi\`, \`ja\`, \`ko\`, \`id\`, \`th\`, \`zh\` | \`MiniMax Speech-02 Turbo\` + \`Kling AI Avatar v2\` / \`OmniHuman v2\` khóa giới tính | Nhật, Hàn, Đông Nam Á, cộng đồng Hoa ngữ |
| **Trung Đông AOV Cao** | \`ar\` | \`MiniMax Speech-02 Turbo\` (\`language_boost: ar\`) + bố cục phụ đề chuẩn | UAE, Ả Rập Xê Út, SaaS B2B MENA |

## 4. Quy Trình Thực Thi Từng Bước (UI & Backend)
1. **Tạo KOL Persona & Khóa Ngách:**
   - Mở \`/[locale]/video-studio\` (Tab 1) và tạo Persona với slug sạch (ví dụ: \`alex-saas-ops\`).
   - Khóa đúng 1 ngách (\`saas_global\` hoặc \`crypto_global\`). Trộn ngách sẽ bị chặn cứng bởi \`PERSONA_NICHE_MISMATCH\`.
   - **Tự Khớp Giọng Hội Thoại Theo Giới Tính (\`resolveMatchedConversationalVoiceId\`):** Giữ nguyên \`voice_id\` nếu bạn tự nhập; nếu để trống, hệ thống tự chọn giọng hội thoại đúng giới tính và hạ ưu tiên giọng stock quen mặt (\`Sarah\` / \`George\`).
   - **Casting HeyGen UGC Nhìn Thẳng (Tùy Chọn Tab 4):** Nếu dùng override HeyGen, Sophia quét tối đa \`limit=50\` avatar ưu tiên creator UGC nhìn thẳng.
2. **Dùng Live Geo-Traffic Language Radar:**
   - Theo dõi quốc gia người bấm thật từ \`tracking_clicks.country\` ngay trong Tab 1.
   - Bấm **Xoay Ngôn Ngữ Bản Địa 1 Chạm** khi lưu lượng quốc tế tăng (ví dụ \`BR -> pt\`, \`JP -> ja\`, \`DE -> de\`) để tự dịch kịch bản, bật \`language_boost\` và đổi khung giờ vàng \`+32m/+64m\`.
3. **Ghim Bộ 3 Công Cụ SaaS Anchor Stack (ZAi Deal Radar v2):**
   - Chọn tối đa **3 kèo \`PRIORITY (85–100)\`** từ **6 hạ tầng Direct-Brand SaaS** kèm Brand Logos chuẩn CSP, EV Bear/Base/Bull và nút D1 Dismiss/Undo.
   - Mỗi thẻ tự bọc link qua \`/api/track/[id]?cid=...\` (**\`<4KB\` Coupon-Lock Micro-Bridge**) và đổ vào **\`PinnedCommentCopyCard\`** & **Sao Chép Gói Viral 1 Chạm**.
4. **Xuất Bản GEO Toolkit Hub (\`/c/[slug]\` & \`/c/[slug]/md\`):**
   - **Trang người xem:** \`${getDefaultPublicOrigin()}/c/[slug]\` — trang Bio tối ưu di động cho Shorts/TikTok/Reels.
   - **Nguồn AI Search:** \`${getDefaultPublicOrigin()}/c/[slug]/md\` — bản Markdown cho ChatGPT, Perplexity và Google AI Overviews.
5. **Tên Miền Riêng (CNAME) & Nhận Diện Thương Hiệu (Tùy Chọn):**
   - Thêm CNAME \`studio\` -> \`${PRODUCTION_TECHNICAL_HOSTNAME}\`, đăng ký tại \`/dashboard/admin/domains\` và chỉnh màu/logo/watermark tại \`/settings/white-label\`.

## 5. Bằng Chứng Xác Minh (Verification Proof)
- \`GET ${getDefaultPublicOrigin()}/c/<slug-cua-ban>\` trả HTTP 200 với đủ 3 thẻ Anchor Stack và Brand Logos chuẩn CSP.
- \`GET ${getDefaultPublicOrigin()}/c/<slug-cua-ban>/md\` trả Markdown hợp lệ kèm link \`/api/track/[id]\`.

## 6. Mã Lỗi & Tự Phục Vụ
- \`PERSONA_NICHE_MISMATCH\`: Chỉnh ngách Persona trùng khớp với ngách chiến dịch (\`saas_global\` hoặc \`crypto_global\`).
- \`ELEVENLABS_VOICE_NOT_FOUND\`: Xóa \`voice_id\` tùy chỉnh để tự chuyển về \`MiniMax Speech-02 Turbo\` trên \`FAL_KEY\`, hoặc dán Voice ID hợp lệ.
`,
};

export const SOPS_01_TO_03: RunbookContent[] = [
  SOP_01_QUICKSTART,
  SOP_02_ONBOARDING,
  SOP_03_BYOK,
];
