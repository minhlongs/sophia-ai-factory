/**
 * SOP 09 and 10: Co-Founder Seat Parity & VN Geo-Pass Ops, Data Portability & Native Cloudflare Email.
 * Layer: tree (Domain operations; imports only from @/seed)
 *
 * @module tree/handover/runbook/sop-09-to-10
 */

import type { RunbookContent } from '@/seed/handover/handover-types';
import { getDefaultPublicOrigin } from '@/seed/domain';

export const SOPS_09_TO_10: RunbookContent[] = [
  {
    id: 'sop-09',
    slug: 'ownership',
    number: '09',
    titleEn: '09. Team RBAC, Co-Founder Parity & VN Geo-Pass Ops',
    titleVi: '09. Phân Quyền Nhóm, Cấp Co-Founder Parity & VN Geo-Pass',
    summaryEn: 'Idempotent Co-Founder/VIP parity provisioning (scripts/provision-cofounder-seat.mjs), revocable sophia_geo_pass issuance for dynamic Vietnam IPs, and clean operator delegation.',
    summaryVi: 'Cấp quyền Co-Founder/VIP đồng bộ 4 bảng D1 (scripts/provision-cofounder-seat.mjs), cấp vé sophia_geo_pass cho IP động Việt Nam và bàn giao vận hành.',
    category: 'Governance & Handover',
    readTimeMinutes: 15,
    tags: ['ownership', 'cofounder', 'geo-pass', 'rbac', 'handover'],
    author: 'Sophia Executive Office',
    lastVerified: '2026-12-18',
    contentEn: `# 09. Team RBAC, Co-Founder Parity & VN Geo-Pass Ops

## 1. Co-Founder & VIP Seat Parity Provisioning (4 D1 Tables)
After a co-founder or VIP registers at \`${getDefaultPublicOrigin()}/vi/signup\`, promote their account across all required D1 tables (\`user\`, \`user_profiles\`, \`organizations\`/\`org_members\`, \`subscriptions\`, \`user_mcu_balance\`) in one idempotent command:
\`\`\`bash
cd apps/sophia-ai-factory
# Preview SQL first (isolated workspace so BYOK keys stay independent)
node scripts/provision-cofounder-seat.mjs --email cofounder@domain.com --mode isolated --tier MASTER --role admin --mcu 500 --remote --dry-run
# Execute against remote D1 sophia-raas-db
node scripts/provision-cofounder-seat.mjs --email cofounder@domain.com --mode isolated --tier MASTER --role admin --mcu 500 --remote
\`\`\`
Use \`--mode shared --org-id <ORG_ID>\` if the member should share an existing workspace instead of running an isolated studio.

## 2. Dynamic Vietnam IP Access (\`sophia_geo_pass\`)
When \`geo_block_vn_enabled\` is toggled ON, residential and mobile Vietnam IPs rotate frequently. Issue a revocable 365-day bypass pass instead of chasing IP CIDRs:
1. Open \`/dashboard/admin/geo-block\` -> **Issue Geo-Bypass Pass** (or \`POST /api/admin/geo-block/passes\`).
2. Share the returned \`${getDefaultPublicOrigin()}/api/geo-bypass/redeem?token=...\` URL.
3. Opening the link once sets the HMAC-signed \`sophia_geo_pass\` cookie automatically on that device.

## 3. Clean Platform Secrets Checklist (No External Email API Needed)
Core platform secrets live in Cloudflare Workers Secrets (\`BETTER_AUTH_SECRET\`, \`CRON_SECRET\`, \`API_ENCRYPTION_KEY\`, \`NOWPAYMENTS_API_KEY\`, \`NOWPAYMENTS_IPN_SECRET\`, \`TELEGRAM_BOT_TOKEN\`). Transactional email runs natively via the Cloudflare Email Service \`EMAIL\` binding.
`,
    contentVi: `# 09. Phân Quyền Nhóm, Cấp Co-Founder Parity & VN Geo-Pass

## 1. Cấp Quyền Co-Founder / VIP Đồng Bộ 4 Bảng D1
Sau khi Co-Founder hoặc VIP đăng ký tài khoản tại \`${getDefaultPublicOrigin()}/vi/signup\`, chạy đúng 1 lệnh idempotent để nâng cấp đồng bộ \`user\`, \`user_profiles\`, \`organizations\`/\`org_members\`, \`subscriptions\` và \`user_mcu_balance\`:
\`\`\`bash
cd apps/sophia-ai-factory
# Xem trước SQL (chế độ isolated để test bộ khóa BYOK độc lập)
node scripts/provision-cofounder-seat.mjs --email cofounder@domain.com --mode isolated --tier MASTER --role admin --mcu 500 --remote --dry-run
# Thực thi lên D1 production sophia-raas-db
node scripts/provision-cofounder-seat.mjs --email cofounder@domain.com --mode isolated --tier MASTER --role admin --mcu 500 --remote
\`\`\`
Dùng \`--mode shared --org-id <ORG_ID>\` nếu muốn gắn trực tiếp vào cùng một workspace với Founder.

## 2. Cấp Vé Truy Cập Cho IP Động Việt Nam (\`sophia_geo_pass\`)
Khi bật \`geo_block_vn_enabled\`, IP mạng gia đình / 4G tại Việt Nam đổi liên tục. Hãy cấp vé thông hành có thể thu hồi (365 ngày) thay vì nhập tay dải IP:
1. Vào \`/dashboard/admin/geo-block\` -> **Cấp Geo-Bypass Pass** (hoặc \`POST /api/admin/geo-block/passes\`).
2. Gửi liên kết \`${getDefaultPublicOrigin()}/api/geo-bypass/redeem?token=...\` cho thành viên.
3. Mở liên kết 1 lần trên trình duyệt sẽ tự động lưu cookie \`sophia_geo_pass\` đã ký HMAC.

## 3. Danh Mục Bí Mật Nền Tảng (Dùng Cloudflare Email Service Native)
Toàn bộ khóa nền tảng nằm trong Cloudflare Workers Secrets (\`BETTER_AUTH_SECRET\`, \`CRON_SECRET\`, \`API_ENCRYPTION_KEY\`, \`NOWPAYMENTS_API_KEY\`, \`NOWPAYMENTS_IPN_SECRET\`, \`TELEGRAM_BOT_TOKEN\`). Email hệ thống chạy trực tiếp qua binding \`EMAIL\` gốc của Cloudflare Email Service.
`,
  },
  {
    id: 'sop-10',
    slug: 'customer-exit',
    number: '10',
    titleEn: '10. Zero-Lockin Data Portability & Native Email Binding',
    titleVi: '10. Chủ Quyền Dữ Liệu, Xuất Media R2 & Cloudflare Email Native',
    summaryEn: 'Zero-lockin JSON/CSV campaign & ledger export, R2 Media Vault S3 sync, and native Cloudflare Email Service EMAIL binding verification.',
    summaryVi: 'Xuất toàn bộ dữ liệu chiến dịch JSON/CSV không khóa nền tảng, đồng bộ kho video R2 qua S3 CLI và xác minh binding Cloudflare Email Service EMAIL.',
    category: 'Exit & Portability',
    readTimeMinutes: 10,
    tags: ['exit', 'portability', 'r2', 'cloudflare-email', 'sovereignty'],
    author: 'Sophia Platform Governance',
    lastVerified: '2026-12-18',
    contentEn: `# 10. Zero-Lockin Data Portability & Native Email Binding

## 1. Zero-Lockin Sovereignty Guarantee
Every workspace retains 100% legal ownership of generated scripts, KOL Personas, Proof Cards, rendered MP4s, and S2S affiliate attribution ledgers.

## 2. Self-Serve Export & R2 Media Vault Sync
1. **Structured Export**: Navigate to \`/dashboard/settings/data\` and click **Export JSON / CSV Bundle** to download campaigns, clicks, and S2S conversion records from D1.
2. **Raw Media Vault Sync**: Mirror all rendered MP4 files directly from Cloudflare R2 bucket \`sophia-videos\` using any S3-compatible CLI:
\`\`\`bash
aws s3 sync s3://sophia-videos ./media-archive --endpoint-url=https://<CF_ACCOUNT_ID>.r2.cloudflarestorage.com
\`\`\`
3. **Environment Export**: Download sanitized configuration templates from \`/api/admin/handover/export-env\`.

## 3. Native Cloudflare Email Service (\`EMAIL\` Binding)
Transactional notifications, handover alerts, and billing receipts are dispatched directly through Cloudflare's native \`EMAIL\` Worker binding configured in \`wrangler.toml\` — zero third-party email API keys or external vendor lock-in required.
`,
    contentVi: `# 10. Chủ Quyền Dữ Liệu, Xuất Media R2 & Cloudflare Email Native

## 1. Cam Kết Chủ Quyền Dữ Liệu Không Khóa Nền Tảng
Mọi tài khoản sở hữu 100% bản quyền đối với kịch bản, KOL Persona, Proof Cards, video MP4 và toàn bộ sổ cái đối soát S2S đã tạo ra.

## 2. Tự Xuất Dữ Liệu & Đồng Bộ Kho Media R2
1. **Xuất Dữ Liệu Có Cấu Trúc**: Vào \`/dashboard/settings/data\` bấm **Xuất Gói Dữ Liệu (JSON/CSV)** để tải toàn bộ chiến dịch, click Sub-ID và chuyển đổi S2S từ D1.
2. **Đồng Bộ Kho Video R2**: Tải toàn bộ file MP4 gốc từ Cloudflare R2 (\`sophia-videos\`) bằng S3 CLI:
\`\`\`bash
aws s3 sync s3://sophia-videos ./media-archive --endpoint-url=https://<CF_ACCOUNT_ID>.r2.cloudflarestorage.com
\`\`\`
3. **Xuất Cấu Hình Chuẩn**: Tải mẫu cấu hình đã lọc bí mật từ \`/api/admin/handover/export-env\`.

## 3. Dịch Vụ Email Gốc Cloudflare (\`EMAIL\` Binding)
Mọi email thông báo hệ thống, bàn giao và biên lai thanh toán được gửi trực tiếp qua binding \`EMAIL\` gốc của Cloudflare Email Service trong \`wrangler.toml\` — không phụ thuộc khóa API email bên thứ ba.
`,
  },
];
