/**
 * SOP 03: 4-Key BYOK Mastery, Encryption, Key Rotation & Unit Economics.
 * Layer: tree (Domain operations; imports only from @/seed)
 *
 * @module tree/handover/runbook/sop-03-byok
 */

import type { RunbookContent } from '@/seed/handover/handover-types';

export const SOP_03_BYOK: RunbookContent = {
  id: 'sop-03',
  slug: 'byok',
  number: '03',
  titleEn: '03. 4-Key BYOK Mastery & Unit Economics',
  titleVi: '03. Làm Chủ 4 Khóa BYOK & Bài Toán Chi Phí Gốc',
  summaryEn: 'Configure OpenRouter, ElevenLabs (voice_id), HeyGen (avatar_id), and fal.ai with AES-256-GCM zero-retention security, key rotation, and Hybrid ~$0.45 vs Standard ~$2.00 cost math.',
  summaryVi: 'Cấu hình OpenRouter, ElevenLabs (voice_id), HeyGen (avatar_id) và fal.ai với mã hóa AES-256-GCM, quy trình xoay vòng khóa và bảng chi phí Hybrid ~$0.45 vs Standard ~$2.00.',
  category: 'Security & AI Providers',
  readTimeMinutes: 15,
  tags: ['byok', 'openrouter', 'elevenlabs', 'heygen', 'fal-ai', 'encryption'],
  author: 'Sophia Security Team',
  lastVerified: '2026-12-18',
  contentEn: `# 03. 4-Key BYOK Mastery & Unit Economics

## Production Policy: 3-Tier Pure-Data BYOK Stack (Zero Mock Fallbacks)
Production KOL video synthesis rejects mock or single-key TTS fallbacks. Under the **Pure-Data Zero-COGS Doctrine**, Sophia stores only relational text/JSON (~3 KB/run in D1) and never hoards or marks up customer MP3/MP4 files. Every creator workspace pays AI & cloud providers directly at **0% Sophia markup** using encrypted keys stored with **Envelope Encryption (AES-256-GCM)** in Cloudflare D1 (never logged, never exposed to client bundles).

## Tier 1: The 4 Required Core AI Keys (Day-1 Fast Start)
| Provider | Role in 8-Node Factory | Required Config |
|---|---|---|
| **OpenRouter** | Script generation, Hook Vault & Miếu Toán analysis | API Key (\`sk-or-v1-...\`) |
| **ElevenLabs** | Multilingual voiceover & lip-sync audio track | API Key + valid \`voice_id\` (from Voices -> Voice ID; never use a placeholder ID) |
| **HeyGen** | Talking KOL Avatar clip generation | API Key + valid \`avatar_id\` (from HeyGen Avatars list) |
| **fal.ai** | Flux Schnell B-Roll, \`fal-ai/ffmpeg-api/compose\` & 7-day \`v3.fal.media\` staging | API Key (enables Cloud-to-Cloud keyframe composition & 7-day CDN URL) |

## Tier 2: Optional 5-Minute Free 10 GB Cloudflare R2 Vault (BYOS — \`/dashboard/settings/storage\`)
By default, MP4s stream from \`v3.fal.media\` / HeyGen CDN for ~7 days (auto-publish immediately or Direct Download MP4). For permanent raw MP4 archiving at **$0/month (10 GB free forever + $0 egress)**, connect your own Cloudflare R2 bucket (or AWS S3 / Backblaze B2):
1. Open Cloudflare Dashboard -> **R2 Object Storage** -> Create a bucket (e.g. \`my-kol-videos\`).
2. In bucket **Settings**, enable a **Public Development URL** (\`https://pub-xxx.r2.dev\`) or bind your custom domain as \`Public Base URL\`.
3. Click **Manage R2 API Tokens** -> Create API Token with **Object Read & Write** scoped to that bucket -> Copy \`Access Key ID\`, \`Secret Access Key\`, and S3 Endpoint (\`https://<ACCOUNT_ID>.r2.cloudflarestorage.com\`).
4. Paste into \`/dashboard/settings/storage\`, toggle **Enable BYOS Object Storage**, and click **Save** — all future MP4s archive directly to your own R2 bucket.

## Tier 3: Unlimited Distribution Keys (Social Relay BYOK & Personal YouTube OAuth)
- **Option A — Zero-Bandwidth Social Relay BYOK** (\`Upload-Post\`, \`Late\`, \`Postiz\`, or \`Custom Webhook\` for n8n / Make / Google Drive): Sophia sends only a **2 KB JSON payload** containing the MP4 CDN URL + title + caption + affiliate CTA; your relay fetches the MP4 directly from \`v3.fal.media\` or your R2 bucket. Custom webhooks are signed with \`X-Sophia-Signature\` (HMAC-SHA256):
\`\`\`json
{
  "event": "video.publish.requested",
  "videoUrl": "https://v3.fal.media/files/.../final.mp4",
  "platform": "youtube",
  "title": "SaaS Workflow Breakdown",
  "caption": "Full toolkit -> https://aff.mekongmind.com/api/track/Ab12Cd34?cid=cmp_01"
}
\`\`\`
- **Option B — 5-Minute Personal Google Cloud YouTube OAuth (\`youtube_oauth\` BYOK, 10,000 Free Quota/Day):**
  1. Open Google Cloud Console -> Create/select a project -> Enable **YouTube Data API v3**.
  2. Configure OAuth Consent Screen -> Create **OAuth 2.0 Client ID (Web application)**.
  3. Add Authorized Redirect URI: \`https://aff.mekongmind.com/api/oauth/youtube/callback\`.
  4. Paste \`Client ID\` and \`Client Secret\` into Sophia Settings to unlock your dedicated **10,000 free quota units/day (= 6 Shorts/day free forever)** with zero shared-app throttling.

## Direct Provider Unit-Cost Comparison (60-Second Short)
| Render Mode | Architecture | Direct BYOK Cost | Best Use Case |
|---|---|---|---|
| **Hybrid 12s/48s (Recommended)** | 12s HeyGen Avatar Hook + 48s Flux Schnell B-Roll + ElevenLabs + fal compose | **~$0.45 / video** | High-volume testing & scaling 1,000+ accounts |
| **Standard 60s** | Full 60s HeyGen Talking Avatar + ElevenLabs + fal compose | **~$2.00 / video** | Flagship authority explainer & pinned channel trailer |

## Zero-Downtime Key Rotation SOP
1. Open \`/dashboard/settings\` (or \`/dashboard/settings/providers\`).
2. Paste the new provider key (and updated \`voice_id\` / \`avatar_id\` if rotating ElevenLabs or HeyGen).
3. Click **Save & Verify**. Sophia probes the upstream provider endpoint; on HTTP 200, the old ciphertext is atomically overwritten with zero plaintext retention.
4. If a provider Circuit Breaker tripped to \`OPEN\` after an expired key, saving a valid key and running a verification probe resets the circuit to \`CLOSED\`.
`,
  contentVi: `# 03. Làm Chủ 4 Khóa BYOK & Bài Toán Chi Phí Gốc

## Nguyên Tắc Sản Xuất: Mô Hình BYOK 3 Tầng Pure-Data (Fail-Closed, Không Mock)
Dây chuyền dựng video KOL thực tế không dùng giọng đọc giả lập hay fallback 1 khóa. Theo **Nguyên tắc Pure-Data Zero-COGS**, Sophia chỉ lưu dữ liệu văn bản/JSON thuần (~3 KB/chiến dịch trong D1) và không bao giờ giữ hộ hay đội giá lưu trữ MP3/MP4. Mỗi tài khoản trả trực tiếp cho nhà cung cấp với **0% phí đội giá từ Sophia**; toàn bộ khóa được bảo vệ bằng **Mã hóa Phong bì AES-256-GCM** trên Cloudflare D1.

## Tầng 1: Bộ 4 Khóa AI Bắt Buộc (Khởi Chạy Ngày 1 Trong 5 Phút)
| Nhà Cung Cấp | Vai Trò Trong Nhà Máy 8-Node | Cấu Hình Bắt Buộc |
|---|---|---|
| **OpenRouter** | Viết kịch bản, Hook Vault & thẩm định Miếu Toán | API Key (\`sk-or-v1-...\`) |
| **ElevenLabs** | Giọng đọc đa ngôn ngữ & track lip-sync chuẩn | API Key + \`voice_id\` thật (lấy tại ElevenLabs Voices -> Voice ID) |
| **HeyGen** | Tạo đoạn MC KOL ảo nói chuyện | API Key + \`avatar_id\` thật (lấy tại danh sách Avatar HeyGen) |
| **fal.ai** | Sinh B-Roll Flux Schnell, ghép \`fal-ai/ffmpeg-api/compose\` & staging \`v3.fal.media\` 7 ngày | API Key (ghép Cloud-to-Cloud chuẩn mili-giây & giữ link CDN 7 ngày) |

## Tầng 2: Kho MP4 Vĩnh Viễn Miễn Phí 10 GB Trên Cloudflare R2 (BYOS — \`/dashboard/settings/storage\`)
Mặc định MP4 nằm trên CDN \`v3.fal.media\` / HeyGen trong ~7 ngày (tự đăng ngay hoặc bấm Tải MP4 trực tiếp). Nếu muốn lưu trữ MP4 gốc vĩnh viễn **miễn phí 10 GB/tháng trọn đời + $0 phí egress**, hãy gắn Cloudflare R2 của riêng bạn (hoặc AWS S3 / Backblaze B2) trong 4 bước:
1. Mở Cloudflare Dashboard -> **R2 Object Storage** -> Tạo bucket mới (ví dụ: \`my-kol-videos\`).
2. Vào **Settings** của bucket -> Bật **Public Development URL** (\`https://pub-xxx.r2.dev\`) hoặc gắn tên miền riêng làm \`Public Base URL\`.
3. Bấm **Manage R2 API Tokens** -> Tạo token có quyền **Object Read & Write** cho bucket đó -> Sao chép \`Access Key ID\`, \`Secret Access Key\` và S3 Endpoint (\`https://<ACCOUNT_ID>.r2.cloudflarestorage.com\`).
4. Dán vào \`/dashboard/settings/storage\`, bật **Bật lưu trữ riêng (BYOS)** rồi bấm **Lưu** — toàn bộ MP4 mới sẽ lưu thẳng vào R2 của bạn.

## Tầng 3: Phân Phối Không Giới Hạn (Social Relay BYOK & YouTube OAuth App Riêng)
- **Cách A — Social Relay BYOK Không Nghẽn Băng Thông** (\`Upload-Post\`, \`Late\`, \`Postiz\`, hoặc \`Custom Webhook\` cho n8n / Make / Google Drive): Sophia chỉ gửi **JSON 2 KB** chứa link MP4 CDN + tiêu đề + mô tả + CTA affiliate; relay của bạn tự kéo MP4 từ \`v3.fal.media\` hoặc R2 riêng để đăng đa kênh. Custom Webhook được ký bằng \`X-Sophia-Signature\` (HMAC-SHA256):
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
  1. Mở Google Cloud Console -> Chọn/tạo project -> Bật **YouTube Data API v3**.
  2. Cấu hình OAuth Consent Screen -> Tạo **OAuth 2.0 Client ID (Web application)**.
  3. Thêm Authorized Redirect URI: \`https://aff.mekongmind.com/api/oauth/youtube/callback\`.
  4. Dán \`Client ID\` và \`Client Secret\` vào Cài đặt Sophia để nhận **10.000 đơn vị quota Google miễn phí/ngày (= 6 Shorts/ngày miễn phí trọn đời)**, không bị bóp băng thông dùng chung.

## Bảng So Sánh Chi Phí Gốc Trực Tiếp (Video 60 Giây)
| Chế Độ Dựng | Kiến Trúc Kết Xuất | Chi Phí BYOK Gốc | Khi Nào Dùng |
|---|---|---|---|
| **Hybrid 12s/48s (Khuyên dùng)** | 12s Avatar mở đầu + 48s B-Roll Flux Schnell + ElevenLabs + fal compose | **~$0.45 / video** | Test hook diện rộng & scale 1.000+ tài khoản |
| **Standard 60s** | 60s Full HeyGen Avatar + ElevenLabs + fal compose | **~$2.00 / video** | Video thương hiệu chủ lực & video ghim đầu kênh |

## Quy Trình Xoay Vòng Khóa Không Gián Đoạn
1. Vào \`/dashboard/settings\` (hoặc \`/dashboard/settings/providers\`).
2. Dán khóa API mới (và cập nhật \`voice_id\` / \`avatar_id\` nếu đổi tài khoản ElevenLabs/HeyGen).
3. Bấm **Lưu & Kiểm tra**. Hệ thống gọi kiểm chứng trực tiếp tới nhà cung cấp; khi đạt HTTP 200, bản mã cũ được ghi đè an toàn.
4. Nếu Circuit Breaker từng ngắt sang trạng thái \`OPEN\` do khóa cũ hết hạn, hãy lưu khóa mới hợp lệ để khôi phục về \`CLOSED\`.
`,
};
