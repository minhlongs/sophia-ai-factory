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

## Production Policy: Fail-Closed 4-Key Stack (Zero Mock Fallbacks)
Production KOL video synthesis rejects mock or single-key TTS fallbacks. Every creator workspace pays AI providers directly at **0% Sophia markup** using 4 encrypted BYOK keys stored with **Envelope Encryption (AES-256-GCM)** in Cloudflare D1 (never logged, never exposed to client bundles).

## The 4 Required BYOK Keys
| Provider | Role in 8-Node Factory | Required Config |
|---|---|---|
| **OpenRouter** | Script generation, Hook Vault & Miếu Toán analysis | API Key (\`sk-or-v1-...\`) |
| **ElevenLabs** | Multilingual voiceover & lip-sync audio track | API Key + valid \`voice_id\` (from Voices -> Voice ID; never use a placeholder ID) |
| **HeyGen** | Talking KOL Avatar clip generation | API Key + valid \`avatar_id\` (from HeyGen Avatars list) |
| **fal.ai** | Flux Schnell B-Roll frames & \`fal-ai/ffmpeg-api/compose\` | API Key (enables keyframe-aligned single-track composition) |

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

## Nguyên Tắc Sản Xuất: Đủ 4 Khóa Thực (Fail-Closed, Không Mock)
Dây chuyền dựng video KOL thực tế không dùng giọng đọc giả lập hay fallback 1 khóa. Mỗi tài khoản tự kết nối 4 khóa BYOK và trả trực tiếp cho nhà cung cấp với **0% phí đội giá từ Sophia**. Toàn bộ khóa được bảo vệ bằng **Mã hóa Phong bì AES-256-GCM** trên Cloudflare D1, tuyệt đối không ghi vào log và không lộ ra trình duyệt.

## Bộ 4 Khóa BYOK Bắt Buộc
| Nhà Cung Cấp | Vai Trò Trong Nhà Máy 8-Node | Cấu Hình Bắt Buộc |
|---|---|---|
| **OpenRouter** | Viết kịch bản, Hook Vault & thẩm định Miếu Toán | API Key (\`sk-or-v1-...\`) |
| **ElevenLabs** | Giọng đọc đa ngôn ngữ & track lip-sync chuẩn | API Key + \`voice_id\` thật (lấy tại ElevenLabs Voices -> Voice ID) |
| **HeyGen** | Tạo đoạn MC KOL ảo nói chuyện | API Key + \`avatar_id\` thật (lấy tại danh sách Avatar HeyGen) |
| **fal.ai** | Sinh ảnh B-Roll Flux Schnell & ghép \`fal-ai/ffmpeg-api/compose\` | API Key (ghép keyframe chính xác theo mili-giây) |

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
