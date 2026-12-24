/**
 * SOP 07 and 08: Security & Multi-Jurisdiction Compliance Matrix, S2S Attribution Ledger & R2/D1 Recovery.
 * Layer: tree (Domain operations; imports only from @/seed)
 *
 * @module tree/handover/runbook/sop-07-to-08
 */

import type { RunbookContent } from '@/seed/handover/handover-types';
import { getDefaultPublicOrigin } from '@/seed/domain';

export const SOPS_07_TO_08: RunbookContent[] = [
  {
    id: 'sop-07',
    slug: 'security',
    number: '07',
    titleEn: '07. Security, RBAC, Synthetic Media & Multi-Jurisdiction Compliance Matrix',
    titleVi: '07. Bảo Mật, RBAC, Nhãn AI & Ma Trận Pháp Lý Đa Quốc Gia',
    summaryEn:
      'Tenant isolation, 5-tier RBAC, AES-256-GCM secret scrubbing, Tab 3 Clipper SSRF guard, CSP-safe Brand Logos & <4KB Coupon-Lock Micro-Bridge, TikTok is_aigc / YouTube containsSyntheticMedia / Hook-First FTC #ad compliance, and fail-closed Multi-Jurisdiction Ad Compliance.',
    summaryVi:
      'Cách ly dữ liệu tenant, phân quyền 5 cấp RBAC, mã hóa AES-256-GCM, khiên SSRF cho Tab 3 Clipper, Brand Logos & Micro-Bridge <4KB chuẩn CSP, tuân thủ TikTok is_aigc / YouTube containsSyntheticMedia / Hook-First FTC #ad và Ma trận Pháp lý Đa Quốc Gia.',
    category: 'Security & Compliance',
    readTimeMinutes: 15,
    tags: [
      'security',
      'rbac',
      'compliance',
      'jurisdiction',
      'ftc',
      'mica',
      'ssrf',
      'synthetic-media',
    ],
    author: 'Sophia Security Team',
    lastVerified: '2026-12-23',
    contentEn: `# 07. Security, RBAC, Synthetic Media & Multi-Jurisdiction Compliance Matrix

## 1. Objective
Enforce zero-trust tenant isolation, cryptographic BYOK protection, SSRF/CSP hardening across all 4 \`/video-studio\` tabs, and fail-closed legal & synthetic-media compliance globally.

## 2. Core Security Foundations
- **Strict Tenant Isolation:** Every D1 query and mutation enforces \`org_id\` or \`user_id\` scoping at SQL level (including ZAi Deal Radar v2 D1 Dismiss/Undo rows and \`persona_hook_vault\`).
- **Zero-Retention Secret Scrubbing:** Primary 1-Key \`FAL_KEY\`, optional failover/override keys (\`WaveSpeedAI\`, \`Replicate\`, \`OpenRouter\`, \`ElevenLabs\`, \`HeyGen\`), Bearer tokens, and HMAC secrets are AES-256-GCM encrypted in D1 and scrubbed from logs, telemetry, and Sentry events.
- **5-Tier RBAC:** \`owner\` (billing & custody), \`admin\` (team, providers, geo-passes), \`creator\` (Video Studio & personas), \`billing_manager\` (NOWPayments USDT/invoices), \`viewer\` (read-only).
- **Tab 3 Auto-Clipper SSRF Guard:** Every 16:9 MP4 URL submitted to \`fal-ai/wizper\` / Hysteresis Clipper must be a public HTTPS URL; loopback, RFC1918, IPv6-mapped IPv4 (\`::ffff:\`), and cloud metadata endpoints are rejected fail-closed (\`CLIPPER_STT_OR_SSRF_REJECTED\`).
- **CSP-Safe Media & Micro-Bridge:** ZAi Deal Radar v2 Brand Logos and the **\`<4KB\` Edge Coupon-Lock Micro-Bridge** (\`/api/track/[id]\`) strictly comply with Content Security Policy without third-party tracker scripts.

## 3. Multi-Jurisdiction Legal & Synthetic-Media Compliance Matrix (Fail-Closed)
| Niche / Surface | Target Jurisdiction / Platform | Status | Automatic Disclosure / Legal Rule |
|---|---|---|---|
| **\`saas_global\`** | \`US\`, \`EU\`, \`JP\`, \`VN\`, \`GLOBAL\` | **ALLOWED** | Hook-First FTC \`#ad\` disclosure (zero char-0 \`#ad\` CTR killer) |
| **\`crypto_global\`** | **\`US\`** | **ALLOWED** | FTC Endorsement + CFTC Rule 4.41 risk disclaimer |
| **\`crypto_global\`** | **\`EU\`** | **ALLOWED** | MiCA Art. 7 & Art. 53 crypto-asset marketing notice |
| **\`crypto_global\`** | **\`JP\`** | **ALLOWED** | Japan FSA virtual asset risk disclosure |
| **\`crypto_global\`** | **\`VN\`** | **HARD BLOCK** | \`VIETNAM_PROMOTIONAL_BAN\` (Decree 52/2024/ND-CP) |
| **\`crypto_global\`** | **\`SG\`** | **HARD BLOCK** | \`SINGAPORE_MAS_PSN08_RETAIL_BAN\` (MAS Notice PSN08) |
| **\`crypto_global\`** | **\`GLOBAL\`** | **HARD BLOCK** | Fail-closed: must declare an assessed market (\`US\`/\`EU\`/\`JP\`) |
| **AI Video Distribution** | **TikTok / YouTube / IG Reels** | **ENFORCED** | TikTok \`post_info.is_aigc: true\` · YouTube \`containsSyntheticMedia: true\` · IG Reels \`share_to_feed: true\` + Zero-Raw-URL Save-Bait |
`,
    contentVi: `# 07. Bảo Mật, RBAC, Nhãn AI & Ma Trận Pháp Lý Đa Quốc Gia

## 1. Mục Tiêu
Thực thi cách ly tenant Zero-Trust, bảo vệ khóa BYOK bằng mã hóa, khóa chặt SSRF/CSP trên cả 4 Tab \`/video-studio\` và tuân thủ pháp lý quảng cáo & nội dung AI toàn cầu.

## 2. Nền Tảng Bảo Mật Cốt Lõi
- **Cách Ly Tenant Tuyệt Đối:** Mọi truy vấn D1 đều khóa phạm vi theo \`org_id\` hoặc \`user_id\` (bao gồm trạng thái D1 Dismiss/Undo của ZAi Deal Radar v2 và \`persona_hook_vault\`).
- **Lọc Khóa Nhạy Cảm Tự Động:** Khóa chính 1-Key \`FAL_KEY\`, khóa dự phòng/override (\`WaveSpeedAI\`, \`Replicate\`, \`OpenRouter\`, \`ElevenLabs\`, \`HeyGen\`), Bearer token và HMAC secret được mã hóa AES-256-GCM trên D1 và che hoàn toàn khỏi log và Sentry.
- **Phân Quyền 5 Cấp RBAC:** \`owner\` (toàn quyền & thanh toán), \`admin\` (thành viên, khóa API, geo-pass), \`creator\` (Video Studio & persona), \`billing_manager\` (NOWPayments USDT/hóa đơn), \`viewer\` (chỉ xem).
- **Khiên SSRF Cho Tab 3 Auto-Clipper:** Mọi link MP4 16:9 gửi tới \`fal-ai/wizper\` / Hysteresis Clipper bắt buộc là HTTPS công khai; chặn cứng loopback, RFC1918, IPv6-mapped IPv4 (\`::ffff:\`) và IP metadata (\`CLIPPER_STT_OR_SSRF_REJECTED\`).
- **Chuẩn CSP Cho Brand Logos & Micro-Bridge:** Brand Logos trên ZAi Deal Radar v2 và **\`<4KB\` Edge Coupon-Lock Micro-Bridge** (\`/api/track/[id]\`) tuân thủ tuyệt đối CSP, không nhúng mã theo dõi bên thứ ba.

## 3. Ma Trận Pháp Lý & Nhãn Nội Dung AI Đa Quốc Gia (Fail-Closed)
| Ngách / Nền Tảng | Thị Trường / Kênh | Trạng Thái | Công Bố Tự Động / Căn Cứ Pháp Lý |
|---|---|---|---|
| **\`saas_global\`** | \`US\`, \`EU\`, \`JP\`, \`VN\`, \`GLOBAL\` | **CHO PHÉP** | Nhãn Hook-First FTC \`#ad\` (cấm đặt \`#ad\` ở ký tự 0 gây tụt CTR) |
| **\`crypto_global\`** | **\`US\`** | **CHO PHÉP** | Công bố FTC + Cảnh báo rủi ro CFTC Rule 4.41 |
| **\`crypto_global\`** | **\`EU\`** | **CHO PHÉP** | Thông báo tiếp thị tài sản số chuẩn MiCA Art. 7/53 |
| **\`crypto_global\`** | **\`JP\`** | **CHO PHÉP** | Cảnh báo rủi ro tài sản ảo theo FSA Nhật Bản |
| **\`crypto_global\`** | **\`VN\`** | **CHẶN CỨNG** | \`VIETNAM_PROMOTIONAL_BAN\` (Nghị định 52/2024/NĐ-CP) |
| **\`crypto_global\`** | **\`SG\`** | **CHẶN CỨNG** | \`SINGAPORE_MAS_PSN08_RETAIL_BAN\` (MAS PSN08) |
| **\`crypto_global\`** | **\`GLOBAL\`** | **CHẶN CỨNG** | Fail-closed: bắt buộc chọn thị trường đã thẩm định (\`US\`/\`EU\`/\`JP\`) |
| **Phân Phối Video AI** | **TikTok / YouTube / IG Reels** | **BẮT BUỘC** | TikTok \`post_info.is_aigc: true\` · YouTube \`containsSyntheticMedia: true\` · IG Reels \`share_to_feed: true\` + Save-Bait không URL thô |
`,
  },
  {
    id: 'sop-08',
    slug: 'disaster-recovery',
    number: '08',
    titleEn: '08. Closed-Loop S2S Attribution, <4KB Micro-Bridge & R2/D1 Recovery',
    titleVi: '08. Đối Soát S2S Direct-Brand $ Trực Tiếp & Phục Hồi R2/D1 (Micro-Bridge <4KB)',
    summaryEn:
      '6 Direct-Brand SaaS ZAi Radar v2 infrastructures (ZAI-POL-001 bans intermediary marketplaces; Zero Shopify Required; Zero-Payout Direct $ Reconciliation at 0% platform fee), subid-tracker.ts map, <4KB Edge Coupon-Lock Micro-Bridge (/api/track/[id]), persona_hook_vault dead-hook auto-demotion, Direct-Brand S2S postback endpoints, and daily R2 D1 backup RPO/RTO.',
    summaryVi:
      '6 hạ tầng Direct-Brand SaaS ZAi Radar v2 (ZAI-POL-001 cấm sàn trung gian; không cần Shopify; Zero-Payout đối soát $ trực tiếp 0% phí sàn), bảng map subid-tracker.ts, Edge Coupon-Lock Micro-Bridge <4KB (/api/track/[id]), tự hạ hook chết persona_hook_vault, endpoint S2S postback Direct-Brand và phục hồi D1 từ R2.',
    category: 'Attribution & Disaster Recovery',
    readTimeMinutes: 16,
    tags: [
      's2s',
      'postback',
      'sub-id',
      'micro-bridge',
      'persona-hook-vault',
      'disaster-recovery',
      'backup',
      'r2',
    ],
    author: 'Sophia Infrastructure',
    lastVerified: '2026-12-23',
    contentEn: `# 08. Closed-Loop S2S Attribution, <4KB Micro-Bridge & R2/D1 Recovery

## 1. Objective
Guarantee lossless affiliate click & S2S conversion attribution across mobile in-app WebViews and maintain verifiable D1 Pure-Data disaster recovery (\`RPO <= 24h\`, \`RTO <= 15m\`).

## 2. Direct-Brand \`subid-tracker.ts\` Parameter Map & How to Extract \`affiliateCode\`
ZAi Deal Radar v2 fingerprints **6 Direct-Brand SaaS Infrastructures** automatically (**Zero Intermediary Marketplaces** — \`ZAI-POL-001\` hard-rejects custodial marketplaces such as PartnerStack, Impact, ClickBank, CJ, ShareASale, and Awin; **Zero Shopify Required**; **Zero-Payout Direct \`$\` Reconciliation** with \`0%\` platform fee). After selecting a \`PRIORITY (85–100)\` offer, extract your creator-owned **\`affiliateCode\`** and paste it into \`/video-studio\` (never blank or \`sophia_partner\`):

| Direct-Brand Infrastructure | Auto-Detected Domains / Hints | Ref Param (\`affiliateCode\`) | Sub-ID Param | Real URL → Value to Paste into \`Affiliate Code\` |
|---|---|---|---|---|
| **\`FIRSTPROMOTER\`** | \`firstpromoter\`, \`fpr=\` | \`fpr\` | \`fp_sub\` | \`https://app.saas.com?fpr=alex99\` → \`alex99\` |
| **\`REWARDFUL\`** | \`rewardful\`, \`via=\` | \`via\` | \`campaign\` | \`https://tool.io?via=alex-ops\` → \`alex-ops\` |
| **\`TOLT\`** | \`tolt.io\`, \`tolt.co\`, \`tolt_referral=\` | \`via\` | \`tolt_id\` | \`https://app.ai?via=creator01\` → \`creator01\` |
| **\`PROMOTEKIT\`** | \`promotekit.com\`, \`promotekit_referral\` | \`via\` | \`pk_sub\` | \`https://saas.dev?via=alex-pk\` → \`alex-pk\` |
| **\`DIRECT\`** | Brand's own partner portal | \`ref\` | \`sub_id\` | \`https://vendor.com?ref=alex01\` → \`alex01\` |
| **\`CUSTOM\`** | Any custom Direct-Brand SaaS attribution | \`ref\` | \`sub_id\` | \`https://brand.ai/r/alex-custom\` → \`alex-custom\` |

## 3. \`<4KB\` Edge Coupon-Lock Micro-Bridge & \`persona_hook_vault\` Feedback Loop
Every affiliate video and \`/c/[slug]\` Anchor Stack card routes through:
\`${getDefaultPublicOrigin()}/api/track/[8-char-id]?cid=[campaign_id]\`
- **In-App WebView Protection:** When opened inside TikTok, Instagram, or Facebook WebViews, \`/api/track/[id]\` serves a **\`<4KB\` CSP-clean Coupon-Lock Micro-Bridge** with 1-tap Vanity Coupon copy + external browser redirect so cross-device cookie loss never drops credit.
- **Closed-Loop \`persona_hook_vault\` Sync:** Clicks (including \`tracking_clicks.country\` for **Live Geo-Traffic Language Radar**) and S2S conversions sync to \`persona_hook_vault\`. Hooks reaching **\`>= 30 clicks, 0 conversions\`** are auto-demoted (\`DEAD_HOOK_AUTO_DEMOTED\`).

## 4. Copy-Paste Direct-Brand S2S Postback Endpoints (HMAC-Verified · Zero-Payout Direct \`$\` Reconciliation)
Configure your direct SaaS portal webhook URL + shared HMAC signing secret for real-time \`$\` reconciliation (\`0%\` Sophia fee — withdraw \`100%\` of commissions directly from the SaaS brand's own partner portal):
- **FirstPromoter**: \`${getDefaultPublicOrigin()}/api/postback/firstpromoter\`
- **Rewardful**: \`${getDefaultPublicOrigin()}/api/postback/rewardful\`
- **Tolt**: \`${getDefaultPublicOrigin()}/api/postback/tolt\`
- **Dub (Custom Direct)**: \`${getDefaultPublicOrigin()}/api/postback/dub\`
- **Binance (Direct Crypto Referral)**: \`${getDefaultPublicOrigin()}/api/postback/binance\`
- **Bybit (Direct Crypto Referral)**: \`${getDefaultPublicOrigin()}/api/postback/bybit\`

## 5. Pure-Data Control Plane D1 Recovery (RPO <= 24h, RTO <= 15m)
Sophia operates as a **Pure-Data Control Plane**: Cloudflare D1 stores only relational text/JSON data (~3 KB/run) while **0 bytes of customer MP4s** sit on Sophia's R2. Customer raw MP4 backups live directly in your own BYOS Cloudflare R2 / S3 bucket (\`/dashboard/settings/storage\`), Custom Webhook archive, and published social channels.
\`\`\`bash
npx wrangler r2 object list sophia-backups --prefix="d1-"
npx wrangler r2 object get sophia-backups/<LATEST_DUMP>.sql --file=./restore.sql
npx wrangler d1 execute sophia-raas-db --file=./restore.sql --remote
curl -s ${getDefaultPublicOrigin()}/api/health | jq
\`\`\`
`,
    contentVi: `# 08. Đối Soát S2S Khép Kín, Micro-Bridge <4KB & Phục Hồi R2/D1

## 1. Mục Tiêu
Đảm bảo đối soát click & chuyển đổi S2S không thất thoát trên trình duyệt trong ứng dụng di động và duy trì quy trình phục hồi D1 Pure-Data (\`RPO <= 24h\`, \`RTO <= 15m\`).

## 2. Bảng Mapping Direct-Brand (\`subid-tracker.ts\`) & Cách Tách Đúng \`affiliateCode\`
ZAi Deal Radar v2 nhận diện tự động **6 hạ tầng Direct-Brand SaaS** (**Không qua sàn trung gian** — \`ZAI-POL-001\` từ chối cứng các sàn trung gian giữ tiền như PartnerStack, Impact, ClickBank, CJ, ShareASale, Awin; **Không cần Shopify**; **Zero-Payout Đối Soát \`$\` Trực Tiếp** \`0%\` phí sàn). Sau khi chọn kèo \`PRIORITY (85–100)\`, hãy tách đúng **\`affiliateCode\`** của bạn để dán vào \`/video-studio\` (cấm trống hoặc \`sophia_partner\`):

| Hạ Tầng Direct-Brand | Tên Miền / Dấu Hiệu Nhận Diện | Tham Số Mã (\`affiliateCode\`) | Tham Số Sub-ID | Ví Dụ Link Thật → Chuỗi Dán Vào Ô \`Mã Tiếp Thị\` |
|---|---|---|---|---|
| **\`FIRSTPROMOTER\`** | \`firstpromoter\`, \`fpr=\` | \`fpr\` | \`fp_sub\` | \`https://app.saas.com?fpr=alex99\` → \`alex99\` |
| **\`REWARDFUL\`** | \`rewardful\`, \`via=\` | \`via\` | \`campaign\` | \`https://tool.io?via=alex-ops\` → \`alex-ops\` |
| **\`TOLT\`** | \`tolt.io\`, \`tolt.co\`, \`tolt_referral=\` | \`via\` | \`tolt_id\` | \`https://app.ai?via=creator01\` → \`creator01\` |
| **\`PROMOTEKIT\`** | \`promotekit.com\`, \`promotekit_referral\` | \`via\` | \`pk_sub\` | \`https://saas.dev?via=alex-pk\` → \`alex-pk\` |
| **\`DIRECT\`** | Cổng đối tác trực tiếp của hãng SaaS | \`ref\` | \`sub_id\` | \`https://vendor.com?ref=alex01\` → \`alex01\` |
| **\`CUSTOM\`** | Đối soát Direct-Brand SaaS tùy chỉnh | \`ref\` | \`sub_id\` | \`https://brand.ai/r/alex-custom\` → \`alex-custom\` |

## 3. \`<4KB\` Edge Coupon-Lock Micro-Bridge & Vòng Lặp \`persona_hook_vault\`
Mọi video affiliate và thẻ Anchor Stack trên \`/c/[slug]\` đi qua:
\`${getDefaultPublicOrigin()}/api/track/[8-char-id]?cid=[campaign_id]\`
- **Bảo Vệ WebView Trong Ứng Dụng:** Khi mở từ TikTok, Instagram hoặc Facebook WebView, \`/api/track/[id]\` trả về **\`<4KB\` Coupon-Lock Micro-Bridge** chuẩn CSP với nút sao chép mã giảm giá Vanity Coupon 1 chạm + mở trình duyệt ngoài để không mất hoa hồng khi rơi cookie.
- **Đồng Bộ Khép Kín \`persona_hook_vault\`:** Lượt click (bao gồm \`tracking_clicks.country\` cho **Live Geo-Traffic Language Radar**) và chuyển đổi S2S đồng bộ thẳng về \`persona_hook_vault\`. Hook chạm **\`>= 30 clicks, 0 conversions\`** bị tự hạ bậc (\`DEAD_HOOK_AUTO_DEMOTED\`).

## 4. Danh Sách Endpoint S2S Postback Direct-Brand (Copy-Paste + Xác Thực HMAC · Zero-Payout Đối Soát \`$\` Trực Tiếp)
Dán đúng đường dẫn webhook và khóa bí mật HMAC vào cổng đối tác trực tiếp của hãng SaaS để đối soát \`$\` thời gian thực (\`0%\` phí sàn Sophia — tự rút \`100%\` hoa hồng trực tiếp tại portal hãng SaaS):
- **FirstPromoter**: \`${getDefaultPublicOrigin()}/api/postback/firstpromoter\`
- **Rewardful**: \`${getDefaultPublicOrigin()}/api/postback/rewardful\`
- **Tolt**: \`${getDefaultPublicOrigin()}/api/postback/tolt\`
- **Dub (Custom Direct)**: \`${getDefaultPublicOrigin()}/api/postback/dub\`
- **Binance (Direct Crypto Referral)**: \`${getDefaultPublicOrigin()}/api/postback/binance\`
- **Bybit (Direct Crypto Referral)**: \`${getDefaultPublicOrigin()}/api/postback/bybit\`

## 5. Phục Hồi Dữ Liệu Pure-Data D1 (RPO <= 24 giờ, RTO <= 15 phút)
Sophia vận hành theo **Kiến Trúc Pure-Data Control Plane**: Cloudflare D1 chỉ lưu văn bản/JSON thuần (~3 KB/chiến dịch) và lưu **0 byte MP4 khách hàng** trên R2 Sophia. MP4 gốc nằm trong kho Cloudflare R2 / S3 riêng của bạn (\`/dashboard/settings/storage\`), Custom Webhook archive và các kênh mạng xã hội.
\`\`\`bash
npx wrangler r2 object list sophia-backups --prefix="d1-"
npx wrangler r2 object get sophia-backups/<LATEST_DUMP>.sql --file=./restore.sql
npx wrangler d1 execute sophia-raas-db --file=./restore.sql --remote
curl -s ${getDefaultPublicOrigin()}/api/health | jq
\`\`\`
`,
  },
];
