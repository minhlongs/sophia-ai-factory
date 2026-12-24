/**
 * SOP 03: BYOK AI Key Management & Zero-Downtime Rotation.
 * Layer: tree (Domain operations; imports only from @/seed)
 *
 * @module tree/handover/runbook/sop-03-byok-key-rotation
 */

import type { RunbookContent } from '@/seed/handover/handover-types';

export const SOP_03_BYOK_ROTATION: RunbookContent = {
  id: 'sop-03',
  slug: 'byok-key-rotation',
  number: '03',
  titleEn: '03. BYOK AI Key Management & Zero-Downtime Rotation',
  titleVi: '03. Quản Lý & Xoay Vòng Khóa AI BYOK Không Gián Đoạn',
  summaryEn:
    'Safely store, verify, and rotate your primary 1-Key $10 FAL_KEY, optional WaveSpeedAI/Replicate TRIAD-1 failover keys, and optional OpenRouter/ElevenLabs/HeyGen overrides using AES-256-GCM encryption.',
  summaryVi:
    'Lưu trữ, xác thực và xoay vòng khóa chính 1-Key $10 FAL_KEY, khóa dự phòng đa đám mây WaveSpeedAI/Replicate TRIAD-1 cùng các khóa override tùy chọn OpenRouter/ElevenLabs/HeyGen an toàn với mã hóa AES-256-GCM.',
  category: 'Security & Governance',
  readTimeMinutes: 12,
  tags: [
    'byok',
    'security',
    'rotation',
    'fal-ai',
    'wavespeed',
    'replicate',
    'openrouter',
    'elevenlabs',
    'heygen',
  ],
  author: 'Sophia Platform Engineering',
  lastVerified: '2026-12-23',
  contentEn: `# 03. BYOK AI Key Management & Zero-Downtime Rotation

## 1. Objective
Rotate any workspace AI credential (\`FAL_KEY\`, \`WaveSpeedAI\`, \`Replicate\`, or optional overrides) with zero render downtime, zero plaintext logging, and automatic Circuit Breaker recovery.

## 2. Pre-Flight Checklist
- Owner or Admin RBAC role in your Sophia workspace.
- Access to the upstream provider console (\`fal.ai/dashboard/keys\`, WaveSpeedAI, Replicate, etc.) to mint a replacement key **before** revoking the old key.
- Every key is encrypted with **AES-256-GCM** before persistence in Cloudflare D1 (\`user_api_keys\`).

## 3. Supported AI Providers (1-Key Primary + Multi-Cloud Failover + Overrides)
| Provider | Role | Scope / Capabilities |
|---|---|---|
| **Fal.ai (\`fal\`)** | **Primary 1-Key ($10 Pay-As-You-Go, Auto-Topup OFF)** | \`fal-ai/any-llm\`, 12-language \`MiniMax Speech-02 Turbo\`, \`fal-ai/wizper\` STT, \`Kling AI Avatar v2\` → \`OmniHuman v2\`, \`Veo 3.1\`, \`fal-ai/ffmpeg-api/compose\` |
| **WaveSpeedAI (\`wavespeed\`)** | *Optional TRIAD-1 Failover (#2)* | SSRF-hardened failover for \`talking_head\` & \`cinema_broll\` |
| **Replicate (\`replicate\`)** | *Optional TRIAD-1 Failover (#3)* | Tertiary aggregator failover |
| **OpenRouter (\`openrouter\`) / ElevenLabs (\`elevenlabs\`) / HeyGen (\`heygen\`)** | *Optional Studio Overrides* | Direct LLM, custom voice clone, or Tab 4 legacy HeyGen avatar |

## 4. Zero-Downtime Key Rotation Procedure
1. Open \`/dashboard/handover\` → **Credential Rotation** tab (or \`/dashboard/settings?tab=apiKeys\`).
2. Generate a new API key in the upstream provider dashboard **before** revoking the old key.
3. Paste the new key into the rotation form and click **Verify & Rotate**.
4. Sophia runs a live ping probe against the upstream endpoint before atomically overwriting the D1 ciphertext.
5. Once status shows \`VERIFIED\`, safely revoke the old key in the upstream console.

## 5. Verification Proof & Circuit Breaker Recovery
- Provider badge displays \`VERIFIED\` with updated timestamp and masked suffix only.
- Any provider Circuit Breaker previously tripped to \`OPEN\` resets immediately to \`CLOSED\` upon successful verification probe.
`,
  contentVi: `# 03. Quản Lý & Xoay Vòng Khóa AI BYOK Không Gián Đoạn

## 1. Mục Tiêu
Xoay vòng mọi khóa AI của workspace (\`FAL_KEY\`, \`WaveSpeedAI\`, \`Replicate\` hoặc khóa override tùy chọn) không gây gián đoạn dây chuyền render, không ghi log bản rõ và tự khôi phục Circuit Breaker.

## 2. Checklist Tiền Kiểm (Pre-Flight)
- Có quyền RBAC \`owner\` hoặc \`admin\` trong workspace Sophia.
- Có quyền truy cập trang quản trị nhà cung cấp (\`fal.ai/dashboard/keys\`, WaveSpeedAI, Replicate...) để tạo khóa mới **trước khi** thu hồi khóa cũ.
- Mọi khóa được mã hóa chuẩn **AES-256-GCM** trước khi lưu vào Cloudflare D1 (\`user_api_keys\`).

## 3. Danh Mục Nhà Cung Cấp Hỗ Trợ (1-Key Chính + Failover Đa Đám Mây + Override)
| Nhà Cung Cấp | Vai Trò | Phạm Vi / Tính Năng |
|---|---|---|
| **Fal.ai (\`fal\`)** | **Khóa Chính 1-Key ($10 Pay-As-You-Go, tắt Auto-Topup)** | \`fal-ai/any-llm\`, \`MiniMax Speech-02 Turbo\` 12 ngôn ngữ, \`fal-ai/wizper\` STT, \`Kling AI Avatar v2\` → \`OmniHuman v2\`, \`Veo 3.1\`, \`fal-ai/ffmpeg-api/compose\` |
| **WaveSpeedAI (\`wavespeed\`)** | *Dự phòng TRIAD-1 (#2 tùy chọn)* | Dự phòng khóa SSRF cho \`talking_head\` & \`cinema_broll\` |
| **Replicate (\`replicate\`)** | *Dự phòng TRIAD-1 (#3 tùy chọn)* | Tầng dự phòng tổng hợp thứ 3 |
| **OpenRouter (\`openrouter\`) / ElevenLabs (\`elevenlabs\`) / HeyGen (\`heygen\`)** | *Tùy chọn Override Studio* | LLM trực tiếp, voice clone riêng hoặc Tab 4 HeyGen cũ |

## 4. Quy Trình Xoay Vòng Khóa Không Gián Đoạn
1. Truy cập \`/dashboard/handover\` → thẻ **Xoay Vòng Khóa** (hoặc \`/dashboard/settings?tab=apiKeys\`).
2. Tạo khóa API mới trên trang quản trị nhà cung cấp **trước khi** xóa khóa cũ.
3. Dán khóa mới vào biểu mẫu và nhấn **Xác Thực & Xoay Vòng**.
4. Hệ thống kiểm tra kết nối trực tiếp tới nhà cung cấp trước khi ghi đè nguyên tử bản mã mới vào D1.
5. Sau khi trạng thái báo \`ĐÃ XÁC THỰC\`, bạn có thể thu hồi khóa cũ an toàn.

## 5. Bằng Chứng Xác Minh & Khôi Phục Circuit Breaker
- Thẻ nhà cung cấp hiển thị \`ĐÃ XÁC THỰC\` kèm dấu thời gian mới và chỉ hiện hậu tố đã che.
- Mọi Circuit Breaker từng chuyển \`OPEN\` do khóa hết hạn sẽ tự phục hồi ngay về \`CLOSED\` sau khi xác thực thành công.
`,
};
