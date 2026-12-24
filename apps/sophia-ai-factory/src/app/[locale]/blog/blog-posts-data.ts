/**
 * Blog posts data.
 * Layer: app/[locale]/blog
 * @module app/[locale]/blog/blog-posts-data
 */

export interface BlogPost {
  slug: string;
  href: string;
  title: string;
  excerpt: string;
  date: string;
  readTime: string;
}

export const POSTS: BlogPost[] = [
  {
    slug: 'why-1-key-chinese-kol-real-saas-ui-beats-monthly-avatar-wrappers-4x-roi',
    href: '/benchmarks',
    title:
      'Why 1-Key $10 Pay-As-You-Go Chinese KOL + Real SaaS UI Beats $36–$49/mo Monthly Avatar Wrappers by 4x ROI — Vì Sao 1 Khóa $10 FAL_KEY + KOL Trung Quốc (~$0.32–$0.38/Video) Thắng Đứt Wrapper Thuê Bao (2026/2027)',
    excerpt:
      'Bóc tách toán học 1 Khóa $10 FAL_KEY ($0/tháng thuê bao AI, 0đ tiền đọng đa ví) vs. $54–$120+/tháng kẹt trong 4–5 ví rời rạc (HeyGen $29–$49/tháng, wrapper TMĐT $36–$50/tháng, ElevenLabs $22/tháng). Công thức Hybrid 20/80: 5s KOL Kling Avatar v2 ($0.0562/s = $0.28) / OmniHuman v2 ($0.105/s) + 18s UI SaaS 3D ($0.00) + ProofCard Edge ($0.00) + MiniMax Speech-02 ($0.06/1k ký tự) + 60fps WebCodecs ($0 GPU) = ~28–30 video/$10 (rẻ hơn 75%–85%), kết hợp ZAi Deal Radar & Day-2 Hook Bandit → NOWPayments USDT.',
    date: '2026-12-22',
    readTime: '9 phút / 9 min',
  },
  {
    slug: 'why-generic-ai-avatar-videos-fail-affiliate-roi-zai-de-ai-bandit',
    href: '/guide#byok-keys',
    title:
      'Why Generic AI Avatar Videos Fail Affiliate ROI — Vì Sao Video Avatar AI Đại Trà Lỗ & Cách ZAi Deal Radar + Hybrid 20/80 KOL + Day-2 Bandit Sửa Unit Economics (2026/2027)',
    excerpt:
      'Đốt $1.50–$2.50+/video avatar cứng đơ cho các deal SaaS chưa kiểm chứng khiến ROI âm. Xem cách 1 khóa $10 FAL_KEY + ZAi 4-State FirstPromoter Fingerprinting + Bear/Base/Bull EV (6 Hard-Reject), công thức Hybrid 20/80 (~$0.32–$0.38/video, ~$0.12–$0.19 Probe, 0ms wordTimings bỏ Whisper, UI SaaS 3D Pan-Zoom) và Day-2 60/40 Click-Signal Hook Bandit khép kín vòng hoàn vốn → NOWPayments USDT.',
    date: '2026-12-22',
    readTime: '8 phút / 8 min',
  },
  {
    slug: 'zai-4-state-saas-fingerprinting-bear-base-bull-ev-vs-headline-commissions',
    href: '/benchmarks',
    title:
      'ZAi 4-State SaaS Fingerprinting & Bear/Base/Bull Lifetime EV: Bóc Tách Hoa Hồng Ảo Trên 140+ Chương Trình SaaS Toàn Cầu',
    excerpt:
      'So sánh hoa hồng quảng cáo bề nổi với giá trị kỳ vọng trọn đời Bear/Base/Bull (PRIORITY 85–100 / TEST 70–84), xác thực bằng chứng SHA-256 trên FirstPromoter fpr.js, PartnerStack, Rewardful, Tolt, Dub và cơ chế cache Edge D1 7 ngày (<15ms, $0.00 phụ thu) cho hàng nghìn tenant.',
    date: '2026-12-22',
    readTime: '7 phút / 7 min',
  },
  {
    slug: 'de-ai-commercial-kol-video-architecture-2027',
    href: '/guide#byok-keys',
    title:
      'De-AI Commercial KOL Video Architecture 2027: Quang Học iPhone 5400K, UI SaaS Thật & Spoken UGC',
    excerpt:
      'Giải mã kiến trúc De-AI v2.0: quang học iPhone 16 Pro 5400K ban ngày (Flux Dev + Veo 3.1 Fast), quay UI SaaS thật không cần key (Microlink Pan-Zoom), kịch bản Spoken UGC bám ProofCard và nền âm thanh tự nén -20 dB.',
    date: '2026-12-21',
    readTime: '6 phút',
  },
  {
    slug: 'pure-data-byok-60fps-webcodecs-master-finisher',
    href: '/guide#interactive-workbench',
    title:
      'Pure-Data Zero-COGS BYOK & Master Finisher 60fps WebCodecs: 0 Byte Trên R2 Sophia, Giảm ~75% Chi Phí Veo 3.1',
    excerpt:
      'Cách Sophia lưu chỉ ~3 KB JSON trên D1 (0 byte MP3/MP4 trên R2 Sophia), truyền media Cloud-to-Cloud qua v3.fal.media 7 ngày hoặc BYOS R2 10 GB miễn phí của bạn, giảm ~75% chi phí B-Roll Veo 3.1 Fast và xuất 60fps tại trình duyệt ($0 GPU).',
    date: '2026-12-21',
    readTime: '5 phút',
  },
  {
    slug: 'getting-started',
    href: '/guide#byok-keys',
    title: 'Hướng Dẫn Bắt Đầu Với Sophia AI Factory',
    excerpt:
      'Tạo video AI đầu tiên của bạn trong 5 phút — không cần kỹ thuật.',
    date: '2026-04-15',
    readTime: '3 phút',
  },
  {
    slug: 'telegram-bot-tips',
    href: '/guide#telegram',
    title: '5 Mẹo Sử Dụng Telegram Bot Hiệu Quả',
    excerpt:
      'Tạo video từ điện thoại, theo dõi tiến độ, và nhận thông báo tự động.',
    date: '2026-04-14',
    readTime: '4 phút',
  },
  {
    slug: 'affiliate-video-strategy',
    href: '/guide#byok-keys',
    title: 'Chiến Lược Video Affiliate: Từ 0 → $1000/Tháng',
    excerpt:
      'Cách chọn sản phẩm, viết kịch bản AI, và tối ưu kênh YouTube faceless.',
    date: '2026-04-12',
    readTime: '6 phút',
  },
  {
    slug: 'non-tech-ceos-ai-video',
    href: '/guide#byok-keys',
    title: 'How Non-Tech CEOs Use AI to Create Video Content — Cách CEO Không Kỹ Thuật Dùng AI Tạo Video',
    excerpt:
      'No cameras, no editors, no video experience needed. See how business owners are publishing daily AI videos with zero technical skills.',
    date: '2026-05-01',
    readTime: '5 min',
  },
  {
    slug: 'affiliate-passive-income',
    href: '/affiliate',
    title: '5 Ways to Earn Passive Income with Sophia Affiliate Program — 5 Cách Kiếm Thu Nhập Thụ Động',
    excerpt:
      'Earn 70% commission on every referral. Share your link on YouTube, Telegram, blog posts, or social media — get paid in USDT every month.',
    date: '2026-05-05',
    readTime: '4 min',
  },
  {
    slug: 'usdt-payments-guide',
    href: '/guide#interactive-workbench',
    title: 'USDT Payments Explained: A Simple Guide for Business Owners — Hướng Dẫn USDT Đơn Giản',
    excerpt:
      'What is USDT, how to buy it, which network to use, and how to pay for Sophia subscription in under 5 minutes.',
    date: '2026-05-10',
    readTime: '5 min',
  },
  {
    slug: 'first-week-with-sophia',
    href: '/guide#byok-keys',
    title: 'From Zero to Revenue: Your First Week with Sophia — Tuần Đầu Tiên Với Sophia',
    excerpt:
      'Day-by-day onboarding guide: set up API keys, create your first campaign, publish to YouTube, and earn your first affiliate commission.',
    date: '2026-05-15',
    readTime: '6 min',
  },
  {
    slug: 'hybrid-scene-graph-zero-hallucination-video',
    href: '/guide#byok-keys',
    title: 'Hybrid Scene-Graph 2027: Video AI Sắc Nét 0% Sai Số Liệu (Edge SVG Data Cards)',
    excerpt:
      'Kết hợp Hook 3s điện ảnh (fal.ai/Replicate), bảng số liệu SVG sắc nét 0% lỗi chữ, Avatar thuyết trình và thẻ tuân thủ pháp lý tự động.',
    date: '2026-10-26',
    readTime: '6 min',
  },
  {
    slug: '10-affiliate-networks-cex-saas-ltv-blueprint',
    href: '/affiliate',
    title: 'Chiến Lược 10 Mạng Affiliate: Ghép Cặp Hoa Hồng CEX (Binance, Bybit, OKX) & B2B SaaS MRR',
    excerpt:
      'Xây dựng nguồn thu nhập kép từ hoàn phí giao dịch CEX và hoa hồng phần mềm định kỳ hàng tháng trên 10 mạng lưới toàn cầu.',
    date: '2026-10-26',
    readTime: '7 min',
  },
];