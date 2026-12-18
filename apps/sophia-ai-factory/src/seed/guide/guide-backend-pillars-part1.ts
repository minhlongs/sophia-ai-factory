/**
 * guide-backend-pillars-part1.ts
 * Pillars 1 to 4: BYOK, Hybrid Video, Affiliate Dual-Domain, CEO Governance.
 * Layer: seed/guide
 */

import type { BackendPillar } from './guide-backend-pillars';

export const GUIDE_BACKEND_PILLARS_PART1: readonly BackendPillar[] = [
  {
    id: 'byok-keys',
    number: 1,
    icon: '🔑',
    badge: 'BYOK 0% Markup',
    title: {
      vi: 'Quản Trị Khóa & Danh Tính (BYOK)',
      en: 'BYOK & Identity Management',
    },
    tag: {
      vi: '8+ Nhà cung cấp AI',
      en: '8+ AI Providers',
    },
    description: {
      vi: 'Khách hàng tự nhập chìa khóa API qua Setup Wizard một lần duy nhất. Nền tảng không bao giờ lưu trữ khóa dạng thô hay đội giá token qua credit trung gian.',
      en: 'Customers enter their own API keys via Setup Wizard once. The platform never stores plaintext keys or marks up token prices via intermediate credits.',
    },
    capabilities: [
      { vi: 'Bộ 4 khóa BYOK sản xuất bắt buộc: OpenRouter, ElevenLabs (voice_id), HeyGen (avatar_id), fal.ai (+ tùy chọn BYOS R2 10 GB miễn phí, Social Relay, YouTube OAuth riêng)', en: '4 required production BYOK keys: OpenRouter, ElevenLabs (voice_id), HeyGen (avatar_id), fal.ai (+ optional free 10 GB BYOS R2, Social Relay, personal YouTube OAuth)' },
      { vi: 'Kiến trúc Pure-Data Control Plane: Sophia chỉ lưu dữ liệu văn bản/JSON (~3 KB/run trên D1), không tích trữ hay đội giá lưu trữ MP3/MP4', en: 'Pure-Data Control Plane: Sophia stores only relational text/JSON (~3 KB/run in D1), never hoarding or marking up customer MP3/MP4 files' },
      { vi: 'Mã hóa AES-256-GCM cấp trường trên Cloudflare D1 + Circuit Breaker tự động ngắt khi provider báo AUTH_FAILURE hoặc RATE_LIMIT', en: 'Field-level AES-256-GCM encryption on Cloudflare D1 + automatic Circuit Breaker on AUTH_FAILURE or RATE_LIMIT' },
    ],
    representativeRoutes: [
      '/api/setup-wizard/save-credentials',
      '/api/setup-wizard/validate-key',
      '/api/user/byok',
      '/api/admin/circuit-breaker/reset',
    ],
    representativeJobs: [
      'token-refresh-cron.ts',
      'key-rotation-reencrypt.ts',
    ],
    safetyPillar: {
      vi: 'Chống rò rỉ khóa: Không có khóa nào lộ ra log hay client-side bundle.',
      en: 'Key Leak Prevention: Zero keys exposed to logs or client-side bundles.',
    },
  },
  {
    id: 'hybrid-video',
    number: 2,
    icon: '🎬',
    badge: '0% Hallucination',
    title: {
      vi: 'Dây Chuyền Dựng Video Hybrid Scene-Graph',
      en: 'Hybrid Scene-Graph Video Engine',
    },
    tag: {
      vi: '51 Ngành Nghề Đa Ngôn Ngữ',
      en: '51 Multilingual Niches',
    },
    description: {
      vi: 'Sản xuất video AI quy mô lớn không lộ mặt. Kết hợp video Avatar, giọng đọc biểu cảm và các thẻ dữ liệu Edge SVG Data Cards để triệt tiêu 100% ảo giác số liệu.',
      en: 'Scale faceless AI video production. Combines avatar video, emotive voices, and Edge SVG Data Cards to eliminate 100% of numerical hallucinations.',
    },
    capabilities: [
      { vi: 'Dựng Hybrid 12s Avatar + 48s Flux Schnell B-Roll (~$0.45/video) vs Standard 60s (~$2.00/video) với giọng đọc ElevenLabs chuẩn', en: 'Hybrid 12s Avatar + 48s Flux Schnell B-Roll (~$0.45/video) vs Standard 60s (~$2.00/video) with ElevenLabs lip-sync audio' },
      { vi: 'Ghép đa lớp qua fal-ai/ffmpeg-api/compose, chèn phụ đề .vtt động và Proof Cards 0% ảo giác giá', en: 'Keyframe assembly via fal-ai/ffmpeg-api/compose, dynamic .vtt captions & 0% hallucination Proof Cards' },
      { vi: 'Vòng lặp 80/20 Chính/Kỳ Hook Vault tự động nhân bản hook thắng và thử nghiệm góc nhìn mới', en: '80/20 Chính/Kỳ Hook Vault loop scales winning hooks while testing 20% experimental angles' },
    ],
    representativeRoutes: [
      '/api/v1/video/autonomous',
      '/api/videos',
      '/api/video-templates',
      '/api/voice/clone',
    ],
    representativeJobs: [
      'autonomous-video-pipeline-job.ts',
      'video-splittest-evaluation-job.ts',
      'thumbnail-ab-selector.ts',
    ],
    safetyPillar: {
      vi: '0% Hallucination: Biểu đồ tài chính và tỷ lệ phần trăm được kết xuất bằng mã nguồn SVG thật.',
      en: '0% Hallucination: Financial charts and percentages rendered via raw deterministic SVG.',
    },
  },
  {
    id: 'affiliate-dual-domain',
    number: 3,
    icon: '💰',
    badge: '100% Thuộc Về Bạn',
    title: {
      vi: 'Cỗ Máy Affiliate 10 Mạng & Domain B',
      en: '10-Network Affiliate & Domain B Engine',
    },
    tag: {
      vi: '0% Phí Nền Tảng (Domain B)',
      en: '0% Platform Fee (Domain B)',
    },
    description: {
      vi: 'Tích hợp 10 mạng lưới tiếp thị liên kết hàng đầu. Tách biệt rạch ròi Domain A (hoa hồng nền tảng) và Domain B (100% hoa hồng trực tiếp thuộc về Workspace của bạn).',
      en: 'Integrates 10 top affiliate networks. Clean separation between Domain A (platform cut) and Domain B (100% workspace commission).',
    },
    capabilities: [
      { vi: 'Hỗ trợ SaaS định kỳ (PartnerStack, Rewardful, Dub, FirstPromoter, Tolt, Impact) & Crypto (Binance, Bybit, OKX, Coinbase)', en: 'Supports recurring SaaS (PartnerStack, Rewardful, Dub, FirstPromoter, Tolt, Impact) & Crypto (Binance, Bybit, OKX, Coinbase)' },
      { vi: 'Trang công khai KOL Toolkit Hub /c/[slug] & /c/[slug]/md (Anchor Stack 3 công cụ) + Sub-ID /api/track/[id]?cid=...', en: 'Public KOL Toolkit Hub /c/[slug] & /c/[slug]/md (3-tool Anchor Stack) + composite Sub-ID /api/track/[id]?cid=...' },
      { vi: 'Ràng buộc CHECK (platform_fee_cents = 0) cho Domain B + Cửu Biến giữ 21 ngày trial baking trước khi Stop-Loss', en: 'CHECK (platform_fee_cents = 0) on Domain B + 21-day SaaS trial-baking hold before Stop-Loss' },
    ],
    representativeRoutes: [
      '/api/track/[id]?cid=...',
      '/api/postback/[network] (Canonical)',
      '/c/[slug] & /c/[slug]/md',
      '/api/r/[code]',
    ],
    representativeJobs: [
      'auto-discover-affiliates.ts',
      'conversion-to-ledger.ts',
      'affiliate-nightly-risk.ts',
    ],
    safetyPillar: {
      vi: 'Bảo vệ nguồn thu: Sổ cái bất biến Event Sourcing, không bao giờ trừ chiết khấu trên Domain B.',
      en: 'Revenue Protection: Immutable Event Sourcing ledger, zero platform deduction on Domain B.',
    },
  },
  {
    id: 'ceo-governance',
    number: 4,
    icon: '🛡️',
    badge: 'Mã Băm Bất Biến',
    title: {
      vi: 'Cổng Phê Duyệt Giám Đốc (CEO Governance)',
      en: 'CEO Approval Governance Gate',
    },
    tag: {
      vi: 'Khóa SHA-256 Chống Sửa Trộm',
      en: 'Tamper-Proof SHA-256 Lock',
    },
    description: {
      vi: 'Mọi chiến dịch tự động trước khi xuất bản hoặc tạo link tiếp thị đều phải qua Cổng duyệt của CEO với chữ ký mã băm SHA-256 bất biến trên toàn bộ nội dung.',
      en: 'Every autonomous campaign must pass the CEO Governance Gate with a tamper-proof SHA-256 payload hash before publishing or link creation.',
    },
    capabilities: [
      { vi: 'Khóa chặt payload_sha256; từ chối xuất bản ngay lập tức nếu nội dung bị thay đổi sau khi duyệt', en: 'Locks payload_sha256; instantly rejects publishing if content drifts after approval' },
      { vi: 'Cơ chế tự động hủy chiến dịch quá hạn (Approval Timeout Cron) để bảo vệ ngân sách', en: 'Automated timeout reaper (Approval Timeout Cron) to guard operational budgets' },
      { vi: 'Nhật ký kiểm toán Audit Ledger không thể xóa sửa lưu vết thời gian và người phê duyệt', en: 'Append-only Audit Ledger preserving timestamp and approver identity' },
    ],
    representativeRoutes: [
      '/api/approvals',
      '/api/approvals/[id]',
      '/api/publish/approve',
      '/api/audit',
    ],
    representativeJobs: [
      'agent-approval-gate.ts',
      'approval-timeout-cron.ts',
      'agent-rollback-cron.ts',
    ],
    safetyPillar: {
      vi: 'An toàn thương hiệu: Đảm bảo không có video hay liên kết nào ra mắt mà không có sự đồng thuận của CEO.',
      en: 'Brand Safety: Guarantees zero unverified videos or links reach live distribution channels.',
    },
  },
];
