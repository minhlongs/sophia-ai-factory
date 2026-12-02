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

export function buildM04Content(locale: M04Locale): M04Content {
  const isVi = locale === 'vi';
  return {
    locale,
    logoAlt: isVi ? 'Biểu trưng Sophia AI Factory' : 'Sophia AI Factory logo',
    navAria: isVi ? 'Điều hướng chính' : 'Primary navigation',
    langAria: isVi ? 'Chọn ngôn ngữ' : 'Language selector',
    themeAria: isVi ? 'Đổi giao diện Sáng/Tối' : 'Toggle theme',
    bottomNavAria: isVi ? 'Điều hướng di động' : 'Mobile navigation',
    eyebrow: isVi ? '20+ NGÀNH NGHỀ • 2 LUỒNG SẢN XUẤT ĐÃ KIỂM CHỨNG' : '20+ INDUSTRIES • 2 VERIFIED PRODUCTION TRACKS',
    headlineLead: isVi ? 'Hai Luồng Sản Xuất Thực Chiến. ' : 'Two Verified Production Tracks. ',
    headlineAccent: isVi ? 'Không Lời Hứa Ảo.' : 'Zero Vaporware.',
    subtitle: isVi
      ? 'Mỗi ngành nghề có tâm lý mua hàng và cấu trúc kịch bản riêng. Sophia AI Factory cung cấp công thức hook, luồng sản xuất BYOK và hơn 20 giải pháp video AI theo lĩnh vực.'
      : 'Every commercial niche has distinct buyer psychology. Sophia AI Factory delivers governed BYOK video workflows and 20+ industry-specific playbooks.',
    ctaPromo: isVi ? 'Đăng ký với mã SOLO100 (-$100)' : 'Claim $100 OFF with SOLO100',
    ctaExploreDirectory: isVi ? 'Khám phá 20+ ngành nghề' : 'Explore 20+ Industries',
    ctaLogin: isVi ? 'Đăng nhập' : 'Sign In',
    ctaPricing: isVi ? 'Xem bảng giá' : 'View Pricing',
    activeTracksHeading: isVi ? 'Hai Luồng Sản Xuất Đang Vận Hành' : 'Active Sovereign Production Tracks',
    activeTracksSubheading: isVi
      ? 'Được kiểm chứng trong sản xuất thực tế với khóa API riêng (BYOK) và kiểm duyệt tự động.'
      : 'Production-hardened workflows running on your own API keys with automated compliance checks.',
    activeTracks: [
      {
        id: 'track-a',
        code: 'TRACK A+',
        status: isVi ? 'ĐANG HOẠT ĐỘNG' : 'PRODUCTION',
        icon: 'bolt',
        title: isVi ? 'Video Affiliate Có Dẫn Chứng Thực Tế' : 'Evidence-Backed Technical Affiliate Media',
        subtitle: isVi
          ? 'Chuyển đổi link sản phẩm thành video ngắn 9:16 với hook 3 giây và công bố liên kết chuẩn FTC.'
          : 'Turn product links into 9:16 vertical shorts with 3-second hooks and FTC-compliant disclosure.',
        metricLabel: isVi ? 'Thời gian dựng 1 video' : 'Generation time',
        metricValue: isVi ? '~60 giây' : '~60 sec',
        bullets: isVi
          ? [
              'Tự động tách điểm đau & viết kịch bản từ URL sản phẩm',
              'Chuẩn hóa giọng đọc -14 LUFS & phụ đề đồng bộ',
              'Kết xuất H.264 trên trình duyệt bằng WebCodecs',
            ]
          : [
              'Extracts buyer pain points & scripts directly from product URLs',
              'Normalized -14 LUFS voiceover with synchronized captions',
              'Client-side H.264 rendering via browser WebCodecs',
            ],
        ctaLabel: isVi ? 'Bắt đầu với SOLO100' : 'Start with SOLO100',
        ctaHref: '/checkout?plan=starter&promo=SOLO100',
      },
      {
        id: 'track-d',
        code: 'TRACK D-ASYNC',
        status: isVi ? 'ĐANG HOẠT ĐỘNG' : 'PRODUCTION',
        icon: 'apartment',
        title: isVi ? 'Nội Dung B2B & Bản Tin Điều Hành Tự Động' : 'Productized B2B Technical Content & Briefings',
        subtitle: isVi
          ? 'Biến tài liệu sản phẩm, báo cáo ngành hoặc bài viết dài thành chuỗi video giải thích chuyên nghiệp.'
          : 'Transform technical docs, case studies, and reports into structured executive video briefings.',
        metricLabel: isVi ? 'Kiểm soát hàng đợi' : 'Workflow engine',
        metricValue: 'Inngest',
        bullets: isVi
          ? [
              'Xử lý bất đồng bộ bền vững, tự động thử lại khi quá tải',
              'Lưu trữ riêng tư trên Cloudflare R2 với quyền kiểm soát đầy đủ',
              'Tối ưu cho bất động sản, tài chính, SaaS, giáo dục và y tế',
            ]
          : [
              'Durable asynchronous orchestration with automatic retry',
              'Private Cloudflare R2 asset storage under your control',
              'Tailored for real estate, finance, SaaS, courses, and clinics',
            ],
        ctaLabel: isVi ? 'Xem trang AI Video' : 'Explore AI Video',
        ctaHref: '/ai-video',
      },
    ],
    frozenHeading: isVi ? 'Track B & Track C — Tạm Khóa Có Chủ Đích' : 'Track B & Track C — Intentionally Frozen',
    frozenSubheading: isVi
      ? 'Chúng tôi minh bạch giới hạn kỹ thuật thay vì bán tính năng chưa đạt chuẩn ổn định thương mại.'
      : 'We publish explicit architectural boundaries instead of shipping unreliable vaporware.',
    frozenTracks: [
      {
        code: 'TRACK B',
        status: isVi ? 'TẠM KHÓA' : 'FROZEN',
        icon: 'pause_circle',
        title: isVi ? 'Avatar Tương Tác Thời Gian Thực' : 'Real-Time Autonomous Interactive Avatars',
        reason: isVi
          ? 'Độ trễ hội thoại và chi phí GPU trực tiếp chưa đạt ngưỡng lợi nhuận bền vững cho mô hình BYOK.'
          : 'Live conversational latency and streaming GPU costs do not yet meet sustainable BYOK unit economics.',
      },
      {
        code: 'TRACK C',
        status: isVi ? 'TẠM KHÓA' : 'FROZEN',
        icon: 'pause_circle',
        title: isVi ? 'Phim Đa Nhân Vật Phức Tạp' : 'Complex Multi-Actor Procedural Drama',
        reason: isVi
          ? 'Tính nhất quán khuôn mặt xuyên suốt nhiều góc máy vẫn cần hậu kỳ thủ công để đạt chuẩn thương hiệu.'
          : 'Cross-shot character consistency across multi-actor scenes still requires manual post-production.',
      },
    ],
    pillarsHeading: isVi ? 'Vận Hành Video BYOK Không Cần Đội DevOps' : 'How Sovereign BYOK Media Delivers Without DevOps Overhead',
    pillars: [
      {
        icon: 'shield_lock',
        title: isVi ? 'Kho Khóa API Mã Hóa Riêng' : 'Encrypted BYOK Credential Vault',
        description: isVi
          ? 'Khách hàng tự nhập khóa OpenRouter, ElevenLabs, D-ID trong Setup Wizard. Không thu phí chênh lệch token.'
          : 'Bring your own OpenRouter, ElevenLabs, and D-ID keys via Setup Wizard with zero token markup.',
      },
      {
        icon: 'memory',
        title: isVi ? 'Dựng Video WebCodecs Tại Trình Duyệt' : 'Client-Side WebCodecs Rendering',
        description: isVi
          ? 'Tận dụng phần cứng ngay trên trình duyệt để xuất MP4 9:16 mượt mà mà không tốn phí thuê GPU đám mây.'
          : 'Composite H.264 MP4 exports directly in the browser without recurring cloud GPU render bills.',
      },
      {
        icon: 'sync_saved_locally',
        title: isVi ? 'Hàng Đợi Bền Vững Inngest' : 'Inngest Durable State Machine',
        description: isVi
          ? 'Mọi tác vụ sinh kịch bản, giọng đọc và xuất bản đều được theo dõi trạng thái rõ ràng, không mất dữ liệu.'
          : 'Every script, voiceover, and render step runs as a durable, observable state machine.',
      },
    ],
    comparisonHeading: isVi ? 'SaaS Video Truyền Thống vs. Sophia BYOK' : 'Traditional Video SaaS vs. Sophia Governed BYOK',
    comparisonColTraditional: isVi ? 'SaaS Video Truyền Thống' : 'Traditional Video SaaS',
    comparisonColSophia: 'Sophia AI Factory (BYOK)',
    comparisonRows: [
      {
        criterion: isVi ? 'Chi phí AI & Token' : 'AI & Token Pricing',
        traditional: isVi ? 'Gói credit cố định, nhân 3x–5x giá gốc' : 'Locked credit bundles with 3x–5x markup',
        sophia: isVi ? 'Trả trực tiếp cho nhà cung cấp AI theo giá gốc' : 'Direct provider billing at wholesale cost',
      },
      {
        criterion: isVi ? 'Quyền sở hữu khóa API' : 'API Key Ownership',
        traditional: isVi ? 'Dùng chung hạ tầng, dễ bị giới hạn băng thông' : 'Shared opaque pool with sudden throttling',
        sophia: isVi ? '100% khóa riêng của bạn, mã hóa an toàn' : '100% customer-owned encrypted keys',
      },
      {
        criterion: isVi ? 'Dựng & xuất MP4' : 'MP4 Rendering',
        traditional: isVi ? 'Xếp hàng GPU đám mây chậm, tính phí theo phút' : 'Queued cloud GPU billed per minute',
        sophia: isVi ? 'WebCodecs tại trình duyệt, xuất nhanh không phụ phí' : 'Browser WebCodecs export with zero GPU surcharge',
      },
      {
        criterion: isVi ? 'Công bố Affiliate' : 'Affiliate Compliance',
        traditional: isVi ? 'Tự kiểm tra thủ công từng video' : 'Manual per-video compliance checks',
        sophia: isVi ? 'Tự động gắn nhãn minh bạch chuẩn FTC' : 'Automated FTC disclosure overlays built in',
      },
    ],
    directoryEyebrow: isVi ? 'DANH MỤC 20+ NGÀNH NGHỀ' : '20+ INDUSTRY DIRECTORY',
    directoryHeading: isVi ? 'Giải Pháp Video AI Chuyên Biệt Theo Ngành' : 'Industry-Specific AI Video Solutions',
    directorySubheading: isVi
      ? 'Chọn lĩnh vực của bạn để xem công thức hook, kịch bản mẫu và bài toán ROI chi tiết.'
      : 'Select your commercial niche to inspect tailored hook formulas, script structures, and ROI benchmarks.',
    finalCtaHeading: isVi ? 'Sẵn Sàng Triển Khai Tự Động Hóa Video AI?' : 'Ready to Deploy Sovereign Video Automation?',
    finalCtaSubheading: isVi
      ? 'Kích hoạt gói Starter với mã SOLO100 để giảm ngay $100 và bắt đầu xuất video trong vài phút.'
      : 'Activate Starter with promo code SOLO100 for $100 off and ship your first governed video in minutes.',
    footerTagline: isVi
      ? 'Nhà máy sản xuất video AI chuẩn BYOK cho CEO không chuyên kỹ thuật.'
      : 'Governed BYOK AI video factory built for non-technical CEOs.',
  };
}
