/**
 * SOP 09 and 10: Co-Founder Seat Parity & VN Geo-Pass Ops, Pure-Data Portability & Native Cloudflare Email.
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
    titleEn: '09. Team RBAC, VIP MASTER Handover Parity & VN Geo-Pass Ops',
    titleVi: '09. Phân Quyền Nhóm, Cấp VIP MASTER Parity & VN Geo-Pass',
    summaryEn:
      'Idempotent Co-Founder & isolated VIP MASTER handover provisioning (tier="MASTER", role="user", org_role="owner" via scripts/provision-cofounder-seat.mjs), revocable sophia_geo_pass issuance for dynamic Vietnam IPs, Local-First ZAi Workstation CLI, and 1-Key $10 FAL_KEY Day-1 readiness.',
    summaryVi:
      'Cấp quyền Co-Founder & bàn giao VIP MASTER độc lập (tier="MASTER", role="user", org_role="owner" qua scripts/provision-cofounder-seat.mjs), cấp vé sophia_geo_pass cho IP động Việt Nam, Local-First ZAi Workstation CLI và tự vận hành Ngày 1 với 1-Key $10 FAL_KEY.',
    category: 'Governance & Handover',
    readTimeMinutes: 15,
    tags: ['ownership', 'cofounder', 'vip-master', 'geo-pass', 'rbac', 'handover'],
    author: 'Sophia Executive Office',
    lastVerified: '2026-12-23',
    contentEn: `# 09. Team RBAC, VIP MASTER Handover Parity & VN Geo-Pass Ops

## 1. Objective
Provision isolated VIP MASTER Creator Studios (\`tier='MASTER'\`, \`role='user'\`, \`org_role='owner'\`) or Co-Founder operator seats across all D1 tables idempotently, manage revocable Vietnam Geo-Bypass passes, and hand over turnkey Day-1 operations.

## 2. Co-Founder & VIP MASTER Seat Provisioning (4 D1 Tables)
After a co-founder or VIP registers at \`${getDefaultPublicOrigin()}/vi/signup\`, promote their account across all required D1 tables (\`user\`, \`user_profiles\`, \`organizations\`/\`org_members\`, \`subscriptions\`, \`user_mcu_balance\`) in one idempotent command (replace \`<operator@domain.com>\` with the verified account email):
\`\`\`bash
cd apps/sophia-ai-factory
# A. Co-Founder operator seat (admin surface enabled, isolated workspace)
node scripts/provision-cofounder-seat.mjs --email <operator@domain.com> --mode isolated --tier MASTER --role admin --mcu 500 --remote --dry-run
node scripts/provision-cofounder-seat.mjs --email <operator@domain.com> --mode isolated --tier MASTER --role admin --mcu 500 --remote

# B. Isolated VIP MASTER Creator Studio handover (tier='MASTER', role='user', org_role='owner', 0 admin surface exposure)
node scripts/provision-cofounder-seat.mjs --email <vip-creator@domain.com> --mode isolated --tier MASTER --role user --mcu 500 --remote
\`\`\`
Use \`--role admin\` strictly for Co-Founder operators who manage platform admin routes, and \`--role user --tier MASTER\` for isolated VIP Creator Studio handovers (\`org_role='owner'\`, \`0\` admin surface exposure). Use \`--mode shared --org-id <ORG_ID>\` only if the member should share an existing workspace.

## 3. Dynamic Vietnam IP Access (\`sophia_geo_pass\`)
When \`geo_block_vn_enabled\` is toggled ON, residential and mobile Vietnam IPs rotate frequently. Issue a revocable 365-day bypass pass instead of chasing IP CIDRs:
1. Open \`/admin/geo-block\` -> **Issue Geo-Bypass Pass** (or \`POST /api/admin/geo-block/passes\`).
2. Share the returned \`${getDefaultPublicOrigin()}/api/geo-bypass/redeem?token=...\` URL.
3. Opening the link once sets the HMAC-signed \`sophia_geo_pass\` cookie automatically on that device.

## 4. Clean Platform Secrets Checklist (NOWPayments USDT ONLY + Native Cloudflare Email)
Core platform secrets live in Cloudflare Workers Secrets (\`BETTER_AUTH_SECRET\`, \`CRON_SECRET\`, \`API_ENCRYPTION_KEY\`, \`NOWPAYMENTS_API_KEY\`, \`NOWPAYMENTS_IPN_SECRET\`, \`TELEGRAM_BOT_TOKEN\`). Active Sophia SaaS license checkout runs exclusively on **NOWPayments (USDT)** (\`FEATURE_PAYOS="false"\`); affiliate commissions are Zero-Payout Direct \`$\` Reconciliation (\`0%\` platform fee, withdrawn directly from SaaS brand portals). Transactional email runs natively via the Cloudflare Email Service \`EMAIL\` binding.

## 5. VIP MASTER ($4,999) Exclusive Perk: Local-First ZAi Workstation CLI
VIP \`MASTER ($4,999)\` handover seats include the turnkey **Local-First ZAi Workstation (\`@mekong/zen-affiliate-intelligence\`)**:
- **SQLite WAL \`140+\` SaaS Domain Discovery Pipeline:** Run offline/local discovery, 6 Direct-Brand SaaS infrastructure fingerprinting (\`cdn.firstpromoter.com/fpr.js\` 4-state, \`ZAI-POL-001\` intermediary marketplace hard-reject), Bear/Base/Bull EV scoring, and 6 Hard-Reject filters without cloud lock-in.
- **Authenticated Local Dashboard (\`127.0.0.1:4310\`):** Inspect SHA-256 evidence packets and human-approve deals on localhost before pushing to your workspace.
- **CLI & Cloud Sync:** Use the \`zai\` CLI and \`zai:export-global-index\` to sync verified deals directly into Sophia's Multi-Tenant BYOK Deal Radar v2 for **1-Click Load into 4-Tab \`/video-studio\`**.
- **Day-1 Self-Serve \`$10 FAL_KEY\` Onboarding:** Every VIP handover seat needs only 1 Pay-As-You-Go \`FAL_KEY\` (\`$10\` one-time at \`fal.ai/dashboard/billing\`, Auto-Topup OFF) to unlock all 4 Video Studio tabs, 12 Global Native Buyer Languages, and 5-Gate Viral Distribution — zero monthly HeyGen/TopView/ElevenLabs subscriptions required.
`,
    contentVi: `# 09. Phân Quyền Nhóm, Cấp VIP MASTER Parity & VN Geo-Pass

## 1. Mục Tiêu
Cấp ghế VIP MASTER Creator Studio độc lập (\`tier='MASTER'\`, \`role='user'\`, \`org_role='owner'\`) hoặc Co-Founder đồng bộ trên toàn bộ bảng D1, quản lý vé thông hành IP Việt Nam có thể thu hồi và bàn giao vận hành trọn gói Ngày 1.

## 2. Cấp Quyền Co-Founder / VIP MASTER Đồng Bộ 4 Bảng D1
Sau khi Co-Founder hoặc VIP đăng ký tại \`${getDefaultPublicOrigin()}/vi/signup\`, chạy đúng 1 lệnh idempotent để nâng cấp đồng bộ \`user\`, \`user_profiles\`, \`organizations\`/\`org_members\`, \`subscriptions\` và \`user_mcu_balance\` (thay \`<operator@domain.com>\` bằng email tài khoản đã xác thực):
\`\`\`bash
cd apps/sophia-ai-factory
# A. Ghế Co-Founder vận hành (có quyền admin, workspace độc lập)
node scripts/provision-cofounder-seat.mjs --email <operator@domain.com> --mode isolated --tier MASTER --role admin --mcu 500 --remote --dry-run
node scripts/provision-cofounder-seat.mjs --email <operator@domain.com> --mode isolated --tier MASTER --role admin --mcu 500 --remote

# B. Bàn giao VIP MASTER Creator Studio độc lập (tier='MASTER', role='user', org_role='owner', 0 lộ trang admin)
node scripts/provision-cofounder-seat.mjs --email <vip-creator@domain.com> --mode isolated --tier MASTER --role user --mcu 500 --remote
\`\`\`
Chỉ dùng \`--role admin\` cho Co-Founder vận hành hệ thống; luôn dùng \`--role user --tier MASTER\` khi bàn giao VIP Creator Studio độc lập (\`org_role='owner'\`, \`0\` bề mặt admin). Dùng \`--mode shared --org-id <ORG_ID>\` nếu muốn gắn vào cùng một workspace.

## 3. Cấp Vé Truy Cập Cho IP Động Việt Nam (\`sophia_geo_pass\`)
Khi bật \`geo_block_vn_enabled\`, IP mạng gia đình / 4G tại Việt Nam đổi liên tục. Hãy cấp vé thông hành có thể thu hồi (365 ngày) thay vì nhập tay dải IP:
1. Vào \`/admin/geo-block\` -> **Cấp Geo-Bypass Pass** (hoặc \`POST /api/admin/geo-block/passes\`).
2. Gửi liên kết \`${getDefaultPublicOrigin()}/api/geo-bypass/redeem?token=...\` cho thành viên.
3. Mở liên kết 1 lần trên trình duyệt sẽ tự động lưu cookie \`sophia_geo_pass\` đã ký HMAC.

## 4. Danh Mục Bí Mật Nền Tảng (NOWPayments USDT DUY NHẤT + Cloudflare Email Native)
Toàn bộ khóa nền tảng nằm trong Cloudflare Workers Secrets (\`BETTER_AUTH_SECRET\`, \`CRON_SECRET\`, \`API_ENCRYPTION_KEY\`, \`NOWPAYMENTS_API_KEY\`, \`NOWPAYMENTS_IPN_SECRET\`, \`TELEGRAM_BOT_TOKEN\`). Thanh toán gói bản quyền SaaS Sophia chạy duy nhất trên **NOWPayments (USDT)** (\`FEATURE_PAYOS="false"\`); còn hoa hồng affiliate vận hành theo cơ chế Zero-Payout đối soát \`$\` trực tiếp (\`0%\` phí sàn, creator tự rút tại portal hãng SaaS). Email hệ thống chạy trực tiếp qua binding \`EMAIL\` gốc của Cloudflare Email Service.

## 5. Đặc Quyền VIP MASTER ($4,999): Trạm Làm Việc Cục Bộ Local-First ZAi Workstation CLI
Các tài khoản bàn giao VIP \`MASTER ($4,999)\` được tặng kèm trọn bộ **Local-First ZAi Workstation (\`@mekong/zen-affiliate-intelligence\`)**:
- **Pipeline Khám Phá \`140+\` Tên Miền SaaS Trên SQLite WAL:** Quét cục bộ, nhận diện 6 hạ tầng Direct-Brand SaaS (\`cdn.firstpromoter.com/fpr.js\` 4 trạng thái, chặn cứng sàn trung gian theo \`ZAI-POL-001\`), chấm điểm Bear/Base/Bull EV và 6 bộ lọc Hard-Reject không phụ thuộc cloud.
- **Bảng Điều Khiển Cục Bộ Có Xác Thực (\`127.0.0.1:4310\`):** Kiểm tra hồ sơ bằng chứng SHA-256 và duyệt người thật trên localhost.
- **CLI & Đồng Bộ Lên Cloud:** Dùng CLI \`zai\` và lệnh \`zai:export-global-index\` để đồng bộ kèo vào ZAi Deal Radar v2 của Sophia và **1-Click Nạp Kèo Vào \`/video-studio\` 4 Tab**.
- **Tự Vận Hành Ngày 1 Với 1 Khóa \`$10 FAL_KEY\`:** Mỗi ghế VIP chỉ cần 1 khóa \`FAL_KEY\` Pay-As-You-Go (nạp \`$10\` một lần tại \`fal.ai/dashboard/billing\`, tắt Auto-Topup) để mở đủ 4 Tab Video Studio, 12 ngôn ngữ bản địa và Phân phối Viral 5 Cổng — không cần gói tháng HeyGen/TopView/ElevenLabs.
`,
  },
  {
    id: 'sop-10',
    slug: 'customer-exit',
    number: '10',
    titleEn: '10. Zero-Lockin Pure-Data Portability & Customer BYOS Ownership',
    titleVi: '10. Chủ Quyền Dữ Liệu Pure-Data, Kho BYOS R2 Riêng & Cloudflare Email',
    summaryEn:
      'Zero-lockin 1-click D1 JSON/CSV export (campaigns, persona_hook_vault, ZAi Radar CRM, S2S ledger via /dashboard/settings -> Open-Core & Data Portability), customer-owned BYOS R2/S3 media ownership (0 customer MP4s held by Sophia), and native Cloudflare Email binding.',
    summaryVi:
      'Xuất 1 chạm toàn bộ dữ liệu D1 JSON/CSV (chiến dịch, persona_hook_vault, ZAi Radar CRM, sổ cái S2S tại /dashboard/settings -> Open-Core & Data Portability), 100% MP4 nằm tại kho BYOS R2/S3 của bạn (Sophia giữ 0 byte MP4) và Cloudflare Email binding.',
    category: 'Exit & Portability',
    readTimeMinutes: 10,
    tags: ['exit', 'portability', 'byos', 'pure-data', 'cloudflare-email', 'sovereignty'],
    author: 'Sophia Platform Governance',
    lastVerified: '2026-12-23',
    contentEn: `# 10. Zero-Lockin Pure-Data Portability & Customer BYOS Ownership

## 1. Objective
Guarantee complete, self-serve customer exit and zero vendor lock-in for all D1 operational data, BYOK provider wallets, and BYOS R2 media archives.

## 2. Pure-Data Sovereignty Guarantee (0 Customer MP4s Held by Sophia)
Sophia operates as a **Pure-Data Control Plane**: Cloudflare D1 stores **only pure relational text/JSON data** (~3 KB/run: scripts, KOL Personas, \`persona_hook_vault\` hook telemetry, ZAi Deal Radar v2 CRM/dismissed offers, SHA-256 approvals, and S2S affiliate ledgers). Your \`$10\` Pay-As-You-Go \`FAL_KEY\` credit balance remains 100% in your own \`fal.ai\` account, and **100% of your raw MP4 files live directly in your own BYOS Cloudflare R2 / S3 bucket** (\`/dashboard/settings/storage\`), your **Custom Webhook archive**, and your published social channels.

## 3. Self-Serve 1-Click Data Export & Your Own BYOS R2 Archive
1. **1-Click Pure-Data Export:** Navigate to \`/dashboard/settings\` -> **Open-Core & Data Portability** (or \`/dashboard/settings?tab=openCore\`) and click **Export JSON / CSV Bundle** to download 100% of your campaigns, hooks, clicks, and S2S conversion records from D1.
2. **Your Own BYOS R2 / S3 Vault:** Sync your own bucket anytime with any S3-compatible CLI:
\`\`\`bash
aws s3 sync s3://<YOUR_BYOS_R2_BUCKET> ./media-archive --endpoint-url=https://<YOUR_CF_ACCOUNT_ID>.r2.cloudflarestorage.com
\`\`\`
3. **Cryptographic BYOK Purge:** Delete all stored BYOK keys (\`FAL_KEY\`, \`WaveSpeedAI\`, \`Replicate\`, optional overrides) from \`/dashboard/settings?tab=apiKeys\` and revoke them in your upstream provider dashboards.
4. **Environment Export:** Download sanitized configuration templates from \`/api/admin/handover/export-env\`.

## 4. Native Cloudflare Email Service (\`EMAIL\` Binding)
Transactional notifications, handover alerts, and billing receipts are dispatched directly through Cloudflare's native \`EMAIL\` Worker binding configured in \`wrangler.toml\` — zero third-party email API keys or external vendor lock-in required.
`,
    contentVi: `# 10. Chủ Quyền Dữ Liệu Pure-Data, Kho BYOS R2 Riêng & Cloudflare Email

## 1. Mục Tiêu
Đảm bảo quyền tự phục vụ xuất dữ liệu và rời nền tảng không rào cản cho toàn bộ dữ liệu vận hành D1, ví BYOK và kho lưu trữ MP4 BYOS R2.

## 2. Cam Kết Chủ Quyền Pure-Data (Sophia Giữ 0 Byte MP4 Của Bạn)
Sophia vận hành theo **Kiến Trúc Pure-Data Control Plane**: Cloudflare D1 chỉ lưu **dữ liệu văn bản/JSON thuần** (~3 KB/chiến dịch: kịch bản, KOL Persona, dữ liệu hook \`persona_hook_vault\`, CRM/kèo ẩn ZAi Deal Radar v2, mã duyệt SHA-256 và sổ cái S2S). Số dư ví \`$10\` Pay-As-You-Go của \`FAL_KEY\` nằm 100% tại tài khoản \`fal.ai\` của chính bạn, và **100% file MP4 gốc nằm trực tiếp trong kho Cloudflare R2 / S3 riêng** (\`/dashboard/settings/storage\`), **Custom Webhook archive** và các kênh mạng xã hội.

## 3. Tự Xuất Dữ Liệu 1 Chạm & Đồng Bộ Kho BYOS R2 Của Chính Bạn
1. **Xuất Dữ Liệu Pure-Data 1 Chạm:** Vào \`/dashboard/settings\` -> **Open-Core & Data Portability** (hoặc \`/dashboard/settings?tab=openCore\`) bấm **Xuất Gói Dữ Liệu (JSON/CSV)** để tải toàn bộ chiến dịch, dữ liệu hook, click Sub-ID và chuyển đổi S2S từ D1.
2. **Kho BYOS R2 / S3 Thuộc Quyền Sở Hữu Của Bạn:** Đồng bộ kho riêng bất cứ lúc nào bằng S3 CLI:
\`\`\`bash
aws s3 sync s3://<YOUR_BYOS_R2_BUCKET> ./media-archive --endpoint-url=https://<YOUR_CF_ACCOUNT_ID>.r2.cloudflarestorage.com
\`\`\`
3. **Tiêu Hủy Khóa BYOK:** Xóa toàn bộ khóa (\`FAL_KEY\`, \`WaveSpeedAI\`, \`Replicate\`, khóa override) tại \`/dashboard/settings?tab=apiKeys\` và thu hồi trên trang quản trị nhà cung cấp.
4. **Xuất Cấu Hình Chuẩn:** Tải mẫu cấu hình đã lọc bí mật từ \`/api/admin/handover/export-env\`.

## 4. Dịch Vụ Email Gốc Cloudflare (\`EMAIL\` Binding)
Mọi email thông báo hệ thống, bàn giao và biên lai thanh toán được gửi trực tiếp qua binding \`EMAIL\` gốc của Cloudflare Email Service trong \`wrangler.toml\` — không phụ thuộc khóa API email bên thứ ba.
`,
  },
];
