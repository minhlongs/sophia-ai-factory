export type M04Locale = 'vi' | 'en';

export interface M04ActiveTrack {
  id: 'track-a' | 'track-d';
  code: string;
  status: string;
  icon: string;
  title: string;
  subtitle: string;
  metricLabel: string;
  metricValue: string;
  bullets: readonly string[];
  ctaLabel: string;
  ctaHref: string;
}

export interface M04FrozenTrack {
  code: string;
  status: string;
  icon: string;
  title: string;
  reason: string;
}

export interface M04ComparisonRow {
  criterion: string;
  traditional: string;
  sophia: string;
}

export interface M04Pillar {
  icon: string;
  title: string;
  description: string;
}

export interface M04Content {
  locale: M04Locale;
  logoAlt: string;
  navAria: string;
  langAria: string;
  themeAria: string;
  bottomNavAria: string;
  eyebrow: string;
  headlineLead: string;
  headlineAccent: string;
  subtitle: string;
  ctaPromo: string;
  ctaExploreDirectory: string;
  ctaLogin: string;
  ctaPricing: string;
  activeTracksHeading: string;
  activeTracksSubheading: string;
  activeTracks: readonly M04ActiveTrack[];
  frozenHeading: string;
  frozenSubheading: string;
  frozenTracks: readonly M04FrozenTrack[];
  pillarsHeading: string;
  pillars: readonly M04Pillar[];
  comparisonHeading: string;
  comparisonColTraditional: string;
  comparisonColSophia: string;
  comparisonRows: readonly M04ComparisonRow[];
  directoryEyebrow: string;
  directoryHeading: string;
  directorySubheading: string;
  finalCtaHeading: string;
  finalCtaSubheading: string;
  footerTagline: string;
}

function pickLocale<T>(locale: M04Locale, vi: T, en: T): T {
  return locale === 'vi' ? vi : en;
}

export function buildM04Content(locale: M04Locale): M04Content {
  const t = (vi: string, en: string) => pickLocale(locale, vi, en);
  return {
    locale,
    logoAlt: t('Biểu trưng Sophia AI Factory', 'Sophia AI Factory logo'),
    navAria: t('Điều hướng chính', 'Primary navigation'),
    langAria: t('Chọn ngôn ngữ', 'Language selector'),
    themeAria: t('Đổi giao diện Sáng/Tối', 'Toggle theme'),
    bottomNavAria: t('Điều hướng di động', 'Mobile navigation'),
    eyebrow: t('PHẦN MỀM B2B 4K PRODUCT VIDEO STUDIO • /ZAI-PLAY • 347 KÈO DIRECT-BRAND', 'B2B 4K PRODUCT VIDEO STUDIO • /ZAI-PLAY • 347 DIRECT-BRAND DEALS'),
    headlineLead: t('Giải Pháp Video Sản Phẩm 4K B2B. ', 'B2B 4K Product Video & QA Solutions. '),
    headlineAccent: t('Minh Bạch Hai Chiều.', 'Honest Two-Sided Fit.'),
    subtitle: t(
      'Chuyên biệt cho B2B SaaS, Developer Tools, No-Code Automation, Creator Economy SaaS & Growth Agencies trên 12 ngôn ngữ — chạy trên 1 khóa $10 FAL_KEY, gói 4K Corner-PiP (~$2.17 + 7-day $0.00 stem cache, 118 BPM Ducked BGM), /zai-play NO_ICP_NO_VIDEO_GATE, ZAi Safety Shield v3 (95.5% & 347 Direct-Brand SaaS Deals), 5-Gate Viral & Bản quyền Pure USD. Best For: team B2B cần video sản phẩm có kiểm định; Not Ideal For: phim CGI điện ảnh hoặc tìm công cụ thụ động không xác minh số liệu.',
      'Purpose-built for B2B SaaS, Developer Tools, No-Code Automation, Creator Economy SaaS, and Growth Agencies across 12 native languages — powered by 1-Key $10 FAL_KEY, 4K Corner-PiP packs (~$2.17 + 7-day $0.00 stem cache, 118 BPM Ducked BGM), /zai-play NO_ICP_NO_VIDEO_GATE, ZAi Safety Shield v3 (95.5% & 347 Direct-Brand SaaS Deals), 5-Gate Viral & Pure-USD B2B Licensing. Best For: B2B operators scaling verified product walkthroughs; Not Ideal For: Hollywood CGI narrative film or unverified passive-income hype.',
    ),
    ctaPromo: t('Khám phá gói Pure USD & 1-Key BYOK', 'Explore Pure-USD Plans & 1-Key BYOK'),
    ctaExploreDirectory: t('Khám phá các ngách B2B SaaS', 'Explore B2B SaaS Verticals'),
    ctaLogin: t('Đăng nhập', 'Sign In'),
    ctaPricing: t('Xem bảng giá', 'View Pricing'),
    activeTracksHeading: t('Hai Luồng Sản Xuất Video 4K Đang Vận Hành', 'Active Sovereign 4K Video Tracks'),
    activeTracksSubheading: t(
      'Được kiểm chứng thực tế với 1 khóa $10 FAL_KEY, /zai-play ICP Gate, ZAi Safety Shield v3 (95.5% & 347 Direct-Brand Deals) và 5-Gate Viral Distribution.',
      'Production-hardened workflows running on 1-Key $10 FAL_KEY, /zai-play ICP Gate, ZAi Safety Shield v3 (95.5% & 347 Direct-Brand Deals), and 5-Gate Viral Distribution.',
    ),
    activeTracks: [
      {
        id: 'track-a',
        code: 'TRACK A+',
        status: t('ĐANG HOẠT ĐỘNG', 'PRODUCTION'),
        icon: 'bolt',
        title: t('Video Ngắn 9:16 Split-Screen 60/40 & 3-in-1 Hook Matrix', '9:16 Split-Screen 60/40 & 3-in-1 Hook Matrix Shorts'),
        subtitle: t(
          '1 Khóa $10 FAL_KEY → Auto-Tier ($0.00 Probe → ~$0.28 4-Beat → ~$0.65 Motion Pro) → 16:9→9:16 Clipper → 5-Gate Viral & <4KB Coupon-Lock.',
          '1-Key $10 FAL_KEY → Auto-Tier ($0.00 Probe → ~$0.28 4-Beat → ~$0.65 Motion Pro) → 16:9→9:16 Clipper → 5-Gate Viral & <4KB Coupon-Lock.',
        ),
        metricLabel: t('Auto-Tier 4-Beat · 3-in-1 (-38%..-55%)', 'Auto-Tier 4-Beat · 3-in-1 (-38%..-55%)'),
        metricValue: '$0.00 → ~$0.28',
        bullets: pickLocale(
          locale,
          [
            '9:16 Split-Screen 60/40: Demo SaaS thật 1.65x + Spring Click Zoom 1.85x + Seam-Safe 4-Word Captions + 5 khung chuyển đổi Top-10 Toàn Cầu',
            '16:9 → 9:16 Hysteresis Anti-Jitter Auto-Clipper & ma trận 3-in-1 Shared-Body Multi-Hook giảm -38% đến -55% BYOK',
            '5-Gate Viral (TikTok is_aigc, YouTube SyntheticMedia, IG share_to_feed, FTC #ad, +32m/+64m) & <4KB Edge Coupon-Lock → Zero-Payout đối soát $ trực tiếp',
          ],
          [
            '9:16 Split-Screen 60/40: 1.65x Live Product Demo + 1.85x Spring Click Zoom + Seam-Safe 4-Word Captions + 5 Top-10 Global Conversion Archetypes',
            '16:9 → 9:16 Hysteresis Anti-Jitter Auto-Clipper & 3-in-1 Shared-Body Multi-Hook Batch Matrix cutting BYOK spend by -38% to -55%',
            '5-Gate Viral (TikTok is_aigc, YouTube SyntheticMedia, IG share_to_feed, Hook-First FTC #ad, +32m/+64m) & <4KB Edge Coupon-Lock → Zero-Payout Direct $ Reconciliation',
          ],
        ),
        ctaLabel: t('Khám phá gói & lộ trình BYOK', 'Explore BYOK Plans & Tracks'),
        ctaHref: '/pricing',
      },
      {
        id: 'track-d',
        code: 'TRACK D-ASYNC',
        status: t('ĐANG HOẠT ĐỘNG', 'PRODUCTION'),
        icon: 'apartment',
        title: t('Phủ Sóng 12 Ngôn Ngữ SaaS & Trạm ZAi Local-First (MASTER)', '12-Language SaaS Scale & Local-First ZAi Workstation'),
        subtitle: t(
          'Nhân bản chiến dịch Affiliate sang 12 ngôn ngữ bản địa theo Live Geo-Traffic Language Radar, kết hợp BYOS R2 & ZAi CLI (127.0.0.1:4310).',
          'Scale affiliate campaigns across 12 native buyer languages via Live Geo-Traffic Language Radar, customer BYOS R2 & ZAi CLI (127.0.0.1:4310).',
        ),
        metricLabel: t('Ngôn ngữ bản địa · ZAi CLI', 'Native Buyer Locales · ZAi CLI'),
        metricValue: '12 Locales · 4310',
        bullets: pickLocale(
          locale,
          [
            '12 ngôn ngữ mua hàng bản địa (vi, en, es, pt, ja, ko, de, fr, id, th, zh, ar) với Tri-Modal SEO & lệch nhịp Geo-Prime +32m/+64m',
            'Lưu trữ trực tiếp trên Cloudflare R2 riêng của khách hàng (BYOS 10 GB miễn phí, 0 byte trên R2 Sophia)',
            'Tối ưu cho AI SaaS, Developer Tools, No-Code Automation, Fintech/Web3 Non-Custodial, Creator Economy SaaS & B2B Productivity',
          ],
          [
            '12 native buyer languages (vi, en, es, pt, ja, ko, de, fr, id, th, zh, ar) with Tri-Modal SEO & Geo-Prime +32m/+64m stagger',
            'Customer-owned BYOS Cloudflare R2 archival (free 10 GB tier, 0 bytes retained on Sophia R2)',
            'Tailored for AI SaaS, Developer Tools, No-Code Automation, Fintech/Web3 Non-Custodial Tools, Creator Economy SaaS & B2B Productivity',
          ],
        ),
        ctaLabel: t('Xem trang AI Video', 'Explore AI Video'),
        ctaHref: '/ai-video',
      },
    ],
    frozenHeading: t('Track B & Track C — Tạm Khóa Có Chủ Đích', 'Track B & Track C — Intentionally Frozen'),
    frozenSubheading: t(
      'Chúng tôi minh bạch giới hạn kỹ thuật thay vì bán tính năng chưa đạt chuẩn ổn định thương mại.',
      'We publish explicit architectural boundaries instead of shipping unreliable vaporware.',
    ),
    frozenTracks: [
      {
        code: 'TRACK B',
        status: t('TẠM KHÓA', 'FROZEN'),
        icon: 'pause_circle',
        title: t('Avatar Tương Tác Thời Gian Thực', 'Real-Time Autonomous Interactive Avatars'),
        reason: t(
          'Độ trễ hội thoại và chi phí GPU trực tiếp chưa đạt ngưỡng lợi nhuận bền vững cho mô hình BYOK.',
          'Live conversational latency and streaming GPU costs do not yet meet sustainable BYOK unit economics.',
        ),
      },
      {
        code: 'TRACK C',
        status: t('TẠM KHÓA', 'FROZEN'),
        icon: 'pause_circle',
        title: t('Phim Đa Nhân Vật Phức Tạp', 'Complex Multi-Actor Procedural Drama'),
        reason: t(
          'Tính nhất quán khuôn mặt xuyên suốt nhiều góc máy vẫn cần hậu kỳ thủ công để đạt chuẩn thương hiệu.',
          'Cross-shot character consistency across multi-actor scenes still requires manual post-production.',
        ),
      },
    ],
    pillarsHeading: t('Vòng Khép Kín 4-Tab Studio + 5-Gate Viral Không Cần Đội DevOps', 'Closed-Loop 4-Tab Studio + 5-Gate Viral Without DevOps Overhead'),
    pillars: [
      {
        icon: 'radar',
        title: t('/zai-play ICP Gate & ZAi Safety Shield v3 (95.5% · 347 Deals)', '/zai-play ICP Gate & ZAi Safety Shield v3 (95.5% · 347 Deals)'),
        description: t(
          '1 khóa $10 FAL_KEY ($0/tháng) kết hợp /zai-play NO_ICP_NO_VIDEO_GATE ($0.00) và ZAi Safety Shield v3 (95.5%) lọc 347 kèo Direct-Brand SaaS chống churn/refund/cookie.',
          '1 $10 FAL_KEY ($0/mo) pairs /zai-play NO_ICP_NO_VIDEO_GATE ($0.00) with ZAi Safety Shield v3 (95.5%) screening 347 Direct-Brand SaaS deals with churn/refund/cookie guards.',
        ),
      },
      {
        icon: 'memory',
        title: t('Split-Screen 60/40, Clipper & 3-in-1 Matrix', 'Split-Screen 60/40, Clipper & 3-in-1 Matrix'),
        description: t(
          'Demo 1.65x + Spring Click Zoom 1.85x + Seam-Safe 4-Word Captions + 16:9→9:16 Anti-Jitter Auto-Clipper + 3-in-1 Shared-Body (-38% đến -55% BYOK) trên 12 ngôn ngữ.',
          '1.65x Demo + 1.85x Spring Click Zoom + Seam-Safe 4-Word Captions + 16:9→9:16 Anti-Jitter Auto-Clipper + 3-in-1 Shared-Body (-38% to -55% BYOK) across 12 languages.',
        ),
      },
      {
        icon: 'sync_saved_locally',
        title: t('5-Gate Viral & Edge Coupon-Lock <4KB', '5-Gate Viral & <4KB Edge Coupon-Lock'),
        description: t(
          'Tự gắn cờ is_aigc / containsSyntheticMedia / share_to_feed / FTC #ad, đăng lệch nhịp +32m/+64m, giữ mã tại /api/track/[id] (<4KB) & tự hạ Dead-Hook (≥30/0) → Zero-Payout đối soát $ trực tiếp.',
          'Enforces is_aigc / containsSyntheticMedia / share_to_feed / Hook-First FTC #ad, +32m/+64m stagger, <4KB /api/track/[id] Coupon-Lock & Dead-Hook (≥30/0) → Zero-Payout Direct $ Reconciliation.',
        ),
      },
    ],
    comparisonHeading: t('Wrapper Thuê Bao 4 Ví ($54–$120/tháng) vs. Sophia 4-Tab Studio & 5-Gate Viral', '4-Wallet Monthly Wrappers ($54–$120/mo) vs. Sophia 4-Tab Studio & 5-Gate Viral'),
    comparisonColTraditional: t('Wrapper Thuê Bao Đa Ví ($54–$120+/tháng)', '4-Wallet Monthly Wrappers ($54–$120+/mo)'),
    comparisonColSophia: 'Sophia 1-Key $10 FAL_KEY + 4-Tab Studio + 5-Gate Viral',
    comparisonRows: [
      {
        criterion: t('Thuê Bao AI Hàng Tháng & Thang Vốn', 'Monthly AI Subscriptions & Capital Ladder'),
        traditional: t('Kẹt $54–$120+/tháng qua 4–5 ví với credit hết hạn, không có bước test $0.00', 'Traps $54–$120+/mo across 4–5 wallets with expiring credits and no $0.00 probe step'),
        sophia: t('1 khóa $10 FAL_KEY ($0/tháng) + Auto-Tier ($0.00 Flow GPU Probe → ~$0.28 4-Beat → ~$0.65 Motion Pro & V_BE)', '1 $10 FAL_KEY ($0/mo) + Auto-Tier ($0.00 Flow GPU Probe → ~$0.28 4-Beat → ~$0.65 Motion Pro & V_BE)'),
      },
      {
        criterion: t('Định Dạng Video Chuyển Đổi & Chi Phí Hook', 'Conversion Video Format & Hook Economics'),
        traditional: t('$1.50–$2.50+/video avatar cứng đơ, thiếu demo UI thật và phải render lại toàn bộ cho mỗi Hook', '$1.50–$2.50+/video uncanny talking-head, zero live UI demo and full re-renders per Hook'),
        sophia: t('9:16 Split-Screen 60/40 (Demo 1.65x, Click Zoom 1.85x, 5 khung) + 16:9→9:16 Clipper + 3-in-1 Shared-Body (-38% đến -55%)', '9:16 Split-Screen 60/40 (1.65x Demo, 1.85x Click Zoom, 5 Archetypes) + 16:9→9:16 Clipper + 3-in-1 Shared-Body (-38% to -55%)'),
      },
      {
        criterion: t('Chọn Deal SaaS & Phủ Sóng Toàn Cầu', 'SaaS Deal Selection & Global Reach'),
        traditional: t('Đoán mò theo % quảng cáo, dính bẫy churn/refund/cookie và chỉ chạy 1 ngôn ngữ', 'Manual guesswork on headline %, exposed to churn/refund/cookie traps and single-locale output'),
        sophia: t('ZAi Safety Shield v3 (95.5% & 347 Direct-Brand SaaS Deals, /zai-play ICP Gate, @zai-suntzu QA) + 12 ngôn ngữ bản địa & Live Geo-Traffic Radar', 'ZAi Safety Shield v3 (95.5% & 347 Direct-Brand SaaS Deals, /zai-play ICP Gate, @zai-suntzu QA) + 12 native languages & Live Geo-Traffic Radar'),
      },
      {
        criterion: t('Phân Phối Tuân Thủ & Chốt Hoa Hồng', 'Compliant Distribution & Attribution'),
        traditional: t('Dễ bóp reach do thiếu cờ AIGC/FTC, link chậm mất cookie và không cắt Hook chết', 'Shadowbanned for missing AIGC/FTC flags, slow redirect drops cookies and zero Dead-Hook pruning'),
        sophia: t('5-Gate Viral (is_aigc, SyntheticMedia, share_to_feed, FTC #ad, +32m/+64m) + <4KB /api/track/[id] & Dead-Hook (≥30/0) → Zero-Payout Direct $', '5-Gate Viral (is_aigc, SyntheticMedia, share_to_feed, FTC #ad, +32m/+64m) + <4KB /api/track/[id] & Dead-Hook (≥30/0) → Zero-Payout Direct $'),
      },
    ],
    directoryEyebrow: t('DANH MỤC NGÁCH AFFILIATE SAAS', 'AFFILIATE SAAS VERTICAL DIRECTORY'),
    directoryHeading: t('Giải Pháp Video Affiliate Chuyên Biệt Theo Ngách SaaS', 'Vertical-Specific SaaS Affiliate Video Solutions'),
    directorySubheading: t(
      'Chọn ngách AI SaaS, Developer Tools, No-Code Automation, Fintech/Web3, Creator SaaS hoặc B2B Productivity để xem công thức Split-Screen 60/40 và bài toán V_BE.',
      'Select your vertical across AI SaaS, Developer Tools, No-Code Automation, Fintech/Web3, Creator SaaS, or B2B Productivity to inspect Split-Screen 60/40 hooks and V_BE benchmarks.',
    ),
    finalCtaHeading: t('Sẵn Sàng Triển Khai Với 1 Khóa $10 FAL_KEY?', 'Ready to Deploy With 1-Key $10 FAL_KEY?'),
    finalCtaSubheading: t(
      'Khám phá các gói BYOK minh bạch, dán duy nhất 1 khóa FAL_KEY ($0/tháng) và xuất bản chiến dịch 5-Gate Viral 12 ngôn ngữ trong vài phút.',
      'Explore transparent BYOK plans, paste a single $10 pay-as-you-go FAL_KEY ($0/mo), and ship your first 12-language 5-Gate Viral campaign in minutes.',
    ),
    footerTagline: t(
      'Nhà máy sản xuất Video Affiliate AI chuẩn BYOK cho CEO không chuyên kỹ thuật.',
      'Governed BYOK AI Affiliate Video Factory built for non-technical CEOs.',
    ),
  };
}
