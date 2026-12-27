/**
 * Curated Sophia Comparison Entries (preserved for backward compatibility).
 *
 * Layer: tree/affiliate/geo-landing (imports seed & sibling tree only)
 * @module tree/affiliate/geo-landing/geo-affiliate-curated-comparisons
 */

export interface CuratedComparisonEntry {
  readonly h1Vi: string;
  readonly h1En: string;
  readonly tldrVi: readonly string[];
  readonly tldrEn: readonly string[];
  readonly faqQVi: string;
  readonly faqAVi: string;
  readonly faqQEn: string;
  readonly faqAEn: string;
  readonly evidenceDigestSha256: string;
}

export const CURATED_COMPARISONS: Readonly<Record<string, CuratedComparisonEntry>> = {
  'sophia-vs-heygen-saas': {
    h1Vi: 'Sophia AI Factory vs HeyGen SaaS (2027): Studio 4K BYOK ~$2.17 Hay Gói Credit Theo Phút?',
    h1En: 'Sophia AI Factory vs HeyGen SaaS (2027): ~$2.17 BYOK 4K Studio or Per-Minute Credits?',
    tldrVi: [
      'Mô hình chi phí: HeyGen thu phí gói tháng theo phút/credit và hết kỳ mất hạn mức; Sophia chạy 1-Key $10 FAL_KEY BYOK dựng trọn bộ 4K 1-Long (16:9 Corner-PiP) + 3-Short (9:16) chỉ ~$2.17 kèm 7-day $0.00 stem cache.',
      'Chiến lược & Kiểm định: HeyGen tập trung dựng clip avatar đơn lẻ; Sophia bổ sung /zai-play (NO_ICP_NO_VIDEO_GATE), 347 kèo Direct-Brand SaaS, kiểm định đa phương thức @zai-suntzu 1:1 Microscope QA & Dual-Read GEO Hub.',
      'Phù hợp hai chiều: Chọn Sophia nếu bạn là team B2B SaaS affiliate hoặc agency cần sản xuất 4K đều đặn có đối soát bằng chứng; chọn HeyGen nếu bạn chỉ cần vài video avatar giới thiệu nhanh trong tháng.',
    ],
    tldrEn: [
      'Pricing Model: HeyGen bills recurring monthly plans tied to expiring per-minute credits; Sophia runs on 1-Key $10 FAL_KEY BYOK to ship a 4K 1-Long (16:9 Corner-PiP) + 3-Short (9:16) pack for ~$2.17 with a 7-day $0.00 stem cache.',
      'Strategy & QA Loop: HeyGen exports standalone avatar videos; Sophia adds /zai-play (NO_ICP_NO_VIDEO_GATE), 347 verified Direct-Brand SaaS deals, isolated @zai-suntzu 1:1 Microscope QA, and Dual-Read GEO pages.',
      'Two-Sided Fit: Best for B2B SaaS affiliate operators and growth agencies scaling verified product walkthroughs; not ideal if you only need an occasional standalone talking-head clip with zero workflow automation.',
    ],
    faqQVi: 'Sophia AI Factory khác gì HeyGen SaaS cho đội ngũ B2B SaaS affiliate?',
    faqAVi:
      'Sophia dùng 1 khóa $10 FAL_KEY BYOK (0% markup) để xuất bộ 4K 1-Long + 3-Short (~$2.17 + 7-day $0.00 cache), khóa ICP bằng /zai-play NO_ICP_NO_VIDEO_GATE, kiểm định qua @zai-suntzu và đối soát trên 347 kèo Direct-Brand SaaS.',
    faqQEn: 'How does Sophia AI Factory differ from HeyGen SaaS for B2B affiliate teams?',
    faqAEn:
      'Sophia uses 1-Key $10 FAL_KEY BYOK ($0 markup) to produce a 4K 1-Long + 3-Short Corner-PiP pack (~$2.17 + 7-day $0.00 stem cache), enforces /zai-play NO_ICP_NO_VIDEO_GATE and isolated @zai-suntzu QA, and maps 347 verified Direct-Brand SaaS deals.',
    evidenceDigestSha256: '11a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e01',
  },
  'sophia-vs-invideo': {
    h1Vi: 'Sophia AI Factory vs InVideo (2027): Trình Dựng Clip Nhanh Hay 5-Layer ZAiKit 4K Studio?',
    h1En: 'Sophia AI Factory vs InVideo (2027): Quick Prompt Editor or 5-Layer ZAiKit 4K Studio?',
    tldrVi: [
      'Mục đích cốt lõi: InVideo phù hợp tạo nhanh clip giải trí từ prompt; Sophia là 5-Layer ZAiKit 4K Studio chuyên biệt cho video sản phẩm B2B có quay UI 4K macOS Bézier cursor, 118 BPM speech-ducked BGM và đối soát bằng chứng.',
      'Chi phí & Quyền sở hữu: InVideo khóa hạn mức xuất theo gói tháng; Sophia mở lõi Apache-2.0 BYOC ($0 phí nền tảng) dùng 1-Key $10 FAL_KEY (~$2.17 cho bộ 4K 1-Long + 3-Short kèm 7-day $0.00 stem cache).',
      'Phù hợp hai chiều: Chọn Sophia cho phễu affiliate SaaS (347 kèo Direct-Brand + /zai-play NO_ICP_NO_VIDEO_GATE + Dual-Read GEO); chọn InVideo nếu bạn làm nội dung mạng xã hội tổng quát không cần quay UI sản phẩm.',
    ],
    tldrEn: [
      'Core Purpose: InVideo is a prompt-to-video editor for general social clips; Sophia is a 5-Layer ZAiKit 4K Studio built for B2B product walkthroughs with 4K macOS Bézier cursor capture, 118 BPM speech-ducked BGM, and claim reconciliation.',
      'Cost & Ownership: InVideo caps monthly export minutes; Sophia ships an Apache-2.0 BYOC core ($0 platform fee) powered by 1-Key $10 FAL_KEY (~$2.17 per 4K 1-Long + 3-Short pack + 7-day $0.00 stem cache).',
      'Two-Sided Fit: Best for B2B SaaS affiliate teams needing 347 verified Direct-Brand deals, /zai-play NO_ICP_NO_VIDEO_GATE, and Dual-Read GEO hubs; not ideal for casual stock-footage edits unrelated to software demos.',
    ],
    faqQVi: 'Tại sao đội ngũ SaaS affiliate chuyển từ InVideo sang Sophia AI Factory?',
    faqAVi:
      'Vì InVideo dừng ở file clip ghép stock không có bằng chứng UI thật; Sophia khóa ICP với /zai-play, xuất bộ 4K Corner-PiP (~$2.17 BYOK), kiểm định bằng @zai-suntzu Microscope QA và nối thẳng Dual-Read GEO.',
    faqQEn: 'Why do SaaS affiliate teams switch from InVideo to Sophia AI Factory?',
    faqAEn:
      'InVideo stops at stock-footage exports without live UI proof or deal governance; Sophia locks ICP via /zai-play, renders ~$2.17 4K Corner-PiP packs, runs @zai-suntzu Microscope QA, and publishes Dual-Read GEO pages.',
    evidenceDigestSha256: '22b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f02',
  },
  'byok-vs-credit-subscriptions': {
    h1Vi: 'BYOK (1-Key $10 FAL_KEY) vs Gói Thuê Bao Credit: Bài Toán Kinh Tế 4K Cho Team B2B (2027)',
    h1En: 'BYOK (1-Key $10 FAL_KEY) vs Credit Subscriptions: 4K Unit Economics for B2B Teams (2027)',
    tldrVi: [
      'Xóa bỏ thuế credit: Gói credit SaaS thường độn giá gốc AI gấp 3–5 lần và xóa hạn mức dư cuối tháng; BYOK dùng 1-Key $10 FAL_KEY trả đúng giá gốc (~$2.17 cho trọn bộ 4K 1-Long + 3-Short kèm 7-day $0.00 stem cache).',
      'Kiểm soát chi tiêu chủ động: Mọi chiến dịch đi qua /zai-play NO_ICP_NO_VIDEO_GATE ($0.00) và cổng duyệt người dùng Exit-7 trước khi gọi API render có phí, kết hợp đối soát 347 kèo Direct-Brand SaaS.',
      'Phù hợp hai chiều: Tốt nhất cho agency và nhà vận hành muốn tối ưu biên lợi nhuận với Setup Wizard 5 phút + @Sophia_Bbot; không lý tưởng nếu bạn muốn một gói trả trọn gói không cần tự nạp khóa API riêng.',
    ],
    tldrEn: [
      'Eliminates the Credit Tax: Credit subscriptions mark up underlying AI inference 3x–5x and expire unused minutes; 1-Key $10 FAL_KEY BYOK pays wholesale rates (~$2.17 per 4K 1-Long + 3-Short pack + 7-day $0.00 stem cache).',
      'Predictable Spend Governance: Every campaign clears /zai-play NO_ICP_NO_VIDEO_GATE ($0.00) and the Exit-7 human approval boundary before any paid render call, backed by 347 verified Direct-Brand SaaS deals.',
      'Two-Sided Fit: Best for agencies and B2B operators optimizing unit economics via the 5-minute Setup Wizard and @Sophia_Bbot; not ideal if you prefer an all-inclusive subscription without managing your own API key.',
    ],
    faqQVi: 'CEO không rành kỹ thuật có tự cài đặt 1-Key $10 FAL_KEY BYOK được không?',
    faqAVi:
      'Được — Setup Wizard hướng dẫn dán 1 khóa FAL_KEY ($10 Pay-As-You-Go, mã hóa AES-256-GCM, 0% markup) trong 5 phút và điều hành trực tiếp trên Web Studio hoặc Telegram @Sophia_Bbot.',
    faqQEn: 'Can a non-technical CEO set up 1-Key $10 FAL_KEY BYOK without developers?',
    faqAEn:
      'Yes — the 5-minute Setup Wizard guides you to paste a single $10 pay-as-you-go FAL_KEY (AES-256-GCM encrypted, 0% markup) and operate from the 4-Tab Web Studio or Telegram @Sophia_Bbot.',
    evidenceDigestSha256: '33c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f9003',
  },
  'submagic-vs-opusclip': {
    h1Vi: 'Submagic vs OpusClip (2027): Chọn Phụ Đề Viral + B-Roll Hay Cắt Clip Dài Tự Động?',
    h1En: 'Submagic vs OpusClip (2027): Viral Captions & Magic B-Roll or Long-to-Short Clipping?',
    tldrVi: [
      'Bài toán cốt lõi: Chọn Submagic ($19/tháng) nếu bạn đã có clip ngắn cần phụ đề hoạt hình, Magic B-Roll và nhịp zoom giữ chân người xem; chọn OpusClip ($15/tháng) nếu bạn tái chế podcast/webinar dài 30–60 phút thành nhiều Shorts.',
      'Điều khoản đối tác trực tiếp: Submagic trả 30% định kỳ qua FirstPromoter (cookie 60 ngày, mã SUBMAGIC30); OpusClip trả 25% định kỳ qua Rewardful (cookie 60 ngày, mã OPUS25).',
      'Khuyến nghị kết hợp: Các kênh affiliate hiệu suất cao thường cắt thô từ video dài bằng OpusClip rồi hoàn thiện phụ đề & B-roll bằng Submagic trước khi xuất bản.',
    ],
    tldrEn: [
      'Core Workflow Fit: Pick Submagic ($19/mo) to polish short-form clips with viral animated captions, Magic B-Roll, and retention zooms; pick OpusClip ($15/mo) to repurpose 30–60 min podcasts/webinars into vertical Shorts.',
      'Direct-Brand Partner Economics: Submagic pays 30% recurring on FirstPromoter (60-day cookie, code SUBMAGIC30); OpusClip pays 25% recurring on Rewardful (60-day cookie, code OPUS25).',
      'Stack Recommendation: High-converting affiliate channels clip long demos with OpusClip and finish retention styling in Submagic.',
    ],
    faqQVi: 'Nên chọn Submagic hay OpusClip để làm kênh YouTube Shorts & TikTok Affiliate?',
    faqAVi:
      'Nếu bạn quay clip demo ngắn 30–60 giây và cần phụ đề động + B-roll nhanh trong 2 phút, chọn Submagic ($19/tháng). Nếu bạn cắt hàng loạt từ webinar hoặc podcast dài, chọn OpusClip ($15/tháng).',
    faqQEn: 'Should affiliate creators choose Submagic or OpusClip for Shorts and TikTok?',
    faqAEn:
      'Choose Submagic ($19/mo) if you record punchy 30–60s demos and want instant animated captions plus Magic B-Roll. Choose OpusClip ($15/mo) if you repurpose long webinars or podcasts into multiple vertical clips.',
    evidenceDigestSha256: '44d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e704',
  },
  'tweethunter-vs-typefully': {
    h1Vi: 'TweetHunter vs Typefully (2027): Phễu Auto-DM Tăng Trưởng X Hay Trình Soạn Thảo Đa Kênh?',
    h1En: 'TweetHunter vs Typefully (2027): X Auto-DM Lead Funnel or Clean Cross-Platform Composer?',
    tldrVi: [
      'Giá & Tính năng cốt lõi: TweetHunter ($49/tháng) nổi bật với thư viện 3M+ bài viral, AI gợi ý nội dung và Auto-DM phễu lead chuyên sâu trên X; Typefully ($12/tháng) gọn nhẹ, hỗ trợ X, LinkedIn, Threads và Auto-Plug.',
      'Kinh tế đối tác trực tiếp: TweetHunter trả 40% định kỳ qua Rewardful (cookie 60 ngày, mã THUNTER40); Typefully trả 30% định kỳ qua Rewardful (cookie 60 ngày).',
      'Quyết định nhanh: Chọn TweetHunter khi X là kênh kéo khách hàng B2B chính cần Auto-DM; chọn Typefully nếu bạn đăng đều đa nền tảng với ngân sách tinh gọn.',
    ],
    tldrEn: [
      'Pricing & Core Strength: TweetHunter ($49/mo) leads on X-native growth with a 3M+ viral swipe library and Auto-DM lead capture; Typefully ($12/mo) wins on distraction-free drafting across X, LinkedIn, and Threads.',
      'Direct-Brand Partner Economics: TweetHunter pays 40% recurring via Rewardful (60-day cookie, code THUNTER40); Typefully pays 30% recurring via Rewardful (60-day cookie).',
      'Fast Decision: Pick TweetHunter for aggressive X Auto-DM lead funnels; pick Typefully for lean cross-platform founder distribution.',
    ],
    faqQVi: 'TweetHunter có đáng giá $49/tháng so với Typefully $12/tháng không?',
    faqAVi:
      'Đáng nếu bạn khai thác Auto-DM tặng tài liệu và nghiên cứu bài viral trên X mỗi ngày để tạo khách hàng SaaS; ngược lại, Typefully tiết kiệm hơn 4 lần cho nhu cầu lên lịch sạch trên X và LinkedIn.',
    faqQEn: 'Is TweetHunter worth $49/mo compared to Typefully at $12/mo?',
    faqAEn:
      'Yes if you rely on daily X viral research and Auto-DM lead magnets to drive SaaS trials; otherwise Typefully delivers clean cross-platform scheduling across X, LinkedIn, and Threads at a quarter of the price.',
    evidenceDigestSha256: '55e5f6a7b8c9d0e1f2a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f805',
  },
  'rewardful-vs-firstpromoter': {
    h1Vi: 'Rewardful vs FirstPromoter (2027): Hạ Tầng Affiliate Trực Tiếp Nào Tốt Nhất Cho SaaS Stripe?',
    h1En: 'Rewardful vs FirstPromoter (2027): Best Direct-Brand Stripe Affiliate Platform for SaaS?',
    tldrVi: [
      'Khởi chạy & Trải nghiệm: Rewardful ($49/tháng) nổi tiếng với thiết lập Stripe/Paddle siêu nhanh trong 15 phút, chống tự giới thiệu gọn gàng; FirstPromoter mạnh về phân tầng hoa hồng đa cấp, chiến dịch tùy biến và cổng đối tác có thương hiệu riêng.',
      'Phù hợp quy mô: Rewardful lý tưởng cho SaaS từ $0 đến $50K MRR muốn vận hành nhẹ nhàng (hoa hồng đối tác 25% định kỳ, mã REWARDFUL25); FirstPromoter phù hợp đội tăng trưởng SaaS cần nhiều chiến dịch, mã giảm giá phức tạp và webhook nâng cao.',
      'Chuyển đổi cho Creator Affiliate: Cả hai đều là hạ tầng Direct-Brand chuẩn thanh toán trực tiếp cho creator, không qua mạng trung gian cắt phí.',
    ],
    tldrEn: [
      'Setup & Flexibility: Rewardful ($49/mo) wins on 15-minute Stripe/Paddle onboarding and clean self-referral protection; FirstPromoter excels at multi-tier commission rules, custom partner portals, and advanced campaign logic.',
      'Stage Fit: Pick Rewardful for fast-moving SaaS teams prioritizing simplicity (25% recurring partner rate, code REWARDFUL25); pick FirstPromoter when you need complex multi-campaign partner tiers and granular webhook controls.',
      'Creator Alignment: Both operate as creator-direct SaaS attribution rails with zero custodial marketplace intermediaries.',
    ],
    faqQVi: 'Startup SaaS dùng Stripe nên chọn Rewardful hay FirstPromoter?',
    faqAVi:
      'Chọn Rewardful ($49/tháng) nếu bạn cần gắn Stripe và chạy ngay chương trình affiliate trong ngày; chọn FirstPromoter nếu bạn cần nhiều mức hoa hồng tùy chỉnh theo hiệu suất đối tác và cổng white-label sâu.',
    faqQEn: 'Should a Stripe SaaS startup pick Rewardful or FirstPromoter?',
    faqAEn:
      'Pick Rewardful ($49/mo) for the fastest Stripe/Paddle setup with minimal maintenance; pick FirstPromoter if you need tiered partner rewards, multi-campaign attribution, and deeper white-label portal controls.',
    evidenceDigestSha256: '66f6a7b8c9d0e1f2a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f80906',
  },
};
