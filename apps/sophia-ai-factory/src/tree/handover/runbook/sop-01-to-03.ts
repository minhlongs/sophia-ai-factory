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
  titleEn: '01. 15-Minute First-Dollar Quickstart',
  titleVi: '01. Khởi Động 15 Phút Ra Video & Hoa Hồng Đầu Tiên',
  summaryEn: 'Self-serve Day-1 launch: Login, 4-Key BYOK stack, KOL Persona /c/[slug], Niche Studio 8-Node campaign, CEO SHA-256 Approval, and YouTube Shorts publish.',
  summaryVi: 'Tự khởi chạy ngày đầu trong 15 phút: Đăng nhập, 4 khóa BYOK, KOL Persona /c/[slug], chiến dịch 8-Node Niche Studio, Duyệt SHA-256 và đăng YouTube Shorts.',
  category: 'Deployment & Setup',
  readTimeMinutes: 10,
  tags: ['quickstart', 'day1', 'byok', 'niche-studio', 'youtube-shorts'],
  author: 'Sophia Platform Engineering',
  lastVerified: '2026-12-18',
  contentEn: `# 01. 15-Minute First-Dollar Quickstart

## Objective
Take any self-serve or enterprise workspace from first login to a live, compliance-verified KOL affiliate Short with S2S attribution in 15 minutes.

## Step 1: Sign In & Verify Edge Access (2 min)
1. Open \`${getDefaultPublicOrigin()}/en/login\` (or \`/vi/login\`).
2. If you see \`GEO_BLOCKED_VN\` on a dynamic Vietnam residential/mobile IP, open your issued \`/api/geo-bypass/redeem?token=...\` link once on that browser to set the \`sophia_geo_pass\` cookie automatically.
3. Optional Edge health check:
\`\`\`bash
curl -s ${getDefaultPublicOrigin()}/api/version | jq
curl -s ${getDefaultPublicOrigin()}/api/health | jq
\`\`\`

## Step 2: Connect the 4-Key BYOK Stack (4 min — $0 Extra Storage Setup)
Navigate to \`/dashboard/settings\` and save all 4 required production keys (AES-256-GCM encrypted, 0% Sophia markup):
- **OpenRouter**: LLM scripting & Miếu Toán unit-economics analysis.
- **ElevenLabs** + valid \`voice_id\`: Natural multilingual voiceover.
- **HeyGen** + valid \`avatar_id\`: Talking KOL avatar segment.
- **fal.ai**: Flux Schnell B-Roll, \`fal-ai/ffmpeg-api/compose\`, and automatic **7-day \`v3.fal.media\` Cloud-to-Cloud CDN staging** via your own \`FAL_KEY\`.

> **Pure-Data Zero-COGS Rule:** On Day 1 you need **only these 4 AI keys**. Sophia stores only pure text/JSON data (~3 KB/run in D1) and retains **0 bytes of MP4** on Sophia servers. Generated MP4 links on \`v3.fal.media\` / HeyGen stay live for ~7 days — auto-publish immediately after CEO Approval or click **Direct Download MP4** within 7 days, or optionally connect your own **Free 10 GB Cloudflare R2 (BYOS)** at \`/dashboard/settings/storage\` for permanent raw MP4 archiving.

## Step 3: Publish Your KOL Persona & GEO Hub (3 min)
Open \`/dashboard/personas\`, lock your niche (\`saas_global\` or \`crypto_global\`), pin up to 3 recurring SaaS Anchor Stack tools, and publish your public hub at \`/c/[slug]\` (+ \`/c/[slug]/md\` for AI Search).

## Step 4: Launch Niche Studio Campaign (3 min)
1. Open \`/dashboard/niche-studio\`, select your KOL Persona, and input offer economics (commission %, price, target jurisdiction).
2. Choose **Hybrid 12s/48s (~$0.45/video)** for scale or **Standard 60s (~$2.00/video)**.
3. Note: \`saas_global\` is allowed globally (FTC); \`crypto_global\` requires an assessed target market (\`US\`, \`EU\`, or \`JP\` — never \`VN\`, \`SG\`, or \`GLOBAL\`).

## Step 5: CEO SHA-256 Approval & YouTube Shorts Publish (3 min)
Approve 1-tap at \`/dashboard/approvals\` or via Telegram \`@Sophia_Bbot\`. Sophia locks \`payload_sha256\`, renders the MP4, publishes to YouTube Shorts, and attaches your \`/api/track/[id]?cid=...\` Sub-ID link.
`,
  contentVi: `# 01. Khởi Động 15 Phút Ra Video & Hoa Hồng Đầu Tiên

## Mục Tiêu
Đưa bất kỳ tài khoản tự vận hành nào từ lần đăng nhập đầu tiên đến video KOL Affiliate chuẩn pháp lý đã đăng YouTube Shorts và gắn đối soát S2S chỉ trong 15 phút.

## Bước 1: Đăng Nhập & Kiểm Tra Kết Nối Edge (2 phút)
1. Truy cập \`${getDefaultPublicOrigin()}/vi/login\`.
2. Nếu gặp trang \`GEO_BLOCKED_VN\` trên IP động tại Việt Nam, hãy mở liên kết \`/api/geo-bypass/redeem?token=...\` đã được cấp một lần trên trình duyệt đó để tự động lưu cookie \`sophia_geo_pass\`.
3. Kiểm tra nhanh trạng thái máy chủ Edge:
\`\`\`bash
curl -s ${getDefaultPublicOrigin()}/api/version | jq
curl -s ${getDefaultPublicOrigin()}/api/health | jq
\`\`\`

## Bước 2: Kết Nối Bộ 4 Khóa BYOK (4 phút — $0 Thiết Lập Lưu Trữ)
Vào \`/dashboard/settings\` và lưu đủ 4 khóa sản xuất (mã hóa AES-256-GCM, 0% phí trung gian):
- **OpenRouter**: Viết kịch bản LLM & tính toán hoàn vốn Miếu Toán.
- **ElevenLabs** + \`voice_id\` hợp lệ: Tổng hợp giọng đọc tự nhiên.
- **HeyGen** + \`avatar_id\` hợp lệ: Dựng MC KOL ảo nói chuyện.
- **fal.ai**: Sinh B-Roll Flux Schnell, ghép \`fal-ai/ffmpeg-api/compose\` và tự động cung cấp **staging CDN \`v3.fal.media\` miễn phí 7 ngày** qua chính \`FAL_KEY\` của bạn.

> **Nguyên Tắc Pure-Data Zero-COGS:** Ngày đầu bạn chỉ cần **4 khóa AI trên**. Sophia chỉ lưu dữ liệu văn bản/JSON thuần (~3 KB/chiến dịch trong D1) và giữ **0 byte MP4** trên máy chủ Sophia. Link MP4 trên \`v3.fal.media\` / HeyGen hoạt động ~7 ngày — hãy tự động đăng ngay sau khi duyệt CEO hoặc bấm **Tải MP4 trực tiếp** trong 7 ngày, hoặc gắn thêm **Cloudflare R2 miễn phí 10 GB (BYOS)** tại \`/dashboard/settings/storage\` nếu muốn lưu trữ MP4 gốc vĩnh viễn.

## Bước 3: Tạo KOL Persona & Xuất Bản GEO Hub (3 phút)
Mở \`/dashboard/personas\`, khóa ngách (\`saas_global\` hoặc \`crypto_global\`), ghim tối đa 3 công cụ SaaS hoa hồng định kỳ vào Anchor Stack và xuất bản \`/c/[slug]\` cùng \`/c/[slug]/md\` cho AI Search trích dẫn.

## Bước 4: Khởi Chạy Chiến Dịch Tại Niche Studio (3 phút)
1. Mở \`/dashboard/niche-studio\`, chọn KOL Persona và nhập thông số kinh tế của Offer.
2. Chọn chế độ **Hybrid 12s/48s (~$0.45/video)** để nhân bản hoặc **Standard 60s (~$2.00/video)**.
3. Lưu ý thị trường mục tiêu: \`saas_global\` mở toàn cầu (FTC); \`crypto_global\` chỉ mở cho \`US\`, \`EU\`, \`JP\` (chặn cứng \`VN\`, \`SG\`, \`GLOBAL\`).

## Bước 5: Duyệt SHA-256 & Đăng YouTube Shorts (3 phút)
Bấm duyệt 1 chạm tại \`/dashboard/approvals\` hoặc qua Telegram \`@Sophia_Bbot\`. Hệ thống khóa mã băm \`payload_sha256\`, dựng MP4, tự đăng YouTube Shorts và gắn link Sub-ID \`/api/track/[id]?cid=...\`.
`,
};

export const SOP_02_ONBOARDING: RunbookContent = {
  id: 'sop-02',
  slug: 'onboarding',
  number: '02',
  titleEn: '02. KOL Persona, Brand Identity & /c/[slug] GEO Hub',
  titleVi: '02. Thiết Lập KOL Persona, Thương Hiệu & GEO Hub /c/[slug]',
  summaryEn: 'Configure your KOL Persona niche lock, 3-tool recurring SaaS Anchor Stack, public /c/[slug] & /c/[slug]/md GEO Toolkit Hub, and optional custom domain CNAME.',
  summaryVi: 'Cấu hình KOL Persona khóa ngách, bộ 3 công cụ Anchor Stack SaaS định kỳ, trang công khai /c/[slug] & /c/[slug]/md và tên miền riêng CNAME.',
  category: 'Studio Configuration',
  readTimeMinutes: 12,
  tags: ['personas', 'geo-hub', 'anchor-stack', 'branding', 'domains'],
  author: 'Sophia Brand Operations',
  lastVerified: '2026-12-18',
  contentEn: `# 02. KOL Persona, Brand Identity & /c/[slug] GEO Hub

## 1. Create & Niche-Lock Your KOL Persona
1. Navigate to \`/dashboard/personas\` and create a persona with a clean URL slug (e.g., \`alex-saas-ops\`).
2. Bind a single primary niche (\`saas_global\` or \`crypto_global\`). Niche Studio enforces strict persona-to-campaign alignment (\`PERSONA_NICHE_MISMATCH\` prevents cross-niche audience dilution).
3. Attach your verified ElevenLabs \`voice_id\` and HeyGen \`avatar_id\` so every video keeps a consistent face and voice.

## 2. Pin Your 3-Tool Recurring SaaS Anchor Stack
1. Add up to **3 flagship recurring SaaS offers** (PartnerStack, Rewardful, Dub, FirstPromoter, Tolt) to your Persona Anchor Stack.
2. Each pinned card automatically wraps your destination URL through \`/api/track/[id]?cid=...\` for composite Sub-ID attribution.

## 3. Publish Public GEO Toolkit Hub (\`/c/[slug]\` & \`/c/[slug]/md\`)
- **Human Hub**: \`${getDefaultPublicOrigin()}/c/[slug]\` — fast, mobile-first bio link & toolkit page for Shorts/Reels/TikTok traffic.
- **AI Search Feed**: \`${getDefaultPublicOrigin()}/c/[slug]/md\` — clean Markdown feed built for ChatGPT, Perplexity, and Google AI Overviews citation.
- Both routes bypass VN Geo-Block automatically when \`blockAffiliateRedirects\` is disabled so global & local readers resolve seamlessly.

## 4. Optional Custom Domain CNAME & White-Label Branding
1. In your DNS provider, add a CNAME record: \`studio\` -> \`${PRODUCTION_TECHNICAL_HOSTNAME}\`.
2. Add the hostname under \`/admin/custom-domains\` (SSL provisions within 5 minutes).
3. Upload brand color, logo, and video watermark under \`/dashboard/settings/branding\`.
`,
  contentVi: `# 02. Thiết Lập KOL Persona, Thương Hiệu & GEO Hub /c/[slug]

## 1. Tạo KOL Persona & Khóa Ngách Chuyên Sâu
1. Vào \`/dashboard/personas\` và tạo nhân vật KOL với slug rõ ràng (ví dụ: \`alex-saas-ops\`).
2. Khóa đúng 1 ngách chủ lực (\`saas_global\` hoặc \`crypto_global\`). Niche Studio tự động kiểm tra khớp ngách (\`PERSONA_NICHE_MISMATCH\`) để không làm loãng tệp khán giả.
3. Gắn sẵn \`voice_id\` (ElevenLabs) và \`avatar_id\` (HeyGen) để toàn bộ video giữ đồng nhất khuôn mặt và giọng nói.

## 2. Ghim Bộ 3 Công Cụ SaaS Định Kỳ (Anchor Stack)
1. Ghim tối đa **3 phần mềm SaaS hoa hồng định kỳ** (PartnerStack, Rewardful, Dub, FirstPromoter, Tolt) vào Anchor Stack của KOL.
2. Mỗi thẻ công cụ tự động bọc link qua \`/api/track/[id]?cid=...\` để đối soát doanh thu chính xác đến từng chiến dịch.

## 3. Xuất Bản GEO Toolkit Hub (\`/c/[slug]\` & \`/c/[slug]/md\`)
- **Trang cho người xem**: \`${getDefaultPublicOrigin()}/c/[slug]\` — trang tổng hợp link Bio tối ưu tốc độ cho traffic từ YouTube Shorts, Reels, TikTok.
- **Nguồn trích dẫn AI Search**: \`${getDefaultPublicOrigin()}/c/[slug]/md\` — bản Markdown chuẩn hóa để ChatGPT, Perplexity và Google AI Overviews trích dẫn chính xác.

## 4. Tùy Chọn Tên Miền Riêng (CNAME) & Nhận Diện Thương Hiệu
1. Tại trang quản lý DNS, thêm bản ghi CNAME: \`studio\` -> \`${PRODUCTION_TECHNICAL_HOSTNAME}\`.
2. Thêm tên miền tại \`/admin/custom-domains\` (SSL tự kích hoạt sau 5 phút).
3. Cập nhật màu chủ đạo, logo và watermark tại \`/dashboard/settings/branding\`.
`,
};

export const SOPS_01_TO_03: RunbookContent[] = [
  SOP_01_QUICKSTART,
  SOP_02_ONBOARDING,
  SOP_03_BYOK,
];
