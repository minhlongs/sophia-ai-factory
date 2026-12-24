/**
 * SOP 06: Self-Serve Creator & Operator 34-Code Backend & Viral Distribution Troubleshooting Playbook.
 * Layer: tree (Domain operations; imports only from @/seed)
 *
 * @module tree/handover/runbook/sop-06-troubleshooting
 */

import type { RunbookContent } from '@/seed/handover/handover-types';

export const SOP_06_TROUBLESHOOTING: RunbookContent = {
  id: 'sop-06',
  slug: 'troubleshooting',
  number: '06',
  titleEn: '06. Self-Serve Creator & Backend Troubleshooting Playbook (37 Codes)',
  titleVi: '06. Xử Lý 37 Mã Lỗi BE, ZAi Sentinel & Viral Distribution Tự Phục Vụ',
  summaryEn:
    'Exact self-serve fixes for 37 backend pre-render, Miếu Toán, Capital Ladder, 1-Key FAL_KEY, TRIAD-1 failover, ZAi Safety Shield v3 (95.5%), 24/7 Sentinel alarms, ZAi Marketing Kit evidence gates, BYOS R2, TikTok 0–200 view restriction, Tab 3 Clipper STT/SSRF, WebView Coupon-Lock attribution drop, and dead-hook auto-demotion states.',
  summaryVi:
    'Cẩm nang xử lý chính xác 37 mã lỗi BE tiền kiểm, Miếu Toán, Thang Vốn 72h, 1-Key FAL_KEY, failover TRIAD-1, ZAi Safety Shield v3 (95.5%), cảnh báo Sentinel 24/7, cổng bằng chứng ZAi Marketing Kit, BYOS R2, bóp tương tác TikTok 0–200 view, Tab 3 Clipper STT/SSRF, tụt attribution WebView và tự hạ bậc hook chết.',
  category: 'Incident Response',
  readTimeMinutes: 25,
  tags: [
    'troubleshooting',
    'errors',
    'pre-render',
    'mieu-toan',
    'compliance',
    'zai-radar',
    'byok',
    'video-studio',
    'tiktok-is-aigc',
    'auto-clipper',
    'micro-bridge',
    'hook-vault',
  ],
  author: 'Sophia Site Reliability',
  lastVerified: '2026-12-23',
  contentEn: `# 06. Self-Serve Creator & Backend Troubleshooting Playbook (37 Codes)

> **Zero-Spend Safety Guarantee:** Codes **#1–#8** below are \`$0.00\` deterministic backend pre-render gates. When any of them triggers, Sophia halts BEFORE calling \`fal.ai\`, \`WaveSpeedAI\`, or \`Replicate\` — **$0.00 is deducted from your BYOK wallet**.

## 1. Pre-Render \`$0.00\` Backend Gate Codes (1–8)
1. **\`MISSING_CREATOR_AFFILIATE_CODE\`** *(Most Common First-Run Alert)*: Displays \`"A creator-owned BYOK affiliateCode is required for live campaigns (creator-direct settlement)"\` (\`niche-video-service.ts\`). Triggered when **Affiliate Code** in \`/video-studio\` is left blank or set to \`sophia_partner\`. **$0.00 spent on \`fal.ai\`.** Fix: copy your own partner code from your affiliate URL (see SOP 08 9-network table, e.g. \`ig8a7pwo482m\` or \`alex99\`) and paste it into **Affiliate Code**, then retry.
2. **\`MIEU_TOAN_RED_NO_GO\`** (\`BREAK_EVEN_VIEWS_EXCEEDS_5000\` / \`SCORE_BELOW_MINIMUM_55\` / \`MOCK_OFFER_FORBIDDEN\`): The \`$0.00\` Miếu Toán ROI gate rejected the campaign because \`V_BE > 5,000\`, Ngũ Sự score \`< 55\`, or mock offer ID. Fix: enter honest \`estimatedCommissionUsd\` (or \`productPriceUsd\` for \`%\` terms), drop to **Tier 0 \`$0.00\` Browser Flow Probe** or **Tier 1 (\`~$0.28\`)**, or pick a \`PRIORITY (85–100)\` offer from ZAi Deal Radar v2.
3. **\`BUDGET_CAP_EXCEEDED\`**: \`maxRenderCostCents\` exceeded \`> 2500\` cents (\`$25.00\`) or your vertical pilot cap is exhausted. Fix: lower \`maxRenderCostCents\` to \`<= 2500\` (e.g., \`150\` = \`$1.50\`) or raise your vertical pilot cap in \`/dashboard/settings\`.
4. **\`KILL_SWITCH_ACTIVE_OR_UNKNOWN\`**: Workspace emergency kill switch is engaged or unreadable, blocking all live dispatches fail-closed. Fix: open the **Gate 1 Readiness Card** in \`/video-studio\` and click **1-Click Unlock Kill Switch**.
5. **\`TIER_1_5_HYBRID_72H_CAP_REACHED\` / \`TIER_1_PROBE_72H_CAP_REACHED\`**: Tác Chiến Capital Ladder caps unvalidated niches at **max \`3\` probe videos per \`72h\`**. Unlocks automatically once the niche records **\`>= 15\` clicks**, **\`>= 2\` trial leads**, or **\`>= 1\` conversion** via \`/api/track/[id]\` / S2S postback, or after the 72h window rolls over.
6. **\`SINGAPORE_MAS_PSN08_RETAIL_BAN\`**: Triggered when \`niche = crypto_global\` and \`targetJurisdiction = SG\` (Singapore MAS Notice PSN08). Fix: switch \`targetJurisdiction\` to \`US\`, \`EU\`, or \`JP\`, or switch niche to \`saas_global\`.
7. **\`BROLL_KEY_OUTSIDE_TENANT_SCOPE\`**: Custom B-Roll R2 object key is outside your workspace tenant prefix (\`niche-video-dispatch-core.ts\`). Fix: select a B-Roll asset uploaded inside your own workspace or clear the custom B-Roll key field.
8. **\`ALL_PROVIDERS_FAILED\`**: Every configured cloud in the \`TRIAD-1\` router (\`fal-ai\` → \`wavespeed\` → \`replicate\`) failed (\`unified-video-router.ts\`; zero keys returns \`BYOK_KEY_MISSING\`). Fix: verify \`FAL_KEY\` balance at \`fal.ai/dashboard/billing\`, add backup \`WaveSpeedAI\` or \`Replicate\` at \`/dashboard/settings?tab=apiKeys\`, and retry.

## 2. Self-Serve Creator Error Codes (9–18)
9. **\`ELEVENLABS_VOICE_NOT_FOUND\`**: Configured \`voice_id\` does not exist or belongs to another account. Clear custom \`voice_id\` to use \`MiniMax Speech-02 Turbo\` on \`FAL_KEY\` or paste a valid ElevenLabs Voice ID.
10. **\`HEYGEN_AVATAR_INVALID\`**: \`avatar_id\` is inactive or lacks API access on your HeyGen plan. Switch to Tab 1 1-Key Chinese KOL (\`Kling AI Avatar v2\`) or save a valid API-enabled Avatar ID in \`/dashboard/settings?tab=apiKeys\`.
11. **\`FAL_COMPOSE_ERROR\`**: Upstream \`fal-ai/ffmpeg-api/compose\` rejected a missing/expired clip or insufficient fal.ai balance. Top up \`fal.ai\` credits and retry in \`/video-studio\`.
12. **\`VIETNAM_PROMOTIONAL_BAN\`**: Triggered when \`niche = crypto_global\` and \`targetJurisdiction = VN\` (Decree 52/2024/ND-CP). **Audience compliance rule, NOT a VN IP block.** Switch to \`saas_global\` OR set \`targetJurisdiction\` to \`US\`, \`EU\`, or \`JP\`.
13. **\`JURISDICTION_UNASSESSED_OR_BLOCKED\`**: Triggered when \`crypto_global\` is left on \`GLOBAL\`. Explicitly choose \`US\`, \`EU\`, or \`JP\`, or switch to \`saas_global\`.
14. **\`PROHIBITED_FINANCIAL_CLAIM\`**: Script contains banned guaranteed-return phrasing. Rewrite around verified workflow benefits and Proof Cards.
15. **\`PERSONA_NICHE_MISMATCH\`**: Selected KOL Persona is locked to a different niche than the campaign. Pick a matching Persona in \`/video-studio\`.
16. **\`APPROVAL_HASH_DRIFT\`**: Caption, link, or video payload changed after CEO SHA-256 approval. Re-approve at \`/dashboard/approvals\` or via \`@Sophia_Bbot\`.
17. **\`GEO_BLOCKED_VN\`**: Vietnam Edge Geo-Block is enabled and your dynamic VN IP is not allowlisted. Open your issued \`/api/geo-bypass/redeem?token=...\` link once on that browser to store \`sophia_geo_pass\`.
18. **\`YOUTUBE_OAUTH_EXPIRED\`**: Google OAuth refresh token expired or was revoked. Reconnect YouTube under \`/dashboard/settings?tab=connections\`.

## 3. Attribution, Storage, Delivery & ZAi Radar Codes (19–30)
19. **\`S2S_SIGNATURE_MISMATCH\`**: Affiliate network webhook HMAC secret does not match Sophia. Verify the exact signing secret for \`/api/postback/{network}\` and replay the test event.
20. **Circuit Breaker \`OPEN\` / D1 & Auth (\`INVALID_ORIGIN\`)**: Save a valid BYOK key in \`/dashboard/settings?tab=apiKeys\` (resets circuit to \`CLOSED\`); ensure custom domains are in \`CANONICAL_TRUSTED_ORIGINS\`; \`withD1Retry()\` handles transient \`SQLITE_BUSY\` 3x automatically.
21. **\`PROVIDER_VIDEO_URL_EXPIRED\`**: Default \`v3.fal.media\` links stay live ~7 days. Auto-publish immediately, click **Direct Download MP4** within 7 days, or enable free 10 GB **Cloudflare R2 (BYOS)** at \`/dashboard/settings?tab=storage\`.
22. **\`BYOS_R2_ENDPOINT_OR_CORS_INVALID\`**: Confirm S3 Endpoint matches \`https://<ACCOUNT_ID>.r2.cloudflarestorage.com\`, bucket name is exact, token has **Object Read & Write**, and \`Public Base URL\` is enabled.
23. **\`SOCIAL_RELAY_AUTH_OR_WEBHOOK_ERROR\`**: Social Relay returned HTTP 401/403/5xx. Re-verify API key/profile ID in \`/dashboard/settings?tab=connections\` or confirm your webhook validates \`X-Sophia-Signature\`.
24. **\`YOUTUBE_QUOTA_EXCEEDED\`**: Shared YouTube quota reached its daily cap. Configure personal **Google Cloud YouTube OAuth (\`youtube_oauth\` BYOK)** with redirect URI \`https://aff.mekongmind.com/api/oauth/youtube/callback\` for 10,000 free daily quota units (= 6 Shorts/day).
25. **\`FAL_SUBMIT_HTTP_403\`**: Exhausted \`fal.ai\` wallet balance when submitting Veo 3.1 Fast I2V or \`Flux Dev\` jobs. Top up \`$5–$10\` at \`fal.ai/dashboard/billing\` and click **Resume / Approve**.
26. **\`publish_skipped_no_channel\`**: Expected non-error state when no YouTube OAuth or Social Relay is connected. Your run stays \`rendered\` with instant 30fps MP4, 60fps WebCodecs Master, and **1-Click Copy Viral Pack** in \`/dashboard/approvals\`.
27. **\`ZAI_ROBOTS_DISALLOWED\`**: Target SaaS domain disallows automated probing in \`robots.txt\`. Pick a pre-audited \`PRIORITY\` catalog offer or verify the vendor portal manually.
28. **\`ZAI_PASSIVE_ANTIBOT_STOP\`**: Live BYOK Domain Probe hit a Cloudflare challenge/CAPTCHA and stopped passively. Open the partner page in your browser and enter verified terms into \`/video-studio\`.
29. **\`ZAI_HARD_REJECT_COOKIE_SHORTER_THAN_TRIAL\`**: Affiliate cookie window is shorter than its free trial, causing clawbacks. Pick a \`PRIORITY (85–100)\` offer where cookie >= trial duration.
30. **\`FAL_INSUFFICIENT_BALANCE\` & \`Kling Avatar v2\` → \`OmniHuman v2\` Failover**: Pay-As-You-Go \`fal.ai\` wallet reached \`$0\` (expected with Auto-Topup OFF). Top up \`$10\` at \`https://fal.ai/dashboard/billing\` and click **Resume / Approve**; on Kling queue congestion, Sophia fails over automatically to \`OmniHuman v2\` on the same \`FAL_KEY\`.

## 4. Wave-9/10/11 Viral Distribution, Auto-Clipper & Closed-Loop Attribution Codes (31–34)
| # | Incident Code | Root Cause | Exact Self-Serve Recovery |
|---|---|---|---|
| 31 | **\`TIKTOK_ZERO_200_VIEW_RESTRICTION\`** | TikTok throttled reach due to missing AI disclosure, char-0 \`#ad\` CTR drop, raw affiliate URL in caption, dead \`["ad","affiliate"]\`-only hashtags, or rapid burst posting | Enable **\`post_info.is_aigc: true\`** (and YouTube \`containsSyntheticMedia: true\` / IG \`share_to_feed: true\`), use **Hook-First FTC \`#ad\`**, zero raw URLs (Save-Bait + Bio/Pinned Comment), Tri-Modal Niche SEO hashtags, pass **Viral Readiness Gate \`>= 80/100\`** (\`<= 0.3s\` silent tail), and respect **\`>= 4h\` channel cooldown** (\`+32m/+64m\` stagger) |
| 32 | **\`CLIPPER_STT_OR_SSRF_REJECTED\`** | Tab 3 16:9→9:16 Auto-Clipper failed auto-STT (\`fal-ai/wizper\` / \`fal-ai/any-llm\`) due to low \`FAL_KEY\` balance OR rejected a non-public/private-IP MP4 URL under SSRF guard | Verify \`FAL_KEY\` balance at \`fal.ai/dashboard/billing\`; ensure source MP4 is a **public HTTPS URL** (never \`localhost\`, \`127.0.0.1\`, RFC1918, or metadata IPs), then re-run **3-Regime Hysteresis (\`8%\` deadzone / \`35%\` hard-cut)** reframe |
| 33 | **\`WEBVIEW_ATTRIBUTION_DROP\`** | TikTok/Instagram/Facebook in-app WebViews strip third-party cookies or users switch devices before checkout | Route all Bio & Pinned Comment links through **\`/api/track/[id]\`** to trigger the **\`<4KB\` CSP-clean Coupon-Lock Micro-Bridge** AND pair every campaign with a **Vanity Coupon** double-tracking code in Tab 1 Field #14 |
| 34 | **\`DEAD_HOOK_AUTO_DEMOTED\`** | \`persona_hook_vault\` automatically demoted a hook after hitting **\`>= 30 clicks, 0 conversions\`** (capital-protection guard) | Expected non-fatal guard. Open Tab 3 **3-in-1 Multi-Hook Batch Matrix** to test **3 fresh \`2.8s\` hooks** on 1 shared B-Roll body (**\`38%–55%\` savings**) or use **Live Geo-Traffic Language Radar** to pivot to a higher-converting native language |

## 5. ZAi Safety Shield v3, Sentinel 24/7 & ZAi Marketing Kit Codes (35–37)
| # | Incident Code | Root Cause | Exact Self-Serve Recovery |
|---|---|---|---|
| 35 | **\`ZAI_SENTINEL_CRITICAL_TERMS_DRIFT\`** | \`zai sentinel sweep --json\` detected that the SaaS vendor silently cut commission \`%\` or shortened the affiliate cookie window below the free-trial duration | Pause outbound traffic immediately, audit the live partner portal terms, and pivot your active tracking link to a verified \`PRIORITY\` Direct-Brand deal before resuming spend |
| 36 | **\`ZAI_SENTINEL_SHAVING_OR_BROKEN_TRACKING\`** | 1-sided binomial tail **\`p < 0.002\`** triggered across **\`>= 100\` BOFU clicks** with zero attributed conversions (possible cross-subdomain cookie drop or shaving) | Verify the \`www -> app\` cross-subdomain tracking script and require **partner-bound vanity coupon** attribution before sending any additional traffic |
| 37 | **\`MKT_UNVERIFIED_OR_HYPE_CLAIM_BLOCKED\`** | \`zai mkt copy\` / \`sophia_execute_marketing_campaign\` blocked an unverified price/trial figure or manipulative hype phrase at **\`$0.00\` render spend** | Bind every numeric price, trial, and commission claim to a verified SQLite **\`evidence_id\` SHA-256** from \`zai mkt competitor\` / \`zai mkt brand\`, then re-run copy verification |
`,
  contentVi: `# 06. Xử Lý 37 Mã Lỗi BE, ZAi Sentinel & Viral Distribution Tự Phục Vụ

> **Cam Kết An Toàn \`$0.00\`:** Các mã **#1–#8** dưới đây là cổng tiền kiểm xác định ở tầng BE. Khi hệ thống chặn ở bất kỳ mã nào trong nhóm này, lệnh dừng TRƯỚC khi gọi \`fal.ai\`, \`WaveSpeedAI\` hay \`Replicate\` — **ví BYOK của bạn tốn đúng \`$0.00\`**.

## 1. Nhóm Mã Tiền Kiểm BE \`$0.00\` Trước Khi Dựng Video (1–8)
1. **\`MISSING_CREATOR_AFFILIATE_CODE\`** *(Lỗi Phổ Biến Nhất Khi Bấm Lần Đầu)*: Báo đỏ \`"A creator-owned BYOK affiliateCode is required for live campaigns (creator-direct settlement)"\` (\`niche-video-service.ts\`). Xảy ra khi ô **Mã Tiếp Thị (Affiliate Code)** tại \`/video-studio\` bị để trống hoặc giữ mặc định \`sophia_partner\`. **Tốn \`$0.00\` trên \`fal.ai\`.** Cách sửa: tách mã đối tác chính chủ từ link affiliate (xem bảng 9 mạng tại SOP 08, ví dụ \`ig8a7pwo482m\` hoặc \`alex99\`), dán vào ô **Mã Tiếp Thị** rồi thử lại.
2. **\`MIEU_TOAN_RED_NO_GO\`** (\`BREAK_EVEN_VIEWS_EXCEEDS_5000\` / \`SCORE_BELOW_MINIMUM_55\` / \`MOCK_OFFER_FORBIDDEN\`): Cổng Miếu Toán \`$0.00\` từ chối vì \`V_BE > 5,000\`, điểm Ngũ Sự \`< 55\`, hoặc mã offer giả lập. Cách sửa: nhập đúng \`estimatedCommissionUsd\` (hoặc \`productPriceUsd\` khi dùng \`%\`), chuyển về **Tier 0 \`$0.00\` Browser Flow Probe** hoặc **Tier 1 (\`~$0.28\`)**, hoặc chọn kèo \`PRIORITY (85–100)\` trên ZAi Deal Radar v2.
3. **\`BUDGET_CAP_EXCEEDED\`**: \`maxRenderCostCents\` vượt \`> 2500\` cents (\`$25.00\`) hoặc hạn mức pilot ngách đã hết. Cách sửa: hạ \`maxRenderCostCents\` xuống \`<= 2500\` (ví dụ \`150\` = \`$1.50\`) hoặc nâng trần pilot tại \`/dashboard/settings\`.
4. **\`KILL_SWITCH_ACTIVE_OR_UNKNOWN\`**: Công tắc khẩn cấp workspace đang bật hoặc không đọc được trạng thái. Cách sửa: mở **Thẻ Gate 1 Readiness** trong \`/video-studio\` và bấm **Mở Khóa Kill Switch 1 Chạm**.
5. **\`TIER_1_5_HYBRID_72H_CAP_REACHED\` / \`TIER_1_PROBE_72H_CAP_REACHED\`**: Thang Vốn Tác Chiến giới hạn tối đa **\`3\` video Probe mỗi \`72 giờ\`** cho ngách chưa kiểm chứng. Tự mở khóa ngay khi ngách đạt **\`>= 15\` click**, **\`>= 2\` trial lead**, hoặc **\`>= 1\` chuyển đổi** qua \`/api/track/[id]\` / S2S, hoặc sau khi hết cửa sổ 72h.
6. **\`SINGAPORE_MAS_PSN08_RETAIL_BAN\`**: Xảy ra khi chọn \`crypto_global\` với thị trường \`SG\` (MAS Notice PSN08). Cách sửa: đổi \`targetJurisdiction\` sang \`US\`, \`EU\` hoặc \`JP\`, hoặc chuyển sang \`saas_global\`.
7. **\`BROLL_KEY_OUTSIDE_TENANT_SCOPE\`**: Khóa file B-Roll trên R2 nằm ngoài prefix tenant của workspace (\`niche-video-dispatch-core.ts\`). Cách sửa: chọn file tải lên trong đúng workspace hiện tại hoặc xóa trống ô B-Roll.
8. **\`ALL_PROVIDERS_FAILED\`**: Toàn bộ đám mây trong \`TRIAD-1\` (\`fal-ai\` → \`wavespeed\` → \`replicate\`) đều lỗi (\`unified-video-router.ts\`; chưa lưu khóa nào trả \`BYOK_KEY_MISSING\`). Cách sửa: kiểm tra số dư \`FAL_KEY\` tại \`fal.ai/dashboard/billing\`, thêm khóa dự phòng \`WaveSpeedAI\` hoặc \`Replicate\` tại \`/dashboard/settings?tab=apiKeys\` rồi thử lại.

## 2. Nhóm Mã Lỗi Tự Phục Vụ Của Creator (9–18)
9. **\`ELEVENLABS_VOICE_NOT_FOUND\`**: \`voice_id\` không tồn tại hoặc thuộc tài khoản khác. Xóa \`voice_id\` tùy chỉnh để dùng \`MiniMax Speech-02 Turbo\` trên \`FAL_KEY\` hoặc dán Voice ID hợp lệ.
10. **\`HEYGEN_AVATAR_INVALID\`**: \`avatar_id\` hết hiệu lực hoặc gói HeyGen không mở API. Chuyển sang Tab 1 1-Key KOL Trung Quốc (\`Kling AI Avatar v2\`) hoặc cập nhật Avatar ID hợp lệ tại \`/dashboard/settings?tab=apiKeys\`.
11. **\`FAL_COMPOSE_ERROR\`**: \`fal-ai/ffmpeg-api/compose\` báo lỗi do hết số dư \`fal.ai\` hoặc clip đầu vào hết hạn. Nạp thêm số dư \`fal.ai\` và chạy lại tại \`/video-studio\`.
12. **\`VIETNAM_PROMOTIONAL_BAN\`**: Xảy ra khi chọn \`crypto_global\` với thị trường \`VN\` (Nghị định 52/2024/NĐ-CP). **Đây là luật thị trường khán giả, KHÔNG phải chặn IP Việt Nam.** Đổi sang \`saas_global\` HOẶC chọn \`targetJurisdiction\` là \`US\`, \`EU\` hoặc \`JP\`.
13. **\`JURISDICTION_UNASSESSED_OR_BLOCKED\`**: Xảy ra khi chạy \`crypto_global\` mà để \`GLOBAL\`. Chọn rõ \`US\`, \`EU\`, \`JP\` hoặc chuyển sang \`saas_global\`.
14. **\`PROHIBITED_FINANCIAL_CLAIM\`**: Kịch bản chứa cụm từ cam kết lợi nhuận cấm. Sửa hook tập trung vào tính năng thực tế và Proof Cards.
15. **\`PERSONA_NICHE_MISMATCH\`**: KOL Persona khóa ngách khác chiến dịch. Chọn Persona cùng ngách tại \`/video-studio\`.
16. **\`APPROVAL_HASH_DRIFT\`**: Nội dung video/caption/link bị sửa sau khi duyệt SHA-256. Duyệt lại 1 chạm tại \`/dashboard/approvals\` hoặc \`@Sophia_Bbot\`.
17. **\`GEO_BLOCKED_VN\`**: Cổng chặn IP Việt Nam đang bật và IP động chưa được cấp phép. Mở liên kết \`/api/geo-bypass/redeem?token=...\` 1 lần để lưu \`sophia_geo_pass\`.
18. **\`YOUTUBE_OAUTH_EXPIRED\`**: Token YouTube hết hạn hoặc bị thu hồi. Kết nối lại kênh tại \`/dashboard/settings?tab=connections\`.

## 3. Nhóm Đối Soát S2S, Lưu Trữ BYOS, Phân Phối & ZAi Radar (19–30)
19. **\`S2S_SIGNATURE_MISMATCH\`**: Khóa bí mật HMAC giữa mạng Affiliate và Sophia không khớp. Kiểm tra secret cho \`/api/postback/{network}\` và gửi lại webhook test.
20. **Circuit Breaker \`OPEN\` / D1 & Auth (\`INVALID_ORIGIN\`)**: Lưu lại khóa BYOK hợp lệ tại \`/dashboard/settings?tab=apiKeys\` (tự hồi về \`CLOSED\`); kiểm tra tên miền trong \`CANONICAL_TRUSTED_ORIGINS\`; \`withD1Retry()\` tự thử lại \`SQLITE_BUSY\` 3 lần.
21. **\`PROVIDER_VIDEO_URL_EXPIRED\`**: Link CDN \`v3.fal.media\` sống ~7 ngày. Tự đăng ngay, tải MP4 trong 7 ngày, hoặc bật **Cloudflare R2 (BYOS) 10 GB miễn phí** tại \`/dashboard/settings?tab=storage\`.
22. **\`BYOS_R2_ENDPOINT_OR_CORS_INVALID\`**: Kiểm tra S3 Endpoint \`https://<ACCOUNT_ID>.r2.cloudflarestorage.com\`, tên bucket, quyền token **Object Read & Write**, và bật \`Public Base URL\`.
23. **\`SOCIAL_RELAY_AUTH_OR_WEBHOOK_ERROR\`**: Social Relay trả lỗi 401/403/5xx. Kiểm tra khóa API/Profile ID tại \`/dashboard/settings?tab=connections\` hoặc xác nhận webhook nhận chữ ký \`X-Sophia-Signature\`.
24. **\`YOUTUBE_QUOTA_EXCEEDED\`**: Chạm trần quota YouTube dùng chung. Gắn **Google Cloud YouTube OAuth App riêng (\`youtube_oauth\` BYOK)** với Redirect URI \`https://aff.mekongmind.com/api/oauth/youtube/callback\` để nhận 10.000 quota miễn phí/ngày.
25. **\`FAL_SUBMIT_HTTP_403\`**: Ví \`fal.ai\` hết tiền khi gửi lệnh Veo 3.1 Fast I2V hoặc \`Flux Dev\`. Nạp \`$5–$10\` tại \`fal.ai/dashboard/billing\` rồi bấm **Tiếp tục / Duyệt**.
26. **\`publish_skipped_no_channel\`**: Trạng thái bình thường khi chưa gắn YouTube/Social Relay. Chiến dịch giữ trạng thái \`rendered\` để tải ngay MP4 30fps, xuất WebCodecs Master 60fps và dùng **Sao Chép Gói Viral 1 Chạm** tại \`/dashboard/approvals\`.
27. **\`ZAI_ROBOTS_DISALLOWED\`**: Tên miền SaaS chặn quét trong \`robots.txt\`. Chọn kèo đã kiểm chứng trong danh mục \`PRIORITY\` hoặc tự kiểm tra trang đối tác.
28. **\`ZAI_PASSIVE_ANTIBOT_STOP\`**: Probe gặp thử thách Cloudflare/CAPTCHA và tự dừng thụ động. Mở trang đối tác trên trình duyệt rồi nhập thông số xác thực vào \`/video-studio\`.
29. **\`ZAI_HARD_REJECT_COOKIE_SHORTER_THAN_TRIAL\`**: Thời hạn cookie affiliate ngắn hơn thời gian dùng thử miễn phí gây mất hoa hồng. Đổi sang kèo \`PRIORITY (85–100)\` có cookie >= thời gian trial.
30. **\`FAL_INSUFFICIENT_BALANCE\` & Failover \`Kling Avatar v2\` → \`OmniHuman v2\`**: Ví \`fal.ai\` chạm \`$0\` (khi tắt Auto-Topup). Nạp \`$10\` tại \`https://fal.ai/dashboard/billing\` và bấm **Tiếp tục / Duyệt**; khi hàng đợi Kling bận, hệ thống tự chuyển sang \`OmniHuman v2\` trên cùng \`FAL_KEY\`.

## 4. Nhóm Lỗi Phân Phối Viral, Auto-Clipper & Đối Soát Khép Kín Wave-9/10/11 (31–34)
| # | Mã Sự Cố | Nguyên Nhân Gốc | Cách Tự Khắc Phục Chính Xác |
|---|---|---|---|
| 31 | **\`TIKTOK_ZERO_200_VIEW_RESTRICTION\`** | TikTok bóp phân phối 0–200 view do thiếu cờ AI, đặt \`#ad\` ngay ký tự 0 gây tụt CTR, dán URL affiliate thô trong caption, dùng bộ hashtag chết \`["ad","affiliate"]\`, hoặc đăng dồn dập | Bật **\`post_info.is_aigc: true\`** (cùng YouTube \`containsSyntheticMedia: true\` / IG \`share_to_feed: true\`), dùng **Hook-First FTC \`#ad\`**, cấm dán URL thô (dùng Save-Bait + Bio/Bình luận ghim), Hashtag SEO Ngách 3 Lớp, đạt **Cổng Sẵn Sàng Viral \`>= 80/100\`** (đuôi im lặng \`<= 0.3s\`) và giữ **giãn cách kênh \`>= 4h\`** (lệch pha \`+32m/+64m\`) |
| 32 | **\`CLIPPER_STT_OR_SSRF_REJECTED\`** | Tab 3 Auto-Clipper 16:9→9:16 lỗi tự chép lời (\`fal-ai/wizper\` / \`fal-ai/any-llm\`) do cạn số dư \`FAL_KEY\` HOẶC URL MP4 bị cổng SSRF từ chối | Kiểm tra số dư \`FAL_KEY\` tại \`fal.ai/dashboard/billing\`; đảm bảo nguồn MP4 là **URL HTTPS công khai** (tuyệt đối không dùng \`localhost\`, \`127.0.0.1\`, dải IP nội bộ RFC1918 hay IP metadata), sau đó chạy lại cắt khung **3-Regime Hysteresis (\`8%\` vùng chết / \`35%\` cắt cảnh cứng)** |
| 33 | **\`WEBVIEW_ATTRIBUTION_DROP\`** | Trình duyệt trong ứng dụng TikTok/IG/FB xóa cookie bên thứ ba hoặc người mua đổi thiết bị trước khi thanh toán | Bọc toàn bộ link Bio & Bình luận ghim qua **\`/api/track/[id]\`** để kích hoạt **\`<4KB\` Coupon-Lock Micro-Bridge** chuẩn CSP VÀ gắn kèm **mã giảm giá Vanity Coupon** theo dõi kép tại Tab 1 Trường #14 |
| 34 | **\`DEAD_HOOK_AUTO_DEMOTED\`** | \`persona_hook_vault\` tự động hạ bậc hook khi chạm ngưỡng **\`>= 30 clicks, 0 conversions\`** (cơ chế bảo vệ vốn) | Cảnh báo bảo vệ vốn bình thường. Mở Tab 3 **Ma Trận 3-in-1 Multi-Hook** để thử **3 hook \`2.8s\` mới** trên 1 thân B-Roll dùng chung (**tiết kiệm \`38%–55%\`**) hoặc dùng **Live Geo-Traffic Language Radar** xoay sang ngôn ngữ bản địa có tỷ lệ chuyển đổi cao hơn |

## 5. Nhóm Mã Lỗi ZAi Safety Shield v3, Sentinel 24/7 & ZAi Marketing Kit (35–37)
| # | Mã Sự Cố | Nguyên Nhân Gốc | Cách Tự Khắc Phục Chính Xác |
|---|---|---|---|
| 35 | **\`ZAI_SENTINEL_CRITICAL_TERMS_DRIFT\`** | \`zai sentinel sweep --json\` phát hiện hãng SaaS âm thầm cắt \`%\` hoa hồng hoặc rút ngắn thời hạn cookie ngắn hơn thời gian dùng thử miễn phí | Tạm dừng traffic đầu ra ngay lập tức, kiểm tra lại điều khoản trực tiếp trên cổng đối tác và xoay link tracking sang kèo Direct-Brand \`PRIORITY\` đã xác thực trước khi chạy tiếp |
| 36 | **\`ZAI_SENTINEL_SHAVING_OR_BROKEN_TRACKING\`** | Kiểm định nhị thức một phía **\`p < 0.002\`** trên **\`>= 100\` click BOFU** nhưng ghi nhận 0 chuyển đổi (nghi vấn rơi cookie liên tên miền phụ hoặc cắt đơn) | Kiểm tra script tracking liên tên miền phụ \`www -> app\` và yêu cầu gắn **mã giảm giá Vanity Coupon định danh đối tác** trước khi tiếp tục đốt thêm traffic |
| 37 | **\`MKT_UNVERIFIED_OR_HYPE_CLAIM_BLOCKED\`** | \`zai mkt copy\` / \`sophia_execute_marketing_campaign\` chặn một con số giá/trial chưa xác thực hoặc cụm từ thổi phồng ở mức **\`$0.00\` chi phí render** | Gắn mọi con số giá, dùng thử và hoa hồng vào **\`evidence_id\` SHA-256** đã xác thực trong SQLite từ \`zai mkt competitor\` / \`zai mkt brand\`, sau đó chạy lại bước kiểm định copy |
`,
};
