/**
 * SOP 06: Self-Serve Creator & Operator Top-12 Troubleshooting Playbook.
 * Layer: tree (Domain operations; imports only from @/seed)
 *
 * @module tree/handover/runbook/sop-06-troubleshooting
 */

import type { RunbookContent } from '@/seed/handover/handover-types';

export const SOP_06_TROUBLESHOOTING: RunbookContent = {
  id: 'sop-06',
  slug: 'troubleshooting',
  number: '06',
  titleEn: '06. Top-12 Creator & Operator Troubleshooting Playbook',
  titleVi: '06. Xử Lý 12 Mã Lỗi Tự Phục Vụ Cho Creator & Operator',
  summaryEn: 'Instant self-serve fixes for ELEVENLABS_VOICE_NOT_FOUND, HEYGEN_AVATAR_INVALID, FAL_COMPOSE_ERROR, VIETNAM_PROMOTIONAL_BAN, JURISDICTION_UNASSESSED_OR_BLOCKED, PROHIBITED_FINANCIAL_CLAIM, PERSONA_NICHE_MISMATCH, APPROVAL_HASH_DRIFT, GEO_BLOCKED_VN, YOUTUBE_OAUTH_EXPIRED, S2S_SIGNATURE_MISMATCH, and Circuit Breaker OPEN.',
  summaryVi: 'Hướng dẫn tự khắc phục 12 mã lỗi phổ biến: ELEVENLABS_VOICE_NOT_FOUND, HEYGEN_AVATAR_INVALID, FAL_COMPOSE_ERROR, VIETNAM_PROMOTIONAL_BAN, JURISDICTION_UNASSESSED_OR_BLOCKED, PROHIBITED_FINANCIAL_CLAIM, PERSONA_NICHE_MISMATCH, APPROVAL_HASH_DRIFT, GEO_BLOCKED_VN, YOUTUBE_OAUTH_EXPIRED, S2S_SIGNATURE_MISMATCH và Circuit Breaker OPEN.',
  category: 'Incident Response',
  readTimeMinutes: 18,
  tags: ['troubleshooting', 'errors', 'compliance', 'byok', 'geo-block', 's2s'],
  author: 'Sophia Site Reliability',
  lastVerified: '2026-12-18',
  contentEn: `# 06. Top-12 Creator & Operator Troubleshooting Playbook

## Self-Serve Creator Error Codes (1–10)
1. **\`ELEVENLABS_VOICE_NOT_FOUND\`**: Configured \`voice_id\` does not exist or belongs to another ElevenLabs account. Copy an active Voice ID from ElevenLabs Voices and update \`/dashboard/settings\` + \`/dashboard/personas\`.
2. **\`HEYGEN_AVATAR_INVALID\`**: \`avatar_id\` is inactive or lacks API access on your HeyGen plan. Pick a valid API-enabled Avatar ID in HeyGen and re-save in \`/dashboard/settings\`.
3. **\`FAL_COMPOSE_ERROR\`**: Upstream \`fal-ai/ffmpeg-api/compose\` rejected a missing/expired source clip or insufficient fal.ai balance. Top up fal.ai credits and retry the render in Niche Studio.
4. **\`VIETNAM_PROMOTIONAL_BAN\`**: Triggered when \`niche = crypto_global\` and \`targetJurisdiction = VN\` (Decree 52/2024/ND-CP). **This is an audience compliance rule, NOT a VN IP block.** Switch niche to \`saas_global\` OR set \`targetJurisdiction\` to \`US\`, \`EU\`, or \`JP\`.
5. **\`JURISDICTION_UNASSESSED_OR_BLOCKED\`**: Triggered when \`crypto_global\` is left on \`GLOBAL\` or set to \`SG\` (MAS PSN08). Explicitly choose \`US\`, \`EU\`, or \`JP\`, or switch to \`saas_global\`.
6. **\`PROHIBITED_FINANCIAL_CLAIM\`**: Script contains banned guaranteed-return phrasing (e.g., "guaranteed 10x", "risk-free profit"). Rewrite the hook to focus on verified workflow benefits and Proof Cards.
7. **\`PERSONA_NICHE_MISMATCH\`**: Selected KOL Persona is locked to a different niche than the campaign. Pick a matching Persona in \`/dashboard/personas\` or match the campaign niche.
8. **\`APPROVAL_HASH_DRIFT\`**: Caption, link, or video payload changed after CEO SHA-256 approval. Re-submit and re-approve at \`/dashboard/approvals\` or via \`@Sophia_Bbot\`.
9. **\`GEO_BLOCKED_VN\`**: Vietnam Edge Geo-Block is enabled and your dynamic VN IP is not allowlisted. Open your issued \`/api/geo-bypass/redeem?token=...\` link once on that browser to store the \`sophia_geo_pass\` cookie.
10. **\`YOUTUBE_OAUTH_EXPIRED\`**: Google OAuth refresh token was revoked or expired. Reconnect your YouTube channel under \`/dashboard/settings/channels\`.

## Attribution & Platform Infra Diagnostics (11–12)
11. **\`S2S_SIGNATURE_MISMATCH\`**: Affiliate network webhook HMAC secret does not match the secret configured in Sophia. Verify the exact signing secret for \`/api/postback/{network}\` and replay the test event.
12. **Circuit Breaker \`OPEN\` / D1 & Auth (\`INVALID_ORIGIN\`)**:
    - **Circuit Breaker \`OPEN\`**: Triggered by \`AUTH_FAILURE\` (invalid BYOK key) or \`RATE_LIMIT\`. Fix the upstream key/quota in \`/dashboard/settings\` or reset via \`/api/admin/circuit-breaker/reset\`.
    - **Better Auth 403 \`INVALID_ORIGIN\`**: Ensure your custom domain is in \`CANONICAL_TRUSTED_ORIGINS\` and \`BETTER_AUTH_URL\` matches.
    - **D1 \`SQLITE_BUSY\`**: \`withD1Retry()\` retries 3x automatically; keep batch writes atomic.

## Pure-Data BYOK Storage & Distribution Error Codes (13–16)
13. **\`PROVIDER_VIDEO_URL_EXPIRED\`**: Default \`v3.fal.media\` / HeyGen CDN links stay live for ~7 days. Auto-publish immediately after CEO Approval, click **Direct Download MP4** within 7 days, or enable your free 10 GB **Cloudflare R2 (BYOS)** vault at \`/dashboard/settings/storage\` for permanent raw MP4 retention.
14. **\`BYOS_R2_ENDPOINT_OR_CORS_INVALID\`**: Your custom R2/S3 credentials failed upload or public URL verification. Confirm S3 Endpoint matches \`https://<ACCOUNT_ID>.r2.cloudflarestorage.com\`, bucket name is exact, API token has **Object Read & Write**, and \`Public Base URL\` (\`https://pub-xxx.r2.dev\` or custom domain) is enabled in Cloudflare R2 Settings.
15. **\`SOCIAL_RELAY_AUTH_OR_WEBHOOK_ERROR\`**: Social Relay (\`Upload-Post\`, \`Late\`, \`Postiz\`, or \`Custom Webhook\`) returned HTTP 401/403/5xx. Re-verify your API key/profile ID in Setup Wizard or confirm your n8n/Make HTTPS webhook URL accepts POST JSON signed with \`X-Sophia-Signature\`.
16. **\`YOUTUBE_QUOTA_EXCEEDED\`**: Shared YouTube quota reached its daily cap. Configure your personal **Google Cloud YouTube OAuth (\`youtube_oauth\` BYOK)** Client ID & Secret with redirect URI \`https://aff.mekongmind.com/api/oauth/youtube/callback\` to unlock 10,000 dedicated free daily quota units (= 6 Shorts/day).
`,
  contentVi: `# 06. Xử Lý 12 Mã Lỗi Tự Phục Vụ Cho Creator & Operator

## 10 Mã Lỗi Tự Phục Vụ Của Creator (1–10)
1. **\`ELEVENLABS_VOICE_NOT_FOUND\`**: \`voice_id\` không tồn tại hoặc không thuộc tài khoản ElevenLabs hiện tại. Lấy lại Voice ID đang hoạt động trên ElevenLabs và cập nhật tại \`/dashboard/settings\` + \`/dashboard/personas\`.
2. **\`HEYGEN_AVATAR_INVALID\`**: \`avatar_id\` hết hiệu lực hoặc gói HeyGen không hỗ trợ API cho avatar này. Chọn Avatar ID hợp lệ trên HeyGen và lưu lại tại \`/dashboard/settings\`.
3. **\`FAL_COMPOSE_ERROR\`**: \`fal-ai/ffmpeg-api/compose\` báo lỗi do hết số dư fal.ai hoặc clip đầu vào hết hạn. Nạp thêm số dư fal.ai và bấm chạy lại trong Niche Studio.
4. **\`VIETNAM_PROMOTIONAL_BAN\`**: Xảy ra khi chọn \`crypto_global\` với thị trường mục tiêu \`VN\` (Nghị định 52/2024/NĐ-CP). **Đây là luật kiểm duyệt thị trường khán giả, KHÔNG phải chặn IP Việt Nam.** Hãy đổi sang \`saas_global\` HOẶC đổi \`targetJurisdiction\` sang \`US\`, \`EU\`, hoặc \`JP\`.
5. **\`JURISDICTION_UNASSESSED_OR_BLOCKED\`**: Xảy ra khi chạy \`crypto_global\` nhưng để \`GLOBAL\` hoặc \`SG\` (MAS PSN08). Hãy chọn rõ \`US\`, \`EU\`, \`JP\` hoặc chuyển sang \`saas_global\`.
6. **\`PROHIBITED_FINANCIAL_CLAIM\`**: Kịch bản chứa cụm từ cam kết lợi nhuận cấm ("chắc thắng", "lãi 10x không rủi ro"). Hãy sửa hook tập trung vào tính năng thực tế và Proof Cards.
7. **\`PERSONA_NICHE_MISMATCH\`**: KOL Persona đang khóa ngách khác với chiến dịch. Chọn Persona cùng ngách tại \`/dashboard/personas\`.
8. **\`APPROVAL_HASH_DRIFT\`**: Nội dung video/caption/link bị sửa sau khi CEO đã duyệt SHA-256. Cần duyệt lại 1 chạm tại \`/dashboard/approvals\` hoặc \`@Sophia_Bbot\`.
9. **\`GEO_BLOCKED_VN\`**: Cổng chặn IP Việt Nam đang bật và IP động của bạn chưa nằm trong danh sách cho phép. Mở liên kết \`/api/geo-bypass/redeem?token=...\` đã được cấp 1 lần trên trình duyệt để lưu cookie \`sophia_geo_pass\`.
10. **\`YOUTUBE_OAUTH_EXPIRED\`**: Token kết nối YouTube đã hết hạn hoặc bị thu hồi. Kết nối lại kênh YouTube tại \`/dashboard/settings/channels\`.

## Đối Soát S2S & Hạ Tầng Nền Tảng (11–12)
11. **\`S2S_SIGNATURE_MISMATCH\`**: Khóa bí mật HMAC giữa mạng Affiliate và Sophia không khớp. Kiểm tra lại secret cho endpoint \`/api/postback/{network}\` và gửi lại webhook kiểm tra.
12. **Circuit Breaker \`OPEN\` / D1 & Auth (\`INVALID_ORIGIN\`)**:
    - **Circuit Breaker \`OPEN\`**: Do khóa BYOK sai (\`AUTH_FAILURE\`) hoặc vượt hạn mức (\`RATE_LIMIT\`). Cập nhật khóa hợp lệ tại \`/dashboard/settings\` hoặc đặt lại tại \`/api/admin/circuit-breaker/reset\`.
    - **Better Auth 403 \`INVALID_ORIGIN\`**: Kiểm tra \`BETTER_AUTH_URL\` và đảm bảo tên miền riêng nằm trong \`CANONICAL_TRUSTED_ORIGINS\`.
    - **D1 \`SQLITE_BUSY\`**: \`withD1Retry()\` tự động thử lại 3 lần; tách các thao tác ghi lớn thành lệnh nguyên tử.

## Mã Lỗi Lưu Trữ BYOS R2 & Phân Phối Pure-Data (13–16)
13. **\`PROVIDER_VIDEO_URL_EXPIRED\`**: Link CDN mặc định của \`v3.fal.media\` / HeyGen chỉ giữ ~7 ngày. Hãy tự động đăng ngay sau khi duyệt CEO, bấm **Tải MP4 trực tiếp** trong 7 ngày, hoặc bật kho **Cloudflare R2 (BYOS) 10 GB miễn phí** tại \`/dashboard/settings/storage\` để lưu trữ MP4 gốc vĩnh viễn.
14. **\`BYOS_R2_ENDPOINT_OR_CORS_INVALID\`**: Cấu hình R2/S3 riêng không thể ghi file hoặc thiếu link public. Kiểm tra lại S3 Endpoint đúng mẫu \`https://<ACCOUNT_ID>.r2.cloudflarestorage.com\`, đúng tên bucket, API token có quyền **Object Read & Write**, và đã bật \`Public Base URL\` (\`https://pub-xxx.r2.dev\` hoặc tên miền riêng) trong Cloudflare R2 Settings.
15. **\`SOCIAL_RELAY_AUTH_OR_WEBHOOK_ERROR\`**: Social Relay (\`Upload-Post\`, \`Late\`, \`Postiz\` hoặc \`Custom Webhook\`) trả về lỗi HTTP 401/403/5xx. Kiểm tra lại khóa API/Profile ID tại Setup Wizard hoặc xác nhận webhook HTTPS (n8n/Make) nhận POST JSON có chữ ký \`X-Sophia-Signature\`.
16. **\`YOUTUBE_QUOTA_EXCEEDED\`**: Hạn mức YouTube dùng chung đã chạm trần trong ngày. Chuyển sang **Google Cloud YouTube OAuth App riêng (\`youtube_oauth\` BYOK)** với Redirect URI \`https://aff.mekongmind.com/api/oauth/youtube/callback\` để nhận 10.000 quota miễn phí/ngày (= 6 Shorts/ngày trọn đời).
`,
};
