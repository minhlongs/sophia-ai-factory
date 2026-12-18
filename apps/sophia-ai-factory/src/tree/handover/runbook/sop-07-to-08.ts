/**
 * SOP 07 and 08: Security & Legal Compliance Matrix, S2S Attribution Ledger & Disaster Recovery.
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
    titleEn: '07. Security, RBAC & Multi-Jurisdiction Compliance Matrix',
    titleVi: '07. Bảo Mật, RBAC & Ma Trận Pháp Lý Đa Quốc Gia',
    summaryEn: 'Tenant isolation, 5-tier RBAC, secret scrubbing, and fail-closed Multi-Jurisdiction Ad Compliance (saas_global FTC vs crypto_global US/EU/JP, hard-blocking VN Decree 52/2024 & SG MAS PSN08).',
    summaryVi: 'Cách ly dữ liệu tenant, phân quyền 5 cấp RBAC, che khóa nhạy cảm và Ma trận Pháp lý Quảng cáo (saas_global FTC vs crypto_global US/EU/JP, chặn cứng VN NĐ 52/2024 & SG MAS PSN08).',
    category: 'Security & Compliance',
    readTimeMinutes: 14,
    tags: ['security', 'rbac', 'compliance', 'jurisdiction', 'ftc', 'mica'],
    author: 'Sophia Security Team',
    lastVerified: '2026-12-18',
    contentEn: `# 07. Security, RBAC & Multi-Jurisdiction Compliance Matrix

## 1. Core Security Foundations
- **Strict Tenant Isolation**: Every D1 query and mutation enforces \`org_id\` or \`user_id\` scoping at SQL level.
- **Zero-Retention Secret Scrubbing**: BYOK keys, Bearer tokens, and HMAC secrets are scrubbed from logs, telemetry, and Sentry events.
- **5-Tier RBAC**: \`owner\` (billing & custody), \`admin\` (team, providers, geo-passes), \`creator\` (Niche Studio & personas), \`billing_manager\` (USDT/invoices), \`viewer\` (read-only).

## 2. Multi-Jurisdiction Legal & Ad Compliance Matrix (Fail-Closed)
| Niche | Target Jurisdiction | Status | Automatic Disclosure / Legal Rule |
|---|---|---|---|
| **\`saas_global\`** | \`US\`, \`EU\`, \`JP\`, \`VN\`, \`GLOBAL\` | **ALLOWED** | Automatic FTC affiliate disclosure injected |
| **\`crypto_global\`** | **\`US\`** | **ALLOWED** | FTC Endorsement + CFTC Rule 4.41 risk disclaimer |
| **\`crypto_global\`** | **\`EU\`** | **ALLOWED** | MiCA Art. 7 & Art. 53 crypto-asset marketing notice |
| **\`crypto_global\`** | **\`JP\`** | **ALLOWED** | Japan FSA virtual asset risk disclosure |
| **\`crypto_global\`** | **\`VN\`** | **HARD BLOCK** | \`VIETNAM_PROMOTIONAL_BAN\` (Decree 52/2024/ND-CP) |
| **\`crypto_global\`** | **\`SG\`** | **HARD BLOCK** | \`JURISDICTION_UNASSESSED_OR_BLOCKED\` (MAS Notice PSN08) |
| **\`crypto_global\`** | **\`GLOBAL\`** | **HARD BLOCK** | Fail-closed: must declare an assessed market (\`US\`/\`EU\`/\`JP\`) |
`,
    contentVi: `# 07. Bảo Mật, RBAC & Ma Trận Pháp Lý Đa Quốc Gia

## 1. Nền Tảng Bảo Mật Cốt Lõi
- **Cách Ly Tenant Tuyệt Đối**: Mọi truy vấn D1 đều khóa phạm vi theo \`org_id\` hoặc \`user_id\`.
- **Lọc Khóa Nhạy Cảm Tự Động**: Khóa BYOK, Bearer token và HMAC secret được che hoàn toàn khỏi log và Sentry.
- **Phân Quyền 5 Cấp RBAC**: \`owner\` (toàn quyền & thanh toán), \`admin\` (thành viên, khóa API, geo-pass), \`creator\` (Niche Studio & persona), \`billing_manager\` (USDT/hóa đơn), \`viewer\` (chỉ xem).

## 2. Ma Trận Pháp Lý & Quảng Cáo Đa Quốc Gia (Fail-Closed)
| Ngách | Thị Trường Mục Tiêu | Trạng Thái | Công Bố Tự Động / Căn Cứ Pháp Lý |
|---|---|---|---|
| **\`saas_global\`** | \`US\`, \`EU\`, \`JP\`, \`VN\`, \`GLOBAL\` | **CHO PHÉP** | Tự động gắn nhãn công bố affiliate chuẩn FTC |
| **\`crypto_global\`** | **\`US\`** | **CHO PHÉP** | Công bố FTC + Cảnh báo rủi ro CFTC Rule 4.41 |
| **\`crypto_global\`** | **\`EU\`** | **CHO PHÉP** | Thông báo tiếp thị tài sản số chuẩn MiCA Art. 7/53 |
| **\`crypto_global\`** | **\`JP\`** | **CHO PHÉP** | Cảnh báo rủi ro tài sản ảo theo FSA Nhật Bản |
| **\`crypto_global\`** | **\`VN\`** | **CHẶN CỨNG** | \`VIETNAM_PROMOTIONAL_BAN\` (Nghị định 52/2024/NĐ-CP) |
| **\`crypto_global\`** | **\`SG\`** | **CHẶN CỨNG** | \`JURISDICTION_UNASSESSED_OR_BLOCKED\` (MAS PSN08) |
| **\`crypto_global\`** | **\`GLOBAL\`** | **CHẶN CỨNG** | Fail-closed: bắt buộc chọn thị trường đã thẩm định (\`US\`/\`EU\`/\`JP\`) |
`,
  },
  {
    id: 'sop-08',
    slug: 'disaster-recovery',
    number: '08',
    titleEn: '08. 6-Network S2S Attribution Ledger & R2/D1 Recovery',
    titleVi: '08. Đối Soát S2S 6+ Mạng Affiliate & Phục Hồi R2/D1',
    summaryEn: 'Copy-paste S2S postback endpoints (/api/postback/{partnerstack,rewardful,dub,firstpromoter,tolt,binance,bybit}), HMAC signing, composite Sub-ID /api/track/[id]?cid=..., and daily R2 D1 backup RPO/RTO.',
    summaryVi: 'Cấu hình webhook S2S (/api/postback/{partnerstack,rewardful,dub,firstpromoter,tolt,binance,bybit}), chữ ký HMAC, link Sub-ID /api/track/[id]?cid=... và phục hồi sao lưu D1 từ R2.',
    category: 'Attribution & Disaster Recovery',
    readTimeMinutes: 15,
    tags: ['s2s', 'postback', 'sub-id', 'disaster-recovery', 'backup', 'r2'],
    author: 'Sophia Infrastructure',
    lastVerified: '2026-12-18',
    contentEn: `# 08. 6-Network S2S Attribution Ledger & R2/D1 Recovery

## 1. Composite Sub-ID Tracking Format
Every affiliate video and \`/c/[slug]\` Anchor Stack card routes clicks through:
\`${getDefaultPublicOrigin()}/api/track/[8-char-id]?cid=[campaign_id]\`
Clicks log to the immutable Domain B ledger (\`platform_fee_cents = 0\`) before redirecting to the partner offer with the encoded Sub-ID.

## 2. Copy-Paste S2S Postback Endpoints (HMAC-Verified)
Configure your network webhook URL + shared HMAC signing secret in your affiliate dashboard:
- **PartnerStack**: \`${getDefaultPublicOrigin()}/api/postback/partnerstack\`
- **Rewardful**: \`${getDefaultPublicOrigin()}/api/postback/rewardful\`
- **Dub**: \`${getDefaultPublicOrigin()}/api/postback/dub\`
- **FirstPromoter**: \`${getDefaultPublicOrigin()}/api/postback/firstpromoter\`
- **Tolt**: \`${getDefaultPublicOrigin()}/api/postback/tolt\`
- **Binance**: \`${getDefaultPublicOrigin()}/api/postback/binance\`
- **Bybit**: \`${getDefaultPublicOrigin()}/api/postback/bybit\`

## 3. Pure-Data Control Plane D1 Recovery (RPO <= 24h, RTO <= 15m)
Sophia operates as a **Pure-Data Control Plane**: Cloudflare D1 stores only relational text/JSON data (~3 KB/run: scripts, KOL Personas, SHA-256 approvals, and S2S ledgers) while **0 bytes of customer MP4s** are stored on Sophia's R2. Customer raw MP4 backups live directly in your own BYOS Cloudflare R2 / S3 bucket (\`/dashboard/settings/storage\`), Custom Webhook archive, and published social channels.
\`\`\`bash
npx wrangler r2 object list sophia-backups --prefix="d1-"
npx wrangler r2 object get sophia-backups/<LATEST_DUMP>.sql --file=./restore.sql
npx wrangler d1 execute sophia-raas-db --file=./restore.sql --remote
curl -s ${getDefaultPublicOrigin()}/api/health | jq
\`\`\`
`,
    contentVi: `# 08. Đối Soát S2S 6+ Mạng Affiliate & Phục Hồi R2/D1

## 1. Định Dạng Link Composite Sub-ID
Mọi video affiliate và thẻ Anchor Stack trên \`/c/[slug]\` đều đi qua:
\`${getDefaultPublicOrigin()}/api/track/[8-char-id]?cid=[campaign_id]\`
Hệ thống ghi nhận click vào sổ cái bất biến Domain B (\`platform_fee_cents = 0\`) rồi chuyển hướng sang offer kèm mã Sub-ID.

## 2. Danh Sách Endpoint S2S Postback (Copy-Paste + Xác Thực HMAC)
Dán đúng đường dẫn webhook và khóa bí mật HMAC vào trang quản trị mạng Affiliate của bạn:
- **PartnerStack**: \`${getDefaultPublicOrigin()}/api/postback/partnerstack\`
- **Rewardful**: \`${getDefaultPublicOrigin()}/api/postback/rewardful\`
- **Dub**: \`${getDefaultPublicOrigin()}/api/postback/dub\`
- **FirstPromoter**: \`${getDefaultPublicOrigin()}/api/postback/firstpromoter\`
- **Tolt**: \`${getDefaultPublicOrigin()}/api/postback/tolt\`
- **Binance**: \`${getDefaultPublicOrigin()}/api/postback/binance\`
- **Bybit**: \`${getDefaultPublicOrigin()}/api/postback/bybit\`

## 3. Phục Hồi Dữ Liệu Pure-Data D1 (RPO <= 24 giờ, RTO <= 15 phút)
Sophia vận hành theo **Kiến Trúc Pure-Data Control Plane**: Cloudflare D1 chỉ lưu dữ liệu văn bản/JSON thuần (~3 KB/chiến dịch: kịch bản, KOL Persona, mã duyệt SHA-256 và sổ cái S2S) và lưu **0 byte MP4 của khách hàng** trên R2 của Sophia. Toàn bộ MP4 gốc nằm trực tiếp trong kho Cloudflare R2 / S3 riêng của bạn (\`/dashboard/settings/storage\`), Custom Webhook archive và các kênh mạng xã hội đã đăng.
\`\`\`bash
npx wrangler r2 object list sophia-backups --prefix="d1-"
npx wrangler r2 object get sophia-backups/<LATEST_DUMP>.sql --file=./restore.sql
npx wrangler d1 execute sophia-raas-db --file=./restore.sql --remote
curl -s ${getDefaultPublicOrigin()}/api/health | jq
\`\`\`
`,
  },
];
