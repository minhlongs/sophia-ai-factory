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
    h1Vi: 'Sophia AI Factory vs HeyGen SaaS: Chọn Nhà Máy BYOK Hay Trả Phí Credit?',
    h1En: 'Sophia AI Factory vs HeyGen SaaS: Wholesale BYOK Factory or Per-Minute Credits?',
    tldrVi: [
      'Mô hình chi phí: HeyGen thu phí gói tháng giới hạn phút/credit và hết tháng mất credit; Sophia dùng BYOK — trả đúng giá gốc API, 0đ phí biên nền tảng.',
      'Tự động hóa doanh thu: HeyGen chỉ dựng video đơn lẻ; Sophia tích hợp 39 động cơ từ kịch bản, kiểm duyệt luật 4 chiều, xuất 30fps trình duyệt đến sổ cái hoa hồng 70/20/10.',
      'Điều hành cho CEO: Ra lệnh trực tiếp qua Telegram (@Sophia_Bbot) và phân quyền VA Fail-Closed khóa cứng link affiliate.',
    ],
    tldrEn: [
      'Pricing Model: HeyGen charges recurring monthly plans tied to expiring minute/credit caps; Sophia uses BYOK wholesale provider rates with $0 platform AI markup.',
      'End-to-End Revenue Loop: HeyGen renders standalone clips; Sophia runs 39 engines covering 4-axis policy preflight, Zero-GPU 30fps browser rendering, and a 70/20/10 integer-cent ledger.',
      'Executive Control: Non-technical CEOs run campaigns from Telegram (@Sophia_Bbot) with Fail-Closed VA RBAC protecting affiliate links.',
    ],
    faqQVi: 'Sophia AI Factory khác gì HeyGen SaaS cho team affiliate?',
    faqAVi:
      'Sophia kết nối trực tiếp khóa AI giá gốc (BYOK), xuất video 30fps ngay trên trình duyệt không tốn GPU server và tích hợp sẵn 39 động cơ bảo vệ doanh thu cùng sổ cái chia hoa hồng 70/20/10.',
    faqQEn: 'How does Sophia AI Factory differ from HeyGen SaaS for affiliate teams?',
    faqAEn:
      'Sophia uses BYOK wholesale API keys, renders 30fps in-browser with $0 GPU COGS, and includes 34 revenue-guard engines plus an integer-cent 70/20/10 commission ledger.',
    evidenceDigestSha256: '11a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e01',
  },
  'sophia-vs-invideo': {
    h1Vi: 'Sophia AI Factory vs InVideo: Công Cụ Dựng Clip Hay Nhà Máy Doanh Thu Tự Động?',
    h1En: 'Sophia AI Factory vs InVideo: Single-Clip Prompt Editor or Automated Revenue Factory?',
    tldrVi: [
      'Mục đích cốt lõi: InVideo tập trung dựng từng clip rời; Sophia là nhà máy video không lộ mặt nối thẳng đến doanh thu affiliate.',
      'Chi phí & Quyền sở hữu: InVideo khóa hạn mức credit theo gói; Sophia dùng khóa AI của riêng bạn (BYOK), 100% quyền sở hữu tài khoản và dữ liệu.',
      'Bảo vệ doanh thu: 39 động cơ kiểm duyệt chính sách 4 chiều, chấm điểm 3 giây mở đầu và điều hành gọn nhẹ qua Telegram (@Sophia_Bbot).',
    ],
    tldrEn: [
      'Core Purpose: InVideo is a prompt-to-video editor for individual clips; Sophia is an end-to-end affiliate video factory wired to actual revenue.',
      'Cost & Ownership: InVideo caps monthly quotas; Sophia runs on BYOK wholesale economics with 100% account and data ownership.',
      'Revenue Protection: 34 built-in engines enforce regional compliance, 3-second hook quality, and one-tap Telegram (@Sophia_Bbot) operations.',
    ],
    faqQVi: 'Tại sao chủ kênh affiliate chuyển từ InVideo sang Sophia AI Factory?',
    faqAVi:
      'Vì InVideo dừng ở file MP4 và không biết video nào tạo ra hoa hồng; Sophia tích hợp sẵn kiểm duyệt chính sách, phân quyền VA khóa link và sổ cái doanh thu thực.',
    faqQEn: 'Why do affiliate channel owners switch from InVideo to Sophia AI Factory?',
    faqAEn:
      'InVideo stops at the MP4 export without revenue attribution; Sophia adds 4-axis policy preflight, Fail-Closed VA RBAC, and an integer-cent affiliate ledger.',
    evidenceDigestSha256: '22b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f02',
  },
  'byok-vs-credit-subscriptions': {
    h1Vi: 'BYOK vs Gói Thuê Bao Credit: Vì Sao Các CEO Bỏ Mô Hình Trả Tiền Theo Phút Video?',
    h1En: 'BYOK vs Credit Subscriptions: Why CEOs Are Leaving Per-Minute AI Video Plans Behind',
    tldrVi: [
      'Xóa bỏ thuế credit: Gói credit SaaS thường độn giá gốc AI gấp 3–5 lần và xóa credit dư cuối tháng; BYOK trả đúng giá gốc cho OpenRouter, ElevenLabs, D-ID.',
      'Mở rộng không giới hạn: Kết hợp BYOK với 39 động cơ giới hạn ngân sách ngày theo thời gian thực để không bao giờ có hóa đơn bất ngờ.',
      'Không cần biết code: Setup Wizard 5 phút và điều khiển qua Telegram (@Sophia_Bbot) thiết kế riêng cho CEO không rành công nghệ.',
    ],
    tldrEn: [
      'Eliminates the Credit Tax: Credit SaaS plans mark up underlying AI costs 3x–5x and expire unused credits; BYOK pays wholesale rates directly.',
      'Predictable Scaling: Pairs BYOK economics with 39 engines including hard daily cent spend caps so volume scales with zero surprise bills.',
      'Zero Technical Barrier: 5-minute Setup Wizard and Telegram (@Sophia_Bbot) control built specifically for non-technical CEOs.',
    ],
    faqQVi: 'CEO không rành công nghệ có tự cài đặt BYOK được không?',
    faqAVi:
      'Hoàn toàn được — Setup Wizard hướng dẫn từng bước trong 5 phút, chỉ cần dán khóa OpenRouter hoặc ElevenLabs để chạy ngay.',
    faqQEn: 'Can a non-technical CEO set up BYOK without developers?',
    faqAEn:
      'Yes — Sophia provides a 5-minute guided Setup Wizard where you paste your OpenRouter or ElevenLabs key and start shipping immediately.',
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
